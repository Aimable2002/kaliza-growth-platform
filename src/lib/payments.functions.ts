import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { createFlutterwaveOrder, verifyFlutterwaveOrder } from "./flutterwave.server";
import { constantTimeEqual, requiredEnv } from "./provider-http.server";
import { notifyKalizaUser } from "./notifications.server";

const paymentSchema=z.object({
  accessToken:z.string().min(20),
  businessId:z.string().uuid().optional(),
  purpose:z.enum(["ad_deposit","ai_topup","subscription"]),
  paymentMethod:z.literal("card"),
  amountMinor:z.number().int().positive(),
  currency:z.string().regex(/^[A-Z]{3}$/),
  creditAmount:z.number().int().positive().optional(),
  planId:z.string().uuid().optional(),
  customer:z.object({
    fullName:z.string().trim().min(2).max(100),
    phoneCountryCode:z.string().regex(/^\d{1,3}$/),
    phoneNumber:z.string().regex(/^\d{7,10}$/),
    city:z.string().trim().min(2).max(80),
    country:z.string().regex(/^[A-Z]{2}$/),
    line1:z.string().trim().min(3).max(120),
    postalCode:z.string().trim().min(2).max(20),
    state:z.string().trim().min(2).max(80),
  }),
});
const verifySchema=z.object({accessToken:z.string().min(20),paymentIntentId:z.string().uuid()});

async function userFromToken(token:string){
  const client=createClient(requiredEnv("KALIZA_SUPABASE_URL"),requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user) throw new Error("Your session has expired. Sign in again.");
  return data.user;
}
function amountDecimal(amountMinor:number,precision:number){return amountMinor/Math.pow(10,precision);}

export const createPaymentIntent=createServerFn({method:"POST"}).inputValidator(v=>paymentSchema.parse(v)).handler(async ({data})=>{
  if(process.env["KALIZA_PAYMENTS_ENABLED"]!=="true") return {ok:false as const,message:"Payments are disabled by the deployment configuration."};
  const user=await userFromToken(data.accessToken);
  if(data.purpose==="ad_deposit"&&!data.businessId) throw new Error("Select a business before funding advertising.");
  if(data.purpose==="ai_topup"&&(!data.creditAmount||data.businessId)) throw new Error("Choose a valid AI credit top-up.");
  if(data.purpose==="subscription"&&!data.planId) throw new Error("Choose a subscription plan.");
  const admin=getAdminClient();
  if(data.businessId){
    const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle();
    if(!business) throw new Error("This business is not available to your account.");
  }
  const {data:config,error:configError}=await admin.from("platform_config")
    .select("currency,currency_precision,min_deposit_minor,payments_enabled").eq("id",true).single();
  if(configError||!config) throw new Error("Payment configuration is unavailable.");
  if(!config.payments_enabled) throw new Error("Flutterwave payments are disabled by the administrator.");
  if(data.purpose==="ad_deposit"&&data.amountMinor<Number(config.min_deposit_minor)) throw new Error("The deposit is below the configured minimum.");
  if(data.purpose==="ad_deposit"&&data.currency!==config.currency) throw new Error("Advertising deposits must use the platform settlement currency.");
  if(data.purpose==="subscription"){
    const {data:plan}=await admin.from("subscription_plans").select("id,price_minor,currency,active").eq("id",data.planId).eq("active",true).maybeSingle();
    if(!plan||Number(plan.price_minor)!==data.amountMinor||plan.currency!==data.currency) throw new Error("The selected subscription price has changed. Refresh and try again.");
  }
  const reference=`KZ-${crypto.randomUUID().replace(/-/g,"")}`;
  const {data:intent,error:insertError}=await admin.from("payment_intents").insert({
    business_id:data.businessId??null,user_id:user.id,purpose:data.purpose,payment_method:"card",
    amount_minor:data.amountMinor,currency_precision:config.currency_precision,currency:data.currency,
    credit_amount:data.creditAmount??null,subscription_plan_id:data.planId??null,reference,status:"pending",
  }).select("id").single();
  if(insertError||!intent) throw new Error("The payment could not be initialized.");
  try{
    const origin=process.env["KALIZA_APP_URL"]||"";
    if(!origin) throw new Error("KALIZA_APP_URL is required for payment redirects.");
    const result=await createFlutterwaveOrder({
      amount:amountDecimal(data.amountMinor,config.currency_precision),currency:data.currency,reference,
      email:user.email??"",redirectUrl:`${origin.replace(/\/$/,"")}/app/wallet?payment=${intent.id}`,
      paymentMethod:"card",customer:data.customer,
    });
    if(!result.checkoutUrl) throw new Error("Flutterwave did not return a hosted checkout URL.");
    const {error:updateError}=await admin.from("payment_intents").update({
      provider_order_id:result.orderId,checkout_url:result.checkoutUrl,provider_status:result.status,status:"processing",
      provider_payload:result.raw,
    }).eq("id",intent.id);
    if(updateError) throw new Error("The provider order was created but could not be recorded. Contact support before retrying.");
    return {ok:true as const,paymentIntentId:intent.id,checkoutUrl:result.checkoutUrl,providerStatus:result.status};
  }catch(error){
    await admin.from("payment_intents").update({status:"failed",provider_status:"failed"}).eq("id",intent.id);
    throw error;
  }
});

export const verifyMyPayment=createServerFn({method:"POST"}).inputValidator(v=>verifySchema.parse(v)).handler(async ({data})=>{
  const user=await userFromToken(data.accessToken);
  const admin=getAdminClient();
  const {data:intent,error}=await admin.from("payment_intents").select("*").eq("id",data.paymentIntentId).eq("user_id",user.id).maybeSingle();
  if(error||!intent) throw new Error("Payment intent not found.");
  if(intent.status==="succeeded") return {ok:true as const,status:"succeeded"};
  if(!intent.provider_order_id) return {ok:false as const,status:intent.status};
  const order=await verifyFlutterwaveOrder(intent.provider_order_id);
  const expectedAmount=amountDecimal(Number(intent.amount_minor),Number(intent.currency_precision??2));
  if(order.reference!==intent.reference||order.currency!==intent.currency||Math.abs(Number(order.amount)-expectedAmount)>0.000001){
    throw new Error("Flutterwave verification did not match the expected amount, currency and reference.");
  }
  if(order.status!=="completed"&&order.status!=="succeeded") return {ok:false as const,status:order.status??"pending"};
  const {error:completeError}=await admin.rpc("kaliza_complete_payment",{
    p_payment_intent_id:intent.id,p_provider_reference:String(order.id??intent.provider_order_id),p_provider_payload:order,
  });
  if(completeError) throw new Error("Payment was verified but account allocation needs reconciliation. Contact support.");
  await notifyKalizaUser({admin,userId:user.id,businessId:intent.business_id,category:"payment",title:"Advertising funds added",body:"Flutterwave confirmed your payment. Your net advertising allocation is now available in the business wallet.",idempotencyKey:`payment:${intent.id}:succeeded`});
  return {ok:true as const,status:"succeeded"};
});

export async function handleFlutterwaveWebhook(request:Request){
  const secret=requiredEnv("FLUTTERWAVE_WEBHOOK_SECRET");
  if(!constantTimeEqual(request.headers.get("verif-hash"),secret)) return new Response("Unauthorized",{status:401});
  const payload=await request.json() as {event?:string;data?:{id?:string|number;reference?:string;tx_ref?:string}};
  const reference=payload.data?.reference??payload.data?.tx_ref;
  const orderId=payload.data?.id;
  if(!reference||!orderId) return new Response("Ignored",{status:200});
  const admin=getAdminClient();
  const {data:intent}=await admin.from("payment_intents").select("id,user_id,business_id,purpose,provider_order_id,reference,amount_minor,currency,currency_precision").eq("reference",reference).maybeSingle();
  if(!intent) return new Response("Unknown reference",{status:200});
  const order=await verifyFlutterwaveOrder(String(orderId));
  const expectedAmount=amountDecimal(Number(intent.amount_minor),Number(intent.currency_precision??2));
  if(order.reference!==intent.reference||order.currency!==intent.currency||Math.abs(Number(order.amount)-expectedAmount)>0.000001||!["completed","succeeded"].includes(String(order.status))){
    return new Response("Payment not verified",{status:200});
  }
  const {error}=await admin.rpc("kaliza_complete_payment",{
    p_payment_intent_id:intent.id,p_provider_reference:String(order.id??orderId),p_provider_payload:order,
  });
  if(error) return new Response("Reconciliation required",{status:500});
  await notifyKalizaUser({admin,userId:intent.user_id,businessId:intent.business_id,category:"payment",title:"Advertising funds added",body:"Flutterwave confirmed your payment. Your net advertising allocation is now available in the business wallet.",idempotencyKey:`payment:${intent.id}:succeeded`});
  return new Response("OK",{status:200});
}
