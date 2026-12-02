import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(12000),
});
const agentSchema = z.object({
  accessToken: z.string().min(20),
  businessId: z.string().uuid(),
  conversationId: z.string().uuid().nullable().optional(),
  messages: z.array(messageSchema).min(1).max(16),
});

export const runBusinessAgent = createServerFn({ method: "POST" })
  .inputValidator((value) => agentSchema.parse(value))
  .handler(async ({ data }) => {
    if (process.env["KALIZA_AGENT_ENABLED"] !== "true") {
      return { ok: false as const, code: "disabled" as const, message: "The Kaliza agent is not enabled yet. Your business information remains saved." };
    }
    // Never run paid inference until the server-side credit reservation and settlement
    // path is explicitly enabled. This prevents accidental unmetered provider spend.
    if (process.env["KALIZA_AGENT_BILLING_ENFORCED"] !== "true") {
      return { ok: false as const, code: "billing_unavailable" as const, message: "AI usage billing is not configured yet. The agent is safely paused until credit enforcement is enabled." };
    }

    const url = process.env["KALIZA_SUPABASE_URL"];
    const publishableKey = process.env["KALIZA_SUPABASE_PUBLISHABLE_KEY"];
    const openRouterKey = process.env["OPENROUTER_API_KEY"];
    if (!url || !publishableKey || !openRouterKey) {
      return { ok: false as const, code: "configuration" as const, message: "The agent service is missing server configuration." };
    }

    const authClient = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await authClient.auth.getUser(data.accessToken);
    if (authError || !auth.user) return { ok: false as const, code: "unauthorized" as const, message: "Your session has expired. Sign in again." };

    const admin = getAdminClient();
    const { data: business, error: businessError } = await admin
      .from("businesses")
      .select("id, owner_id, name, business_type, description, location, website, products, pricing, target_customers, goals, challenges, brand_preferences")
      .eq("id", data.businessId)
      .eq("owner_id", auth.user.id)
      .maybeSingle();
    if (businessError || !business) return { ok: false as const, code: "forbidden" as const, message: "This business is not available to your account." };

    let conversationId = data.conversationId ?? null;
    if (conversationId) {
      const { data: existing } = await admin.from("business_conversations")
        .select("id").eq("id", conversationId).eq("business_id", business.id).eq("user_id", auth.user.id).maybeSingle();
      if (!existing) return { ok: false as const, code: "forbidden" as const, message: "This conversation does not belong to the selected business." };
    } else {
      const firstQuestion = data.messages.find((message) => message.role === "user")?.content ?? "Business growth conversation";
      const { data: created, error } = await admin.from("business_conversations").insert({
        business_id: business.id, user_id: auth.user.id, title: firstQuestion.slice(0, 90),
      }).select("id").single();
      if (error || !created) return { ok: false as const, code: "storage" as const, message: "The conversation could not be saved. Please try again." };
      conversationId = created.id;
    }

    const latestUserMessage = [...data.messages].reverse().find((message) => message.role === "user");
    if (!latestUserMessage) return { ok: false as const, code: "invalid" as const, message: "Write a message before sending." };

    const context = [
      `Business: ${business.name}`,
      business.business_type && `Type: ${business.business_type}`,
      business.description && `Description: ${business.description}`,
      business.location && `Location: ${business.location}`,
      business.website && `Website: ${business.website}`,
      business.products && `Products/services: ${business.products}`,
      business.pricing && `Pricing: ${business.pricing}`,
      business.target_customers && `Target customers: ${business.target_customers}`,
      business.goals && `Goals: ${business.goals}`,
      business.challenges && `Challenges: ${business.challenges}`,
      business.brand_preferences && `Brand preferences: ${business.brand_preferences}`,
    ].filter(Boolean).join("\n");

    const system = `You are Kaliza, the business-growth manager for the business described below. You are not a generic chatbot. Give practical, specific, honest guidance. Ask only one concise follow-up question when a missing fact materially changes the recommendation. Never claim that you launched, paused, changed, paid for, or measured a campaign unless a connected provider confirms it. Kaliza currently supports Facebook and Instagram advertising only. Do not promise sales or guaranteed results. Distinguish confirmed business facts from assumptions. Do not invent metrics, balances, provider connections, or campaign results. If the user asks for a campaign, develop a clear proposal and explain that execution requires the connected Meta workflow and available funds. Keep responses readable and action-oriented.\n\nBUSINESS CONTEXT\n${context}`;

    const { data: prior } = await admin.from("business_messages")
      .select("role, content").eq("conversation_id", conversationId).eq("business_id", business.id)
      .order("created_at", { ascending: true }).limit(12);
    const history = (prior ?? []).map((item) => ({ role: item.role, content: item.content }));
    const incoming = [{ role: latestUserMessage.role, content: latestUserMessage.content }];
    const messages = [{ role: "system", content: system }, ...history, ...incoming].slice(-14);

    const { error: userSaveError } = await admin.from("business_messages").insert({
      conversation_id: conversationId, business_id: business.id, user_id: auth.user.id, role: "user", content: latestUserMessage.content,
    });
    if (userSaveError) return { ok: false as const, code: "storage" as const, conversationId, message: "Your message could not be saved. Please try again." };

    let response: Response;
    try {
      response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${openRouterKey}`, "Content-Type": "application/json", ...(process.env["KALIZA_APP_URL"] ? { "HTTP-Referer": process.env["KALIZA_APP_URL"] } : {}), "X-Title": "Kaliza" },
        body: JSON.stringify({ model: "openrouter/auto", messages, temperature: 0.4, max_tokens: 1200 }),
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      return { ok: false as const, code: "provider" as const, conversationId, message: "The AI service could not be reached. Your message is saved; please try again." };
    }
    if (!response.ok) {
      console.error("OpenRouter request failed", response.status, await response.text().catch(() => ""));
      return { ok: false as const, code: "provider" as const, conversationId, message: "The AI service is temporarily unavailable. Please try again shortly." };
    }
    const payload = await response.json() as {
      id?: string; model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number };
    };
    const reply = payload.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false as const, code: "empty" as const, conversationId, message: "The agent returned an empty response. Please try again." };

    const { error: assistantSaveError } = await admin.from("business_messages").insert({
      conversation_id: conversationId, business_id: business.id, user_id: auth.user.id, role: "assistant",
      content: reply, provider_model: payload.model ?? null, provider_request_id: payload.id ?? null,
      input_tokens: payload.usage?.prompt_tokens ?? null, output_tokens: payload.usage?.completion_tokens ?? null, provider_cost_usd: payload.usage?.cost ?? null,
    });
    if (assistantSaveError) {
      console.error("Could not persist agent response", assistantSaveError.message);
      return { ok: false as const, code: "storage" as const, conversationId, message: "The response arrived but could not be saved. Please retry." };
    }
    await admin.from("business_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return { ok: true as const, conversationId, reply };
  });
