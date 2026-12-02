import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { requiredEnv } from "./provider-http.server";
import { createClient } from "@supabase/supabase-js";

const tokenSchema=z.object({accessToken:z.string().min(20)});
async function requireAdmin(accessToken:string){
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(accessToken);
  if(error||!data.user)throw new Error("Your session has expired.");
  const admin=getAdminClient();
  const {data:role}=await admin.from("user_roles").select("user_id").eq("user_id",data.user.id).eq("role","admin").maybeSingle();
  if(!role)throw new Error("Administrator access required.");
  return {admin,user:data.user};
}

export const getAdminOperations=createServerFn({method:"POST"})
.inputValidator(v=>tokenSchema.parse(v))
.handler(async ({data})=>{
  const {admin}=await requireAdmin(data.accessToken);
  const [health,tasks,usage,audit,withdrawals]=await Promise.all([
    admin.from("provider_health").select("*").order("provider"),
    admin.from("agent_tasks").select("id,business_id,user_id,status,input_text,result_text,actual_credits,provider_cost_usd,created_at,completed_at,businesses(name)")
      .order("created_at",{ascending:false}).limit(12),
    admin.from("ai_usage_events").select("id,business_id,user_id,provider_model,input_tokens,output_tokens,provider_cost_usd,retail_value_usd,credits_charged,created_at,task_type")
      .order("created_at",{ascending:false}).limit(20),
    admin.from("admin_audit_log").select("id,actor_user_id,action,entity_type,entity_id,details,created_at")
      .order("created_at",{ascending:false}).limit(20),
    admin.from("withdrawal_requests").select("id,business_id,user_id,requested_minor,currency,status,created_at,admin_note")
      .in("status",["reconciling","requested","approved","processing"]).order("created_at",{ascending:true}).limit(50),
  ]);
  for(const result of [health,tasks,usage,audit,withdrawals])if(result.error)throw new Error("Administrator operations data could not be loaded.");
  return {health:health.data??[],tasks:tasks.data??[],usage:usage.data??[],audit:audit.data??[],withdrawals:withdrawals.data??[]};
});

export const listAdminUsers=createServerFn({method:"POST"})
.inputValidator(v=>tokenSchema.parse(v))
.handler(async ({data})=>{
  const {admin}=await requireAdmin(data.accessToken);
  const {data:authData,error:authError}=await admin.auth.admin.listUsers({page:1,perPage:100});
  if(authError)throw new Error("User directory could not be loaded.");
  const users=authData.users??[];
  const ids=users.map(user=>user.id);
  if(!ids.length)return [];
  const [roles,businesses]=await Promise.all([
    admin.from("user_roles").select("user_id,role").in("user_id",ids),
    admin.from("businesses").select("id,owner_id,name").in("owner_id",ids),
  ]);
  if(roles.error||businesses.error)throw new Error("User roles or business memberships could not be loaded.");
  return users.map(user=>{
    const userRoles=(roles.data??[]).filter(item=>item.user_id===user.id).map(item=>item.role);
    const owned=(businesses.data??[]).filter(item=>item.owner_id===user.id);
    return {id:user.id,email:user.email??"",createdAt:user.created_at,lastSignInAt:user.last_sign_in_at??null,
      role:userRoles.includes("admin")?"admin":"user",businesses:owned.map(item=>({id:item.id,name:item.name}))};
  });
});

export const updateAdminUserRole=createServerFn({method:"POST"})
.inputValidator(v=>tokenSchema.extend({targetUserId:z.string().uuid(),role:z.enum(["user","admin"])}).parse(v))
.handler(async ({data})=>{
  const {admin,user}=await requireAdmin(data.accessToken);
  if(data.role==="user"){
    const {count,error:countError}=await admin.from("user_roles").select("id",{count:"exact",head:true}).eq("role","admin");
    if(countError)throw new Error("Administrator role count could not be verified.");
    const {data:target}=await admin.from("user_roles").select("id").eq("user_id",data.targetUserId).eq("role","admin").maybeSingle();
    if(target&&Number(count??0)<=1)throw new Error("The last administrator cannot be demoted.");
    const {error:deleteError}=await admin.from("user_roles").delete().eq("user_id",data.targetUserId).eq("role","admin");
    if(deleteError)throw new Error("Administrator role could not be removed.");
    await admin.from("user_roles").upsert({user_id:data.targetUserId,role:"user"},{onConflict:"user_id,role",ignoreDuplicates:true});
  }else{
    const {data:target,error:targetError}=await admin.auth.admin.getUserById(data.targetUserId);
    if(targetError||!target.user)throw new Error("Target user was not found.");
    const {error}=await admin.from("user_roles").upsert([
      {user_id:data.targetUserId,role:"user"},{user_id:data.targetUserId,role:"admin"},
    ],{onConflict:"user_id,role",ignoreDuplicates:true});
    if(error)throw new Error("Administrator role could not be assigned.");
  }
  await admin.from("admin_audit_log").insert({
    actor_user_id:user.id,action:"user_role_changed",entity_type:"user",entity_id:data.targetUserId,
    details:{new_role:data.role},
  });
  return {ok:true as const};
});
