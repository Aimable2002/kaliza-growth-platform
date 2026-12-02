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
      return { ok: false as const, code: "disabled" as const, message: "The Kaliza agent is currently paused by the platform." };
    }
    if (process.env["KALIZA_AGENT_BILLING_ENFORCED"] !== "true") {
      return { ok: false as const, code: "billing_unavailable" as const, message: "AI credit enforcement is not enabled. Your business information remains saved." };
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
    const [{ data: business, error: businessError }, { data: config, error: configError }] = await Promise.all([
      admin.from("businesses")
        .select("id, owner_id, name, business_type, description, location, website, products, pricing, target_customers, goals, challenges, brand_preferences")
        .eq("id", data.businessId).eq("owner_id", auth.user.id).maybeSingle(),
      admin.from("platform_config")
        .select("agent_enabled, ai_credit_value_usd, ai_retail_markup, ai_input_cost_per_million_usd, ai_output_cost_per_million_usd, ai_max_reservation_credits, ai_task_max_tokens")
        .eq("id", true).single(),
    ]);
    if (businessError || !business) return { ok: false as const, code: "forbidden" as const, message: "This business is not available to your account." };
    if (configError || !config) return { ok: false as const, code: "configuration" as const, message: "AI usage policy is unavailable." };
    if (!config.agent_enabled) return { ok: false as const, code: "disabled" as const, message: "The agent is currently disabled by an administrator." };

    const inputRate = Number(config.ai_input_cost_per_million_usd);
    const outputRate = Number(config.ai_output_cost_per_million_usd);
    const creditValue = Number(config.ai_credit_value_usd);
    const markup = Number(config.ai_retail_markup);
    const maxTokens = Number(config.ai_task_max_tokens);
    const maxReservation = Number(config.ai_max_reservation_credits);
    if (![inputRate, outputRate, creditValue, markup, maxTokens, maxReservation].every(Number.isFinite) ||
      inputRate < 0 || outputRate < 0 || creditValue <= 0 || markup < 1 || maxTokens < 128 || maxReservation < 1) {
      return { ok: false as const, code: "pricing_unconfigured" as const, message: "AI usage pricing is not configured. An administrator must configure provider rates, markup and credit value before inference can run." };
    }

    let conversationId = data.conversationId ?? null;
    if (conversationId) {
      const { data: existing } = await admin.from("business_conversations").select("id")
        .eq("id", conversationId).eq("business_id", business.id).eq("user_id", auth.user.id).maybeSingle();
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

    const [{ data: prior }, { data: knowledge }] = await Promise.all([
      admin.from("business_messages").select("role, content").eq("conversation_id", conversationId)
        .eq("business_id", business.id).order("created_at", { ascending: true }).limit(12),
      admin.from("business_knowledge").select("category, knowledge_key, value, fact_status, confidence")
        .eq("business_id", business.id).in("fact_status", ["confirmed", "assumption", "needs_confirmation"])
        .order("updated_at", { ascending: false }).limit(60),
    ]);

    const profileContext = [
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
    const memoryContext = (knowledge ?? []).map(item =>
      `[${item.fact_status}; confidence ${item.confidence}] ${item.category}/${item.knowledge_key}: ${JSON.stringify(item.value)}`
    ).join("\n");
    const system = `You are Kaliza, the business-growth manager for the selected business. You are not a generic chatbot. Give practical, specific, honest guidance. Ask only one concise follow-up question when a missing fact materially changes the recommendation. Never claim that you launched, paused, changed, paid for, or measured a campaign unless a connected provider confirms it. Kaliza supports Facebook and Instagram advertising only. Do not promise sales or guaranteed results. Distinguish confirmed facts from assumptions and flag uncertain or stale knowledge. Never invent metrics, balances, provider connections, or campaign results. If the user asks for a campaign, develop a clear proposal; execution requires the connected Meta workflow, budget reservation and configured account. Keep responses readable and action-oriented.

BUSINESS PROFILE
${profileContext}

BUSINESS-SCOPED KNOWLEDGE
${memoryContext || "No additional verified business knowledge has been recorded yet."}`;

    const history = (prior ?? []).map(item => ({ role: item.role, content: item.content }));
    const messages = [{ role: "system", content: system }, ...history, { role: "user", content: latestUserMessage.content }].slice(-14);
    const estimatedInputTokens = Math.max(1, Math.ceil(messages.reduce((sum, item) => sum + item.content.length, 0) / 4));
    const estimatedProviderCost = (estimatedInputTokens * inputRate + maxTokens * outputRate) / 1_000_000;
    const estimatedRetail = estimatedProviderCost * markup;
    const reservationCredits = Math.max(1, Math.ceil(estimatedRetail / creditValue));
    if (!Number.isFinite(reservationCredits) || reservationCredits > maxReservation) {
      return { ok: false as const, code: "reservation_limit" as const, message: "This request exceeds the current AI task credit limit. Reduce the request size or ask an administrator to adjust the AI usage policy." };
    }

    const { error: userSaveError } = await admin.from("business_messages").insert({
      conversation_id: conversationId, business_id: business.id, user_id: auth.user.id, role: "user", content: latestUserMessage.content,
    });
    if (userSaveError) return { ok: false as const, code: "storage" as const, conversationId, message: "Your message could not be saved. Please try again." };

    const taskId = crypto.randomUUID();
    const { data: reservationId, error: reserveError } = await admin.rpc("kaliza_reserve_ai_credits", {
      p_user_id: auth.user.id, p_business_id: business.id, p_task_id: taskId, p_amount: reservationCredits,
    });
    if (reserveError || !reservationId) {
      const insufficient = reserveError?.message?.toLowerCase().includes("insufficient");
      return { ok: false as const, code: insufficient ? "insufficient_credits" as const : "credit_reservation" as const,
        conversationId, message: insufficient ? "You've used your available AI credits. Add credits or wait for your daily allowance to reset." : "AI credits could not be reserved safely. Please try again." };
    }

    const releaseReservation = async (reason: string) => {
      const { error } = await admin.rpc("kaliza_release_ai_credits", { p_reservation_id: reservationId, p_reason: reason });
      if (error) console.error("AI credit release failed", reservationId, error.message);
    };

    let response: Response;
    try {
      response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openRouterKey}`, "Content-Type": "application/json",
          ...(process.env["KALIZA_APP_URL"] ? { "HTTP-Referer": process.env["KALIZA_APP_URL"] } : {}),
          "X-Title": "Kaliza",
        },
        body: JSON.stringify({
          model: "openrouter/auto", messages, temperature: 0.4, max_tokens: maxTokens,
          usage: { include: true },
        }),
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      await releaseReservation("OpenRouter request failed before a response was received.");
      return { ok: false as const, code: "provider" as const, conversationId, message: "The AI service could not be reached. Your message is saved; no credits were consumed." };
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("OpenRouter request failed", response.status, detail.slice(0, 500));
      await releaseReservation("OpenRouter returned an unsuccessful response.");
      return { ok: false as const, code: "provider" as const, conversationId, message: "The AI service is temporarily unavailable. No credits were consumed." };
    }

    const payload = await response.json() as {
      id?: string; model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number };
    };
    const reply = payload.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      await releaseReservation("OpenRouter returned an empty response.");
      return { ok: false as const, code: "empty" as const, conversationId, message: "The agent returned an empty response. No credits were consumed." };
    }

    const inputTokens = payload.usage?.prompt_tokens ?? estimatedInputTokens;
    const outputTokens = payload.usage?.completion_tokens ?? 0;
    const providerCost = typeof payload.usage?.cost === "number" && payload.usage.cost >= 0
      ? payload.usage.cost
      : (inputTokens * inputRate + outputTokens * outputRate) / 1_000_000;
    const retailValue = providerCost * markup;
    const actualCredits = providerCost === 0 ? 0 : Math.max(1, Math.ceil(retailValue / creditValue));
    if (actualCredits > reservationCredits) {
      await releaseReservation("Actual provider usage exceeded the pre-authorized credit reservation.");
      console.error("AI usage exceeded reservation", { reservationCredits, actualCredits, providerCost, model: payload.model });
      return { ok: false as const, code: "usage_limit" as const, conversationId, message: "This response exceeded the safe usage limit. No credits were consumed; please retry with a shorter request." };
    }

    const { data: assistantMessage, error: assistantSaveError } = await admin.from("business_messages").insert({
      conversation_id: conversationId, business_id: business.id, user_id: auth.user.id, role: "assistant",
      content: reply, provider_model: payload.model ?? "openrouter/auto", provider_request_id: payload.id ?? null,
      input_tokens: inputTokens, output_tokens: outputTokens, provider_cost_usd: providerCost,
    }).select("id").single();
    if (assistantSaveError || !assistantMessage) {
      await releaseReservation("Assistant response could not be persisted.");
      console.error("Could not persist agent response", assistantSaveError?.message);
      return { ok: false as const, code: "storage" as const, conversationId, message: "The response could not be saved. No credits were consumed." };
    }

    const { error: settlementError } = await admin.rpc("kaliza_settle_ai_credits", {
      p_reservation_id: reservationId, p_actual_credits: actualCredits,
      p_provider_model: payload.model ?? "openrouter/auto", p_provider_request_id: payload.id ?? null,
      p_input_tokens: inputTokens, p_output_tokens: outputTokens,
      p_provider_cost_usd: providerCost, p_retail_value_usd: retailValue, p_task_type: "business_agent",
    });
    if (settlementError) {
      await admin.from("business_messages").delete().eq("id", assistantMessage.id);
      await releaseReservation("AI credit settlement failed; response withheld.");
      console.error("AI credit settlement failed", settlementError.message);
      return { ok: false as const, code: "settlement" as const, conversationId, message: "The response could not be settled safely. No response was delivered; please try again." };
    }

    await admin.from("business_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return { ok: true as const, conversationId, reply, creditsUsed: actualCredits };
  });
