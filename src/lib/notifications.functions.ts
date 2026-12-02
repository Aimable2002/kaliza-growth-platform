import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { requiredEnv } from "./provider-http.server";

const schema=z.object({accessToken:z.string().min(20),notificationId:z.string().uuid()});
export const markNotificationRead=createServerFn({method:"POST"}).inputValidator(v=>schema.parse(v)).handler(async ({data})=>{
  const auth=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:session,error}=await auth.auth.getUser(data.accessToken);
  if(error||!session.user) throw new Error("Your session has expired.");
  const admin=getAdminClient();
  const {error:updateError}=await admin.from("notifications").update({status:"read",read_at:new Date().toISOString()})
    .eq("id",data.notificationId).eq("user_id",session.user.id);
  if(updateError) throw new Error("Notification could not be marked as read.");
  return {ok:true as const};
});
