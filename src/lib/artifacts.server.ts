import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { requiredEnv } from "./provider-http.server";
import { createOpenRouterEmbedding, vectorLiteral } from "./embeddings.server";
import { notifyKalizaUser } from "./notifications.server";

const bucket="business-artifacts";
async function getUser(token:string){
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user)throw new Error("Your session has expired.");
  return data.user;
}
function textFromResponse(payload:{
  output_text?:string;output?:Array<{content?:Array<{type?:string;text?:string}>}>;
}){
  if(payload.output_text?.trim())return payload.output_text.trim();
  return (payload.output??[]).flatMap(item=>item.content??[]).filter(part=>part.type==="output_text"&&part.text)
    .map(part=>part.text??"").join("\n").trim();
}
async function extractArtifact(fileName:string,mimeType:string,bytes:Uint8Array){
  const base64=Buffer.from(bytes).toString("base64");
  const instruction="Read this business document and extract useful information for its owner. Return a concise structured summary with sections: business facts, products/services, pricing, target customers, operations, brand/marketing guidance, dates and commitments. Separate explicit facts from assumptions. Preserve important numbers and short source quotations. Do not invent missing information. Output plain text.";
  let content:Record<string,unknown>[];
  if(mimeType==="application/pdf"){
    content=[{type:"input_text",text:instruction},{type:"input_file",filename:fileName,file_data:"data:application/pdf;base64,"+base64}];
  }else if(mimeType.startsWith("image/")){
    content=[{type:"input_text",text:instruction},{type:"input_image",image_url:"data:"+mimeType+";base64,"+base64}];
  }else{
    const raw=new TextDecoder().decode(bytes).slice(0,60000);
    content=[{type:"input_text",text:instruction+"\n\nFILE: "+fileName+"\n\nCONTENT:\n"+raw}];
  }
  const response=await fetch("https://openrouter.ai/api/v1/responses",{
    method:"POST",headers:{Authorization:"Bearer "+requiredEnv("OPENROUTER_API_KEY"),"Content-Type":"application/json",
      ...(process.env["KALIZA_APP_URL"]?{"HTTP-Referer":process.env["KALIZA_APP_URL"]}:{}),"X-Title":"Kaliza"},
    body:JSON.stringify({model:"openrouter/auto",input:[{role:"user",content}],max_output_tokens:3000,user:fileName}),
    signal:AbortSignal.timeout(90000),
  });
  if(!response.ok)throw new Error("OpenRouter could not process this business document ("+response.status+").");
  const payload=await response.json() as {
    id?:string;model?:string;output_text?:string;output?:Array<{content?:Array<{type?:string;text?:string}>}>;
    usage?:{input_tokens?:number;output_tokens?:number;cost?:number};
  };
  const extracted=textFromResponse(payload);
  if(!extracted)throw new Error("OpenRouter returned no usable text from this file.");
  return {text:extracted,requestId:payload.id??null,model:payload.model??"openrouter/auto",
    inputTokens:Number(payload.usage?.input_tokens??Math.ceil(bytes.length/3)),outputTokens:Number(payload.usage?.output_tokens??Math.min(3000,Math.ceil(extracted.length/4))),
    cost:typeof payload.usage?.cost==="number"?payload.usage.cost:null};
}

export async function processPendingBusinessArtifacts(admin:ReturnType<typeof getAdminClient>){
  const {data:artifacts,error}=await admin.from("business_artifacts").select("*")
    .eq("processing_status","pending").order("created_at",{ascending:true}).limit(2);
  if(error)throw new Error("Pending business artifacts could not be loaded.");
  let ready=0,failed=0,attention=0;
  for(const artifact of artifacts??[]){
    const taskId=crypto.randomUUID();
    const {data:claimed}=await admin.from("business_artifacts").update({
      processing_status:"processing",processing_task_id:taskId,last_error:null,
    }).eq("id",artifact.id).eq("processing_status","pending").select("id").maybeSingle();
    if(!claimed)continue;
    let reservationId:string|null=null;
    try{
      const supportedTypes=["application/pdf","text/plain","text/markdown","text/csv","application/json","image/png","image/jpeg","image/webp"];
      if(!supportedTypes.includes(artifact.mime_type)||Number(artifact.byte_size)>20*1024*1024)throw new Error("This file type or size is not supported.");
      const {data:config,error:configError}=await admin.from("platform_config").select(
        "ai_credit_value_usd,ai_retail_markup,ai_input_cost_per_million_usd,ai_output_cost_per_million_usd,ai_embedding_model,ai_embedding_cost_per_million_usd,ai_artifact_max_reservation_credits,ai_task_max_tokens"
      ).eq("id",true).single();
      if(configError||!config)throw new Error("Artifact AI pricing is unavailable.");
      const estimateInput=Math.max(500,Math.ceil(Number(artifact.byte_size)/2));
      const estimateCost=(estimateInput*Number(config.ai_input_cost_per_million_usd)+Number(config.ai_task_max_tokens)*Number(config.ai_output_cost_per_million_usd)+1500*Number(config.ai_embedding_cost_per_million_usd))/1_000_000;
      const reservationCredits=Math.max(1,Math.min(Number(config.ai_artifact_max_reservation_credits),
        Math.ceil(estimateCost*Number(config.ai_retail_markup)/Number(config.ai_credit_value_usd))));
      const {data:reserved,error:reserveError}=await admin.rpc("kaliza_reserve_ai_credits",{
        p_user_id:artifact.uploaded_by,p_business_id:artifact.business_id,p_task_id:taskId,p_amount:reservationCredits,
      });
      if(reserveError||!reserved)throw new Error("Insufficient AI credits to process this business document.");
      reservationId=reserved;
      await admin.from("business_artifacts").update({reservation_id:reservationId}).eq("id",artifact.id);
      const {data:file,error:fileError}=await admin.storage.from(bucket).download(artifact.storage_path);
      if(fileError||!file)throw new Error("The uploaded business document could not be downloaded.");
      const bytes=new Uint8Array(await file.arrayBuffer());
      const extracted=await extractArtifact(artifact.file_name,artifact.mime_type,bytes);
      let providerCost=extracted.cost??(
        extracted.inputTokens*Number(config.ai_input_cost_per_million_usd)+
        extracted.outputTokens*Number(config.ai_output_cost_per_million_usd)
      )/1_000_000;
      let inputTokens=extracted.inputTokens,outputTokens=extracted.outputTokens;
      let embeddingVector:string|null=null,embeddingModel:string|null=null;
      try{
        const embedding=await createOpenRouterEmbedding(
          (artifact.file_name+" "+extracted.text).slice(0,12000),String(config.ai_embedding_model),
          Number(config.ai_embedding_cost_per_million_usd),
        );
        embeddingVector=vectorLiteral(embedding.vector);embeddingModel=embedding.model;
        providerCost+=embedding.providerCost;inputTokens+=embedding.inputTokens;
      }catch(embeddingError){console.warn("Artifact semantic indexing deferred",embeddingError);}
      const {data:latest}=await admin.from("business_knowledge").select("id,version")
        .eq("business_id",artifact.business_id).eq("category","document").eq("knowledge_key","artifact:"+artifact.id)
        .order("version",{ascending:false}).limit(1).maybeSingle();
      const {data:knowledge,error:knowledgeError}=await admin.from("business_knowledge").insert({
        business_id:artifact.business_id,created_by:artifact.uploaded_by,category:"document",knowledge_key:"artifact:"+artifact.id,
        value:{fileName:artifact.file_name,summary:extracted.text.slice(0,20000)},
        confidence:0.9,fact_status:"needs_confirmation",source_type:"document",source_id:artifact.id,
        version:(latest?.version??0)+1,supersedes_id:latest?.id??null,
        ...(embeddingVector?{embedding:embeddingVector,embedding_model:embeddingModel}:{}),
      }).select("id").single();
      if(knowledgeError||!knowledge)throw new Error("Extracted business knowledge could not be stored.");
      const retailValue=providerCost*Number(config.ai_retail_markup);
      const calculated=providerCost<=0?0:Math.max(1,Math.ceil(retailValue/Number(config.ai_credit_value_usd)));
      const actualCredits=Math.min(calculated,reservationCredits);
      let needsAttention=calculated>reservationCredits;
      const {error:settleError}=await admin.rpc("kaliza_settle_ai_credits",{
        p_reservation_id:reservationId,p_actual_credits:actualCredits,p_provider_model:extracted.model,
        p_provider_request_id:extracted.requestId,p_input_tokens:inputTokens,p_output_tokens:outputTokens,
        p_provider_cost_usd:providerCost,p_retail_value_usd:retailValue,p_task_type:"artifact_processing",
      });
      if(settleError)needsAttention=true;
      const {error:updateError}=await admin.from("business_artifacts").update({
        extracted_text:extracted.text.slice(0,60000),processing_status:needsAttention?"needs_attention":"ready",
        provider_model:extracted.model,provider_cost_usd:providerCost,credits_charged:actualCredits,
        last_error:needsAttention?"Credit settlement or reservation limit requires administrator review.":null,
      }).eq("id",artifact.id);
      if(updateError)needsAttention=true;
      await notifyKalizaUser({
        admin,userId:artifact.uploaded_by,businessId:artifact.business_id,category:"business",
        title:needsAttention?"Business document needs review":"Business document processed",
        body:needsAttention?"The document was read, but its AI credit settlement needs administrator review.":"Kaliza extracted useful business information and added it to this business's knowledge.",
        idempotencyKey:"artifact:"+artifact.id+":processed",
      });
      if(needsAttention)attention++;else ready++;
    }catch(error){
      const message=error instanceof Error?error.message:"Artifact processing failed.";
      if(reservationId)await admin.rpc("kaliza_release_ai_credits",{p_reservation_id:reservationId,p_reason:"Business document processing failed."});
      await admin.from("business_artifacts").update({processing_status:"failed",last_error:message.slice(0,500)}).eq("id",artifact.id);
      await notifyKalizaUser({
        admin,userId:artifact.uploaded_by,businessId:artifact.business_id,category:"business",
        title:"Business document could not be processed",body:message,
        idempotencyKey:"artifact:"+artifact.id+":failed",
      });
      failed++;
    }
  }
  return {ready,failed,needsAttention:attention};
}

export const retryBusinessArtifact=createServerFn({method:"POST"})
.inputValidator(v=>z.object({accessToken:z.string().min(20),artifactId:z.string().uuid()}).parse(v))
.handler(async ({data})=>{
  const user=await getUser(data.accessToken);
  const admin=getAdminClient();
  const {data:artifact,error}=await admin.from("business_artifacts").select("id,business_id,processing_status")
    .eq("id",data.artifactId).maybeSingle();
  if(error||!artifact)throw new Error("Business document was not found.");
  const {data:business}=await admin.from("businesses").select("id").eq("id",artifact.business_id).eq("owner_id",user.id).maybeSingle();
  if(!business)throw new Error("This document does not belong to your business.");
  if(artifact.processing_status!=="failed")throw new Error("Only failed document processing can be retried.");
  const {error:updateError}=await admin.from("business_artifacts").update({
    processing_status:"pending",processing_task_id:null,reservation_id:null,last_error:null,
  }).eq("id",artifact.id).eq("processing_status","failed");
  if(updateError)throw new Error("The document could not be queued again.");
  return {ok:true as const};
});
