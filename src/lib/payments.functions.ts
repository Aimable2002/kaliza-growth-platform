import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";
import { createFlutterwaveOrder, verifyFlutterwaveOrder } from "./flutterwave.server";
import { constantTimeEqual, requiredEnv } from "./provider-http.server";

const paymentSchema = z.object({
  accessToken: z.string().min(20),
  businessId: z.string().uuid().optional(),
  purpose: z.enum(["ad_deposit","ai_topup","subscription"]),
  paymentMethod: z.enum(["card","stablecoin"]),
  amountMinor: z.number().int().positive(),
  currency: z.string().regex(/^[A-Z]{3,5}$/),
  creditAmount: z.number().int().positive().optional(),
  planId: z.string().uuid().optional(),
});
const verifySchema = z.object({ accessToken: z.string().min(20), paymentIntentId: z.string().uuid() });

async function userFromToken(token: string) {
  const url = requiredEnv("KALIZA_SUPABASE_URL");
  const key = requiredEnv("KALIZA_SUPABASE_PUBLISHABLE_KEY");
  const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.getUser(token);
  if(error || !data.user) throw new Error("Your session has expired. Sign in again.");
  return data.user;
}

export const createPaymentIntent = createServerFn({method:"POST"})
  .inputValidator(v=>paymentSchema.parse(v))
  .handler(async ({data})=>{
    if(process.env["KALIZA_PAYMENTS_ENABLED"]!=="true") return {ok:false as const,message:"Payments are not enabled yet."};
    const user=await userFromToken(data.accessToken);
    if(data.purpose==="ad_deposit" && !data.businessId) throw new Error("Select a business before funding advertising.");
    if(data.purpose==="ai_topup" && (!data.creditAmount || data.businessId)) throw new Error("Choose a valid AI credit top-up.");
    if(data.purpose==="subscription" && !data.planId) throw new Error("Choose a subscription plan.");
    const admin=getAdminClient();
    if(data.businessId){
      const {data:business}=await admin.from("businesses").select("id").eq("id",data.businessId).eq("owner_id",user.id).maybeSingle();
      if(!business) throw new Error("This business is not available to your account.");
    }
    const {data:config,error:configError}=await admin.from("platform_config").select("currency,min_deposit_minor").eq("id",true).single();
    if(configError || !config) throw new Error("Payment configuration is unavailable.");
    if(data.purpose==="ad_deposit" && data.amountMinor<Number(config.min_deposit_minor)) throw new Error("The deposit is below the configured minimum.");
    if(data.purpose==="subscription"){
      const {data:plan}=await admin.from("subscription_plans").select("id,price_minor,currency,active").eq("id",data.planId).eq("active",true).maybeSingle();
      if(!plan || Number(plan.price_minor)!==data.amountMinor || plan.currency!==data.currency) throw new Error("The selected subscription price has changed. Refresh and try again.");
    }
    if(data.purpose==="ad_deposit" && data.currency!==config.currency) throw new Error("Advertising deposits must use the platform's configured settlement currency.");
    if(data.paymentMethod==="stablecoin" && !["USDC","USDT","RLUSD"].includes(data.currency)) throw new Error("Stablecoin payments must use a supported Flutterwave stablecoin currency.");
    if(data.paymentMethod==="card" && ["USDC","USDT","RLUSD"].includes(data.currency)) throw new Error("Choose a fiat currency for card payments.");
    const reference=`KZ-${crypto.randomUUID().replace(/-/g,"")}`;
    const {data:intent,error:insertError}=await admin.from("payment_intents").insert({
      business_id:data.businessId??null,user_id:user.id,purpose:data.purpose,payment_method:data.paymentMethod,
      amount_minor:data.amountMinor,currency:data.currency,credit_amount:data.creditAmount??null,
      subscription_plan_id:data.planId??null,reference,status:"pending",
    }).select("id").single();
    if(insertError || !intent) throw new Error("The payment could not be initialized.");
    try{
      const {data:profile}=await admin.auth.admin.getUserById(user.id);
      const fullName=String(profile.user?.user_metadata?.["full_name"]??"Kaliza customer");
      const origin=process.env["KALIZA_APP_URL"]||"";
      if(!origin) throw new Error("KALIZA_APP_URL is required for payment redirects.");
      const result=await createFlutterwaveOrder({
        amount:data.amountMinor/100,currency:data.currency,reference,email:user.email??"",fullName,
        redirectUrl:`${origin.replace(/\/$/,"")}/app/wallet?payment=${intent.id}`,paymentMethod:data.paymentMethod,
      });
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

export const verifyMyPayment = createServerFn({method:"POST"})
  .inputValidator(v=>verifySchema.parse(v))
  .handler(async ({data})=>{
    const user=await userFromToken(data.accessToken);
    const admin=getAdminClient();
    const {data:intent,error}=await admin.from("payment_intents").select("*").eq("id",data.paymentIntentId).eq("user_id",user.id).maybeSingle();
    if(error || !intent) throw new Error("Payment intent not found.");
    if(intent.status==="succeeded") return {ok:true as const,status:"succeeded"};
    if(!intent.provider_order_id) return {ok:false as const,status:intent.status};
    const order=await verifyFlutterwaveOrder(intent.provider_order_id);
    if(order.reference!==intent.reference || order.currency!==intent.currency || Number(order.amount)!==Number(intent.amount_minor)/100){
      throw new Error("Flutterwave verification did not match the expected amount, currency and reference.");
    }
    if(order.status!=="completed" && order.status!=="succeeded") return {ok:false as const,status:order.status??"pending"};
    const {error:completeError}=await admin.rpc("kaliza_complete_payment",{
      p_payment_intent_id:intent.id,p_provider_reference:String(order.id??intent.provider_order_id),p_provider_payload:order,
    });
    if(completeError) throw new Error("Payment was verified but the account allocation needs reconciliation. Contact support.");
    return {ok:true as const,status:"succeeded"};
  });

export async function handleFlutterwaveWebhook(request: Request) {
  const secret=requiredEnv("FLUTTERWAVE_WEBHOOK_SECRET");
  if(!constantTimeEqual(request.headers.get("verif-hash"),secret)) return new Response("Unauthorized",{status:401});
  const payload=await request.json() as {event?:string;data?:{id?:string|number;reference?:string;tx_ref?:string}};
  const reference=payload.data?.reference??payload.data?.tx_ref;
  const orderId=payload.data?.id;
  if(!reference || !orderId) return new Response("Ignored",{status:200});
  const admin=getAdminClient();
  const {data:intent}=await admin.from("payment_intents").select("id,provider_order_id,reference,amount_minor,currency").eq("reference",reference).maybeSingle();
  if(!intent) return new Response("Unknown reference",{status:200});
  const order=await verifyFlutterwaveOrder(String(orderId));
  if(order.reference!==intent.reference || order.currency!==intent.currency || Number(order.amount)!==Number(intent.amount_minor)/100 || !["completed","succeeded"].includes(String(order.status))) {
    return new Response("Payment not verified",{status:200});
  }
  const {error}=await admin.rpc("kaliza_complete_payment",{
    p_payment_intent_id:intent.id,p_provider_reference:String(order.id??orderId),p_provider_payload:order,
  });
  if(error) return new Response("Reconciliation required",{status:500});
  return new Response("OK",{status:200});
}
