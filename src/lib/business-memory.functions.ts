import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { requiredEnv } from "./provider-http.server";

export const reviewBusinessKnowledge=createServerFn({method:"POST"})
.inputValidator(v=>z.object({
  accessToken:z.string().min(20),businessId:z.string().uuid(),knowledgeId:z.string().uuid(),
  status:z.enum(["confirmed","assumption","needs_confirmation","rejected"]),note:z.string().max(1000).optional(),
}).parse(v))
.handler(async ({data})=>{
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authError}=await client.auth.getUser(data.accessToken);
  if(authError||!auth.user)throw new Error("Your session has expired.");
  const admin=getAdminClient();
  const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",auth.user.id).maybeSingle();
  if(!business)throw new Error("Business access denied.");
  const {data:knowledge}=await admin.from("business_knowledge").select("id,fact_status").eq("id",data.knowledgeId).eq("business_id",data.businessId).maybeSingle();
  if(!knowledge)throw new Error("Business knowledge record was not found.");
  const {error:updateError}=await admin.from("business_knowledge").update({fact_status:data.status,updated_at:new Date().toISOString()})
    .eq("id",data.knowledgeId).eq("business_id",data.businessId);
  if(updateError)throw new Error("Business knowledge review could not be saved.");
  const {error:eventError}=await admin.from("business_knowledge_review_events").insert({
    business_id:data.businessId,knowledge_id:data.knowledgeId,actor_user_id:auth.user.id,
    previous_status:knowledge.fact_status,new_status:data.status,note:data.note??null,
  });
  if(eventError)throw new Error("Knowledge was updated, but its review history could not be recorded.");
  return {ok:true as const,status:data.status};
});
