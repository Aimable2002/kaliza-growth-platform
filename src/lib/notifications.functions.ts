import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { sendBirdSms } from "./bird.server";
import { requiredEnv } from "./provider-http.server";

const sendSchema=z.object({
  accessToken:z.string().min(20),businessId:z.string().uuid().optional(),
  title:z.string().trim().min(1).max(120),body:z.string().trim().min(1).max(1600),
  category:z.string().trim().min(1).max(80),smsTo:z.string().trim().min(8).max(20).optional(),
});
export const sendKalizaNotification=createServerFn({method:"POST"}).inputValidator(v=>sendSchema.parse(v)).handler(async ({data})=>{
  const auth=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:session,error}=await auth.auth.getUser(data.accessToken);
  if(error||!session.user) throw new Error("Your session has expired.");
  const admin=getAdminClient();
  if(data.businessId){
    const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",session.user.id).maybeSingle();
    if(!business) throw new Error("Business access denied.");
  }
  const idempotencyKey=crypto.randomUUID();
  const {data:notice,error:insertError}=await admin.from("notifications").insert({
    user_id:session.user.id,business_id:data.businessId??null,channel:"in_app",category:data.category,
    title:data.title,body:data.body,idempotency_key:idempotencyKey,status:"sent",sent_at:new Date().toISOString(),
  }).select("id").single();
  if(insertError||!notice) throw new Error("Notification could not be saved.");
  if(data.smsTo && process.env["KALIZA_NOTIFICATIONS_ENABLED"]==="true"){
    try{
      const sent=await sendBirdSms({to:data.smsTo,body:data.body,idempotencyKey});
      await admin.from("notifications").insert({
        user_id:session.user.id,business_id:data.businessId??null,channel:"sms",category:data.category,
        title:data.title,body:data.body,idempotency_key:`${idempotencyKey}:sms`,status:"sent",
        provider_message_id:String((sent as {id?:unknown}).id??"")||null,sent_at:new Date().toISOString(),
      });
    }catch(error){
      await admin.from("notifications").insert({
        user_id:session.user.id,business_id:data.businessId??null,channel:"sms",category:data.category,
        title:data.title,body:data.body,idempotency_key:`${idempotencyKey}:sms`,status:"failed",
        metadata:{error:error instanceof Error?error.message:"SMS provider failed"},
      });
    }
  }
  return {ok:true as const,id:notice.id};
});
