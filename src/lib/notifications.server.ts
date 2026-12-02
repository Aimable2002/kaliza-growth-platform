import type { SupabaseClient } from "@supabase/supabase-js";
import { sendBirdSms } from "./bird.server";

export async function notifyKalizaUser(input:{
  admin:SupabaseClient;userId:string;businessId?:string|null;category:string;title:string;body:string;idempotencyKey:string;
}) {
  const {admin,userId,businessId,category,title,body,idempotencyKey}=input;
  const {error:inAppError}=await admin.from("notifications").upsert({
    user_id:userId,business_id:businessId??null,channel:"in_app",category,title,body,
    idempotency_key:`${idempotencyKey}:in-app`,status:"sent",sent_at:new Date().toISOString(),
  },{onConflict:"idempotency_key",ignoreDuplicates:true});
  if(inAppError) console.error("Kaliza in-app notification could not be saved",inAppError.message);

  if(process.env["KALIZA_NOTIFICATIONS_ENABLED"]!=="true") return;
  const {data:config}=await admin.from("platform_config").select("notifications_enabled").eq("id",true).single();
  if(!config?.notifications_enabled) return;
  const {data:authUser,error:userError}=await admin.auth.admin.getUserById(userId);
  if(userError||!authUser.user?.phone||!authUser.user.phone_confirmed_at) return;
  try{
    const sent=await sendBirdSms({
      to:authUser.user.phone.startsWith("+")?authUser.user.phone:`+${authUser.user.phone}`,
      body,idempotencyKey:`${idempotencyKey}:sms`,
    });
    const result=sent as Record<string,unknown>;
    const messageId=typeof result["id"]==="string"?result["id"]:typeof result["messageId"]==="string"?result["messageId"]:null;
    await admin.from("provider_health").upsert({provider:"bird",status:"healthy",last_checked_at:new Date().toISOString(),last_success_at:new Date().toISOString(),last_error:null,updated_at:new Date().toISOString()}).then(()=>undefined).catch(error=>console.error("Bird health logging failed",error));
    await admin.from("notifications").upsert({
      user_id:userId,business_id:businessId??null,channel:"sms",category,title,body,
      idempotency_key:`${idempotencyKey}:sms`,status:"sent",provider_message_id:messageId,
      sent_at:new Date().toISOString(),
    },{onConflict:"idempotency_key",ignoreDuplicates:true});
  }catch(error){
    const message=error instanceof Error?error.message:"Bird SMS failed";
    await admin.from("provider_health").upsert({provider:"bird",status:"degraded",last_checked_at:new Date().toISOString(),last_error:message.slice(0,500),updated_at:new Date().toISOString()}).then(()=>undefined).catch(logError=>console.error("Bird health logging failed",logError));
    await admin.from("notifications").upsert({
      user_id:userId,business_id:businessId??null,channel:"sms",category,title,body,
      idempotency_key:`${idempotencyKey}:sms`,status:"failed",
      metadata:{error:message},
    },{onConflict:"idempotency_key",ignoreDuplicates:true});
  }
}
