import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { centralMetaAccountId, runMetaTool } from "./superclerk.server";
import { requiredEnv } from "./provider-http.server";

const authSchema=z.object({accessToken:z.string().min(20),businessId:z.string().uuid()});
const createSchema=authSchema.extend({
  name:z.string().trim().min(3).max(120),
  objective:z.enum(["OUTCOME_AWARENESS","OUTCOME_ENGAGEMENT","OUTCOME_LEADS","OUTCOME_TRAFFIC","OUTCOME_SALES"]),
  budgetMinor:z.number().int().positive(),
  specialAdCategory:z.enum(["NONE","EMPLOYMENT","FINANCIAL_PRODUCTS_SERVICES","HOUSING","ISSUES_ELECTIONS_POLITICS"]).default("NONE"),
});

async function resolveUser(token:string){
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user) throw new Error("Your session has expired.");
  return data.user;
}

export const listBusinessCampaigns=createServerFn({method:"POST"})
.inputValidator(v=>authSchema.parse(v))
.handler(async ({data})=>{
  const user=await resolveUser(data.accessToken);
  const admin=getAdminClient();
  const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle();
  if(!business) throw new Error("Business access denied.");
  const {data:campaigns,error}=await admin.from("campaigns").select("*").eq("business_id",data.businessId).order("created_at",{ascending:false});
  if(error) throw new Error("Campaigns could not be loaded.");
  return campaigns??[];
});

export const createMetaCampaign=createServerFn({method:"POST"})
.inputValidator(v=>createSchema.parse(v))
.handler(async ({data})=>{
  if(process.env.KALIZA_META_EXECUTION_ENABLED!=="true") throw new Error("Meta campaign execution is disabled until the central connection is verified.");
  const user=await resolveUser(data.accessToken);
  const admin=getAdminClient();
  const [{data:business},{data:config}]=await Promise.all([
    admin.from("businesses").select("id,marketing_status").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle(),
    admin.from("platform_config").select("currency,min_active_balance_minor,meta_execution_enabled").eq("id",true).single(),
  ]);
  if(!business) throw new Error("Business access denied.");
  if(!config?.meta_execution_enabled) throw new Error("Meta execution is disabled by an administrator.");
  if(business.marketing_status==="withdrawal_pending") throw new Error("Marketing is frozen while a withdrawal is reconciled.");
  const currency=config.currency;
  const {data:ledger,error:ledgerError}=await admin.from("ledger_entries").select("entry_type,amount_minor").eq("business_id",data.businessId);
  if(ledgerError) throw new Error("Advertising balance could not be verified.");
  const total=(ledger??[]).reduce((sum,e)=>sum+(["net_allocation","adjustment","reservation_release"].includes(e.entry_type)?Number(e.amount_minor):["reservation","ad_spend","withdrawal_freeze","withdrawal_paid"].includes(e.entry_type)?-Number(e.amount_minor):0),0);
  if(total-data.budgetMinor<Number(config.min_active_balance_minor)) throw new Error("The campaign would leave the business below its required minimum active balance.");
  const localId=crypto.randomUUID();
  const {data:campaign,error:insertError}=await admin.from("campaigns").insert({
    business_id:data.businessId,created_by:user.id,name:data.name,objective:data.objective,budget_minor:data.budgetMinor,
    currency,status:"pending_approval",pause_reason:"provider_creation_pending",
  }).select("id").single();
  if(insertError||!campaign) throw new Error("The campaign could not be saved.");
  const {error:reserveError}=await admin.from("ledger_entries").insert({
    business_id:data.businessId,entry_type:"reservation",amount_minor:data.budgetMinor,currency,
    idempotency_key:`campaign-reserve:${campaign.id}`,note:"Campaign budget reserved before provider execution",
  });
  if(reserveError){await admin.from("campaigns").update({status:"failed",pause_reason:"reservation_failed"}).eq("id",campaign.id);throw new Error("The campaign budget could not be reserved.");}
  try{
    const output=await runMetaTool("meta_ads_create_campaign",{
      accountId:centralMetaAccountId(),name:data.name,objective:data.objective,buyingType:"AUCTION",
      specialAdCategories:[data.specialAdCategory],isAdsetBudgetSharingEnabled:false,
      lifetimeBudgetMinorUnits:String(data.budgetMinor),
    });
    const payload=output as {resource?:{id?:string;status?:string}};
    const providerId=payload.resource?.id;
    if(!providerId) throw new Error("Meta did not return a campaign identifier.");
    const {error:updateError}=await admin.from("campaigns").update({
      provider_campaign_id:providerId,status:"paused",pause_reason:"awaiting_ad_set_and_creative",
      provider_data:output,updated_at:new Date().toISOString(),
    }).eq("id",campaign.id);
    if(updateError) throw new Error("The Meta campaign exists but its Kaliza record needs reconciliation.");
    return {ok:true as const,campaignId:campaign.id,providerCampaignId:providerId,status:"paused"};
  }catch(error){
    await admin.from("ledger_entries").insert({
      business_id:data.businessId,entry_type:"reservation_release",amount_minor:data.budgetMinor,currency,
      idempotency_key:`campaign-release:${campaign.id}`,note:"Campaign creation failed; reservation released",
    });
    await admin.from("campaigns").update({status:"failed",pause_reason:"provider_creation_failed"}).eq("id",campaign.id);
    throw error;
  }
});

export const syncMetaCampaignInsights=createServerFn({method:"POST"})
.inputValidator(authSchema)
.handler(async ({data})=>{
  if(process.env.KALIZA_META_EXECUTION_ENABLED!=="true") throw new Error("Meta connection is disabled.");
  const user=await resolveUser(data.accessToken);
  const admin=getAdminClient();
  const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle();
  if(!business) throw new Error("Business access denied.");
  const {data:campaigns,error}=await admin.from("campaigns").select("id,provider_campaign_id").eq("business_id",data.businessId).not("provider_campaign_id","is",null);
  if(error) throw new Error("Campaign list unavailable.");
  const output=await runMetaTool("meta_ads_get_insights",{
    accountId:centralMetaAccountId(),
    query:{level:"campaign",fields:["campaign_id","campaign_name","impressions","reach","clicks","spend","actions","frequency","date_start"],dateRange:{preset:"last_30d"}},
    limit:100,
  });
  const rows=Array.isArray((output as {data?:unknown[]}).data)?(output as {data:Record<string,unknown>[]}).data:[];
  for(const row of rows){
    const campaign=(campaigns??[]).find(c=>c.provider_campaign_id===String(row.campaign_id));
    if(!campaign) continue;
    const spend=Number(row.spend??0);
    await admin.from("campaign_performance").upsert({
      business_id:data.businessId,campaign_id:campaign.id,date:String(row.date_start??new Date().toISOString().slice(0,10)),
      impressions:Number(row.impressions??0),reach:Number(row.reach??0),clicks:Number(row.clicks??0),
      spend_minor:Math.round(spend*100),frequency:row.frequency==null?null:Number(row.frequency),raw_metrics:row,
    },{onConflict:"campaign_id,date"});
  }
  await admin.from("campaigns").update({last_synced_at:new Date().toISOString()}).eq("business_id",data.businessId);
  return {synced:rows.length};
});
