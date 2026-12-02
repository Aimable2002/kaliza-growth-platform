import type { SupabaseClient } from "@supabase/supabase-js";
import { sendBirdSms } from "./bird.server";
import { summariseLedger, formatMoney } from "./finance";

async function notifyKalizaUserInternal(input:{
  admin:SupabaseClient;userId:string;businessId?:string|null;category:string;title:string;body:string;idempotencyKey:string;
}) {
  const {admin,userId,businessId,category,title,body,idempotencyKey}=input;
  const {data:preferences}=await admin.from("notification_preferences")
    .select("low_balance,campaign_updates,payment_updates,in_app_enabled,sms_enabled").eq("user_id",userId).maybeSingle();
  const categoryEnabled=category==="balance"?(preferences?.low_balance!==false)
    :category==="campaign"?(preferences?.campaign_updates!==false)
    :(["payment","withdrawal","subscription"].includes(category)?preferences?.payment_updates!==false:true);
  if(categoryEnabled&&preferences?.in_app_enabled!==false){
    const {error:inAppError}=await admin.from("notifications").upsert({
      user_id:userId,business_id:businessId??null,channel:"in_app",category,title,body,
      idempotency_key:`${idempotencyKey}:in-app`,status:"sent",sent_at:new Date().toISOString(),
    },{onConflict:"idempotency_key",ignoreDuplicates:true});
    if(inAppError)console.error("Kaliza in-app notification could not be saved",inAppError.message);
  }

  if(!categoryEnabled||preferences?.sms_enabled===false||process.env["KALIZA_NOTIFICATIONS_ENABLED"]!=="true") return;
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
    await admin.from("integration_health").upsert({provider:"bird",status:"healthy",last_checked_at:new Date().toISOString(),last_success_at:new Date().toISOString(),last_error_code:null,metadata:{}}).then(()=>undefined).catch(logError=>console.error("Bird health logging failed",logError));
    await admin.from("notifications").upsert({
      user_id:userId,business_id:businessId??null,channel:"sms",category,title,body,
      idempotency_key:`${idempotencyKey}:sms`,status:"sent",provider_message_id:messageId,
      sent_at:new Date().toISOString(),
    },{onConflict:"idempotency_key",ignoreDuplicates:true});
  }catch(error){
    const message=error instanceof Error?error.message:"Bird SMS failed";
    await admin.from("integration_health").upsert({provider:"bird",status:"degraded",last_checked_at:new Date().toISOString(),last_error_code:"bird_sms_failed",metadata:{message:message.slice(0,500)}}).then(()=>undefined).catch(logError=>console.error("Bird health logging failed",logError));
    await admin.from("notifications").upsert({
      user_id:userId,business_id:businessId??null,channel:"sms",category,title,body,
      idempotency_key:`${idempotencyKey}:sms`,status:"failed",metadata:{error:message},
    },{onConflict:"idempotency_key",ignoreDuplicates:true});
  }
}

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { requiredEnv } from "./provider-http.server";

async function notificationUser(token:string){
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user)throw new Error("Your session has expired.");
  return data.user;
}
export const getMyNotifications=createServerFn({method:"POST"})
.inputValidator(v=>z.object({accessToken:z.string().min(20)}).parse(v))
.handler(async ({data})=>{
  const user=await notificationUser(data.accessToken);
  const admin=getAdminClient();
  const {data:items,error}=await admin.from("notifications").select("id,business_id,channel,category,title,body,status,created_at,sent_at,read_at,metadata")
    .eq("user_id",user.id).order("created_at",{ascending:false}).limit(60);
  if(error)throw new Error("Notifications could not be loaded.");
  return items??[];
});
export const markNotificationRead=createServerFn({method:"POST"})
.inputValidator(v=>z.object({accessToken:z.string().min(20),notificationId:z.string().uuid()}).parse(v))
.handler(async ({data})=>{
  const user=await notificationUser(data.accessToken);
  const admin=getAdminClient();
  const {error}=await admin.from("notifications").update({status:"read",read_at:new Date().toISOString()})
    .eq("id",data.notificationId).eq("user_id",user.id);
  if(error)throw new Error("Notification could not be marked as read.");
  return {ok:true as const};
});

export async function notifyKalizaUser(input:Parameters<typeof notifyKalizaUserInternal>[0]){
  try{await notifyKalizaUserInternal(input);}
  catch(error){console.error("Kaliza notification delivery failed",error);}
}

export async function notifyLowAdvertisingBalance(admin:SupabaseClient,businessId:string,userId:string){
  const [{data:entries,error:ledgerError},{data:config,error:configError}]=await Promise.all([
    admin.from("ledger_entries").select("entry_type,amount_minor").eq("business_id",businessId),
    admin.from("platform_config").select("min_active_balance_minor,currency,server_timezone").eq("id",true).single(),
  ]);
  if(ledgerError||configError||!config)return;
  const summary=summariseLedger(entries??[]);
  const threshold=Number(config.min_active_balance_minor);
  if(summary.remainingMinor>threshold)return;
  const day=new Date().toLocaleDateString("en-CA",{timeZone:config.server_timezone});
  await notifyKalizaUser({
    admin,userId,businessId,category:"balance",title:"Advertising balance is low",
    body:"Your available advertising allocation is "+formatMoney(summary.remainingMinor,config.currency)+
      ". Add funds before launching or continuing campaigns.",
    idempotencyKey:"balance:"+businessId+":"+day,
  });
}
