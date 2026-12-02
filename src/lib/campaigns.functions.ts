import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { centralMetaAccountId, runMetaTool } from "./superclerk.server";
import { requiredEnv } from "./provider-http.server";
import { notifyKalizaUser } from "./notifications.server";

const authSchema=z.object({accessToken:z.string().min(20),businessId:z.string().uuid()});
const createSchema=authSchema.extend({
  name:z.string().trim().min(3).max(120),
  budgetMinor:z.number().int().positive(),
  destinationUrl:z.string().url().refine(v=>v.startsWith("https://"),"Use a secure HTTPS destination URL."),
  imageUrl:z.string().url().refine(v=>v.startsWith("https://"),"Use a publicly accessible HTTPS image URL."),
  headline:z.string().trim().min(3).max(40),
  primaryText:z.string().trim().min(5).max(4096),
  callToAction:z.enum(["LEARN_MORE","SHOP_NOW","SIGN_UP","BOOK_NOW","CONTACT_US","GET_QUOTE","ORDER_NOW","BUY_NOW"]).default("LEARN_MORE"),
  specialAdCategory:z.enum(["NONE","EMPLOYMENT","FINANCIAL_PRODUCTS_SERVICES","HOUSING","ISSUES_ELECTIONS_POLITICS","ONLINE_GAMBLING_AND_GAMING"]).default("NONE"),
  countryCode:z.string().regex(/^[A-Z]{2}$/),
  ageMin:z.number().int().min(18).max(65).default(18),
  ageMax:z.number().int().min(18).max(65).default(65),
}).refine(v=>v.ageMax>=v.ageMin,{message:"Maximum age must be greater than or equal to minimum age.",path:["ageMax"]});

async function resolveUser(token:string){
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user) throw new Error("Your session has expired.");
  return data.user;
}
function resourceId(value:unknown){
  if(!value || typeof value!=="object") return null;
  const outer=value as Record<string,unknown>;
  const resource=outer["resource"]&&typeof outer["resource"]==="object"?outer["resource"] as Record<string,unknown>:outer;
  const id=resource["id"];
  return typeof id==="string"&&id.length>0?id:null;
}

export const listBusinessCampaigns=createServerFn({method:"POST"})
.inputValidator(v=>authSchema.parse(v))
.handler(async ({data})=>{
  const user=await resolveUser(data.accessToken);
  const admin=getAdminClient();
  const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle();
  if(!business) throw new Error("Business access denied.");
  const {data:campaigns,error}=await admin.from("campaigns").select("*,campaign_performance(date,impressions,reach,clicks,spend_minor,results,result_type,frequency,cpc_minor,cost_per_result_minor)").eq("business_id",data.businessId).order("created_at",{ascending:false});
  if(error) throw new Error("Campaigns could not be loaded.");
  return campaigns??[];
});

export const createMetaCampaign=createServerFn({method:"POST"})
.inputValidator(v=>createSchema.parse(v))
.handler(async ({data})=>{
  if(process.env["KALIZA_META_EXECUTION_ENABLED"]!=="true") throw new Error("Meta campaign execution is disabled until the central connection is verified.");
  const user=await resolveUser(data.accessToken);
  const admin=getAdminClient();
  const [{data:business},{data:config}]=await Promise.all([
    admin.from("businesses").select("id,marketing_status").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle(),
    admin.from("platform_config").select("currency,currency_precision,meta_currency_minor_unit_factor,min_active_balance_minor,meta_execution_enabled,campaign_default_duration_days").eq("id",true).single(),
  ]);
  if(!business) throw new Error("Business access denied.");
  if(!config?.meta_execution_enabled) throw new Error("Meta execution is disabled by an administrator.");
  if(business.marketing_status==="withdrawal_pending") throw new Error("Marketing is frozen while a withdrawal is reconciled.");
  if(data.specialAdCategory!=="NONE") throw new Error("This special-ad category requires its dedicated Meta compliance workflow. The standard traffic builder cannot safely launch it.");
  const accountId=centralMetaAccountId();
  const pageId=requiredEnv("SUPERCLERK_META_PAGE_ID");
  const durationDays=Number(config.campaign_default_duration_days);
  if(!Number.isInteger(durationDays)||durationDays<1||durationDays>90) throw new Error("Campaign duration policy is invalid.");

  const accountResult=await runMetaTool("meta_ads_get_account",{accountId});
  const accountOuter=accountResult as Record<string,unknown>;
  const account=(accountOuter["resource"]&&typeof accountOuter["resource"]==="object"?accountOuter["resource"]:accountOuter) as Record<string,unknown>;
  const accountCurrency=String(account["currency"]??"");
  if(accountCurrency && accountCurrency!==config.currency) throw new Error("The central Meta ad account currency does not match Kaliza's advertising wallet currency.");
  const accountStatus=account?.["account_status"];
  if(accountStatus!==undefined && accountStatus!==1 && accountStatus!=="ACTIVE") throw new Error("The central Meta ad account is not active.");
  const metaBudgetMinorUnits=Math.round(data.budgetMinor/Math.pow(10,Number(config.currency_precision))*Number(config.meta_currency_minor_unit_factor));
  if(!Number.isSafeInteger(metaBudgetMinorUnits)||metaBudgetMinorUnits<=0) throw new Error("Campaign budget cannot be represented in Meta's currency units.");

  const {data:campaignId,error:reserveError}=await admin.rpc("kaliza_reserve_campaign_budget",{
    p_business_id:data.businessId,p_user_id:user.id,p_name:data.name,p_objective:"OUTCOME_TRAFFIC",p_budget_minor:data.budgetMinor,
  });
  if(reserveError||!campaignId) throw new Error(reserveError?.message?.toLowerCase().includes("insufficient")
    ?"This budget would take the business below its required active balance. Fund the wallet or reduce the budget."
    :"The campaign budget could not be reserved safely.");

  const created:{campaignId:string|undefined;adSetId:string|undefined;creativeId:string|undefined;adId:string|undefined}={campaignId:undefined,adSetId:undefined,creativeId:undefined,adId:undefined};
  const startedAt=new Date(Date.now()+60_000);
  const endsAt=new Date(startedAt.getTime()+durationDays*24*60*60*1000);
  try{
    const campaignOutput=await runMetaTool("meta_ads_create_campaign",{
      accountId,name:data.name,objective:"OUTCOME_TRAFFIC",buyingType:"AUCTION",
      specialAdCategories:["NONE"],lifetimeBudgetMinorUnits:String(metaBudgetMinorUnits),
    });
    created.campaignId=resourceId(campaignOutput)??undefined;
    if(!created.campaignId) throw new Error("Meta did not return a campaign ID.");

    const adSetOutput=await runMetaTool("meta_ads_create_ad_set",{
      accountId,campaignId:created.campaignId,name:`${data.name} audience`,
      billingEvent:"IMPRESSIONS",optimizationGoal:"LINK_CLICKS",
      targeting:{
        geo_locations:{countries:[data.countryCode]},age_min:data.ageMin,age_max:data.ageMax,
        publisher_platforms:["facebook","instagram"],
        targeting_automation:{advantage_audience:0},
      },
      destinationType:"WEBSITE",bidStrategy:"LOWEST_COST_WITHOUT_CAP",
      startsAt:startedAt.toISOString(),endsAt:endsAt.toISOString(),
    });
    created.adSetId=resourceId(adSetOutput)??undefined;
    if(!created.adSetId) throw new Error("Meta did not return an ad set ID.");

    const creativeOutput=await runMetaTool("meta_ads_create_ad_creative",{
      accountId,name:`${data.name} creative`,
      content:{kind:"image",pageId,link:data.destinationUrl,imageUrl:data.imageUrl,message:data.primaryText,headline:data.headline,callToAction:{type:data.callToAction,link:data.destinationUrl}},
      multiAdvertiser:"OPT_OUT",
    });
    created.creativeId=resourceId(creativeOutput)??undefined;
    if(!created.creativeId) throw new Error("Meta did not return a creative ID.");

    const adOutput=await runMetaTool("meta_ads_create_ad",{
      accountId,adSetId:created.adSetId,creativeId:created.creativeId,name:`${data.name} ad`,status:"PAUSED",
    });
    created.adId=resourceId(adOutput)??undefined;
    if(!created.adId) throw new Error("Meta did not return an ad ID.");

    // Activate the ad first, the ad set second, and the campaign last.
    // The campaign's PAUSED state is the final spend gate until all assets exist.
    await runMetaTool("meta_ads_set_ad_status",{accountId,adId:created.adId,status:"ACTIVE"});
    await runMetaTool("meta_ads_set_ad_set_status",{accountId,adSetId:created.adSetId,status:"ACTIVE"});
    await runMetaTool("meta_ads_set_campaign_status",{accountId,campaignId:created.campaignId,status:"ACTIVE"});

    const providerData={...created,accountId,pageId,destinationUrl:data.destinationUrl,imageUrl:data.imageUrl,startsAt:startedAt.toISOString(),endsAt:endsAt.toISOString()};
    const {error:updateError}=await admin.from("campaigns").update({
      provider_campaign_id:created.campaignId,status:"active",pause_reason:null,provider_data:providerData,
      updated_at:new Date().toISOString(),
    }).eq("id",campaignId);
    if(updateError){
      await runMetaTool("meta_ads_set_campaign_status",{accountId,campaignId:created.campaignId,status:"PAUSED"}).catch(()=>undefined);
      throw new Error("The campaign is active in Meta but Kaliza could not finalize its record. It has been paused for reconciliation.");
    }
    await admin.from("businesses").update({marketing_status:"active"}).eq("id",data.businessId);
    await notifyKalizaUser({admin,userId:user.id,businessId:data.businessId,category:"campaign",title:"Campaign is live",body:`Meta confirmed that "${data.name}" is active. Kaliza will monitor its delivery and performance.`,idempotencyKey:`campaign:${campaignId}:active`});
    return {ok:true as const,campaignId,providerCampaignId:created.campaignId,adSetId:created.adSetId,adId:created.adId,status:"active"};
  }catch(error){
    // A partial Meta build is never left intentionally delivering.
    if(created.campaignId) await runMetaTool("meta_ads_set_campaign_status",{accountId,campaignId:created.campaignId,status:"PAUSED"}).catch(()=>undefined);
    if(created.adSetId) await runMetaTool("meta_ads_set_ad_set_status",{accountId,adSetId:created.adSetId,status:"PAUSED"}).catch(()=>undefined);
    if(created.adId) await runMetaTool("meta_ads_set_ad_status",{accountId,adId:created.adId,status:"PAUSED"}).catch(()=>undefined);
    await admin.from("ledger_entries").insert({
      business_id:data.businessId,entry_type:"reservation_release",amount_minor:data.budgetMinor,currency:config.currency,
      idempotency_key:`campaign-release:${campaignId}`,note:"Campaign setup failed; budget reservation released",
    });
    await admin.from("campaigns").update({status:"failed",pause_reason:"provider_creation_failed",provider_data:created,updated_at:new Date().toISOString()}).eq("id",campaignId);
    throw error;
  }
});

export const pauseMetaCampaign=createServerFn({method:"POST"})
.inputValidator(authSchema.extend({campaignId:z.string().uuid()}))
.handler(async ({data})=>{
  if(process.env["KALIZA_META_EXECUTION_ENABLED"]!=="true") throw new Error("Meta connection is disabled.");
  const user=await resolveUser(data.accessToken);
  const admin=getAdminClient();
  const {data:campaign}=await admin.from("campaigns").select("id,business_id,provider_campaign_id,status").eq("id",data.campaignId).eq("business_id",data.businessId).maybeSingle();
  if(!campaign) throw new Error("Campaign not found.");
  const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle();
  if(!business) throw new Error("Business access denied.");
  if(!campaign.provider_campaign_id) throw new Error("This campaign has no confirmed Meta campaign ID.");
  await runMetaTool("meta_ads_set_campaign_status",{accountId:centralMetaAccountId(),campaignId:campaign.provider_campaign_id,status:"PAUSED"});
  const {error}=await admin.from("campaigns").update({status:"paused",pause_reason:"owner_requested",manually_paused:true,updated_at:new Date().toISOString()}).eq("id",campaign.id);
  if(error) throw new Error("Meta paused the campaign, but Kaliza could not update its local status. Refresh and reconcile.");
  return {ok:true as const,status:"paused"};
});

export const syncMetaCampaignInsights=createServerFn({method:"POST"})
.inputValidator(authSchema)
.handler(async ({data})=>{
  if(process.env["KALIZA_META_EXECUTION_ENABLED"]!=="true") throw new Error("Meta connection is disabled.");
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
  const rows=Array.isArray((output as Record<string,unknown>)["data"])?(output as {data:Record<string,unknown>[]}).data:[];
  for(const row of rows){
    const campaign=(campaigns??[]).find(c=>c.provider_campaign_id===String(row["campaign_id"]));
    if(!campaign) continue;
    const spend=Number(row["spend"]??0);
    await admin.from("campaign_performance").upsert({
      business_id:data.businessId,campaign_id:campaign.id,date:String(row["date_start"]??new Date().toISOString().slice(0,10)),
      impressions:Number(row["impressions"]??0),reach:Number(row["reach"]??0),clicks:Number(row["clicks"]??0),
      spend_minor:Math.round(spend*100),frequency:row["frequency"]==null?null:Number(row["frequency"]),raw_metrics:row,
    },{onConflict:"campaign_id,date"});
  }
  await admin.from("campaigns").update({last_synced_at:new Date().toISOString()}).eq("business_id",data.businessId);
  return {synced:rows.length};
});
