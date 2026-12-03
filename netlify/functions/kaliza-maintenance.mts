import { getAdminClient } from "../../src/lib/supabase-admin.server";
import { notifyKalizaUser } from "../../src/lib/notifications.server";
import { requiredEnv, constantTimeEqual } from "../../src/lib/provider-http.server";
import {
  syncAllMetaCampaignInsights,
  applyCampaignOptimizationPolicies,
  enforceLowAdvertisingBalances,
} from "../../src/lib/campaigns.functions";
import { processPendingVideoJobs } from "../../src/lib/creatives.server";
import { processPendingBusinessArtifacts } from "../../src/lib/artifacts.server";
import { createFlutterwaveRecurringCharge } from "../../src/lib/flutterwave.server";

export const config = { background: true };

export default async function maintenance(request: Request) {
  const supplied = request.headers.get("x-kaliza-worker-secret");
  if (!constantTimeEqual(supplied, requiredEnv("KALIZA_WORKER_SECRET")))
    return new Response("Unauthorized", { status: 401 });
  const admin = getAdminClient();
  const checkedAt = new Date().toISOString();
  const results: Record<string, unknown> = {};

  // V4 card-on-file subscriptions renew from the server-side payment-method vault.
  try {
    const { data: dueSubscriptions, error: dueError } = await admin
      .from("subscriptions")
      .select("id,user_id,current_period_end,amount_minor,currency,currency_precision,status")
      .eq("status", "active")
      .lte("current_period_end", checkedAt)
      .order("current_period_end", { ascending: true })
      .limit(25);
    if (dueError) throw dueError;
    let renewed = 0;
    let needsPayment = 0;
    let uncertain = 0;
    for (const subscription of dueSubscriptions ?? []) {
      const { data: method, error: methodError } = await admin
        .from("subscription_payment_methods")
        .select("provider_customer_id,provider_payment_method_id")
        .eq("subscription_id", subscription.id)
        .maybeSingle();
      if (methodError) throw methodError;
      if (!method) {
        await admin.rpc("kaliza_set_subscription_status", {
          p_subscription_id: subscription.id,
          p_status: "past_due",
        });
        await notifyKalizaUser({
          admin,
          userId: subscription.user_id,
          category: "subscription",
          title: "Subscription renewal required",
          body: "Your subscription period has ended. Add or confirm a payment method and renew to continue receiving included AI credits.",
          idempotencyKey: `subscription:${subscription.id}:renewal-required:${String(subscription.current_period_end)}`,
        });
        needsPayment += 1;
        continue;
      }
      const period = new Date(String(subscription.current_period_end));
      const periodKey = Number.isFinite(period.getTime()) ? period.toISOString().slice(0, 10).replace(/-/g, "") : "unknown";
      const reference = `KZ-R-${String(subscription.id).replace(/-/g, "").slice(0, 12)}-${periodKey}`;
      const idempotencyKey = `subscription-renewal:${subscription.id}:${String(subscription.current_period_end)}`;
      try {
        const precision = Math.max(0, Math.min(4, Number(subscription.currency_precision ?? 2)));
        const amount = Number(subscription.amount_minor) / Math.pow(10, precision);
        const charge = await createFlutterwaveRecurringCharge({
          amount,
          currency: String(subscription.currency),
          reference,
          customerId: method.provider_customer_id,
          paymentMethodId: method.provider_payment_method_id,
          idempotencyKey,
        });
        const chargeStatus = String(charge.status ?? "").toLowerCase();
        if (chargeStatus === "succeeded" || chargeStatus === "completed") {
          const { error: renewalError } = await admin.rpc("kaliza_apply_subscription_renewal", {
            p_subscription_id: subscription.id,
            p_provider_transaction_id: String(charge.id),
          });
          if (renewalError) throw renewalError;
          renewed += 1;
        } else if (chargeStatus === "failed") {
          await admin.rpc("kaliza_set_subscription_status", {
            p_subscription_id: subscription.id,
            p_status: "past_due",
          });
          await notifyKalizaUser({
            admin,
            userId: subscription.user_id,
            category: "subscription",
            title: "Subscription payment failed",
            body: "Your subscription renewal could not be collected. Update your payment method or renew manually to restore included AI credits.",
            idempotencyKey: `subscription:${subscription.id}:renewal-failed:${reference}`,
          });
          needsPayment += 1;
        } else {
          uncertain += 1;
        }
      } catch (error) {
        // A timeout may hide a successful provider charge. Keep the subscription active and
        // retry only with the same reference/idempotency key on the next scheduled run.
        uncertain += 1;
        console.error("Flutterwave v4 subscription renewal needs reconciliation", subscription.id, error);
      }
    }
    results["subscriptionRenewals"] = { due: dueSubscriptions?.length ?? 0, renewed, needsPayment, uncertain };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Subscription renewal processing failed.";
    results["subscriptionRenewals"] = { status: "degraded", error: message };
    console.error("Kaliza subscription renewal processing failed", error);
  }

  try {
    if (process.env["KALIZA_META_EXECUTION_ENABLED"] !== "true") {
      results["meta"] = { status: "disabled" };
      await admin.from("integration_health").upsert({
        provider: "superclerk",
        status: "disabled",
        last_checked_at: checkedAt,
        last_error_code: null,
        metadata: { reason: "Meta execution is disabled by environment policy." },
      });
    } else {
      const meta = await syncAllMetaCampaignInsights(admin);
      const optimization = await applyCampaignOptimizationPolicies(admin);
      results["meta"] = { sync: meta, optimization };
      await admin.from("integration_health").upsert({
        provider: "superclerk",
        status: "healthy",
        last_checked_at: checkedAt,
        last_success_at: checkedAt,
        last_error_code: null,
        metadata: { sync: meta, optimization },
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scheduled Meta sync failed.";
    results["meta"] = { status: "degraded", error: message };
    await admin.from("integration_health").upsert({
      provider: "superclerk",
      status: "degraded",
      last_checked_at: checkedAt,
      last_error_code: "meta_sync_failed",
      metadata: { message: message.slice(0, 500) },
    });
    console.error("Kaliza scheduled Meta sync failed", error);
  }

  try {
    if (!process.env["OPENROUTER_API_KEY"]) {
      results["openrouter"] = { status: "not_configured" };
      await admin.from("integration_health").upsert({
        provider: "openrouter",
        status: "not_configured",
        last_checked_at: checkedAt,
        last_error_code: "openrouter_key_missing",
        metadata: {},
      });
    } else {
      const videos = await processPendingVideoJobs(admin);
      const artifacts = await processPendingBusinessArtifacts(admin);
      results["openrouter"] = { videos, artifacts };
      await admin.from("integration_health").upsert({
        provider: "openrouter",
        status:
          videos.needsAttention > 0 || artifacts.needsAttention > 0 || artifacts.failed > 0
            ? "degraded"
            : "healthy",
        last_checked_at: checkedAt,
        last_success_at: checkedAt,
        last_error_code: null,
        metadata: { videos, artifacts },
      });
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Scheduled OpenRouter job processing failed.";
    results["openrouter"] = { status: "degraded", error: message };
    await admin.from("integration_health").upsert({
      provider: "openrouter",
      status: "degraded",
      last_checked_at: checkedAt,
      last_error_code: "openrouter_job_failed",
      metadata: { message: message.slice(0, 500) },
    });
    console.error("Kaliza scheduled OpenRouter processing failed", error);
  }

  try {
    results["lowAdvertisingBalance"] = await enforceLowAdvertisingBalances(admin);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Low advertising balance enforcement failed.";
    results["lowAdvertisingBalance"] = { status: "degraded", error: message };
    console.error("Kaliza low-balance enforcement failed", error);
  }

  const { data: memoryPolicy } = await admin
    .from("platform_config")
    .select("business_memory_retention_days")
    .eq("id", true)
    .single();
  const retentionDays = Number(memoryPolicy?.business_memory_retention_days ?? 0);
  if (retentionDays > 0) {
    const staleCutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
    await admin
      .from("business_knowledge")
      .update({ fact_status: "stale", updated_at: checkedAt })
      .lt("updated_at", staleCutoff)
      .in("fact_status", ["confirmed", "assumption", "needs_confirmation"]);
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  await admin.from("phone_verification_challenges").delete().lt("created_at", thirtyDaysAgo);
  const rateLimitEventsCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: rateLimitEventsPruned } = await admin.from("business_rate_limit_events").delete({ count: "exact" }).lt("created_at", rateLimitEventsCutoff);
  results["rateLimitEventsPruned"] = rateLimitEventsPruned ?? 0;
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: staleImageJobs } = await admin
    .from("image_generation_jobs")
    .select("id,business_id,user_id")
    .eq("status", "submitting")
    .lt("updated_at", staleBefore)
    .limit(50);
  for (const job of staleImageJobs ?? []) {
    const { error: updateError } = await admin
      .from("image_generation_jobs")
      .update({
        status: "needs_attention",
        error_message:
          "Image submission stopped before its provider result was recorded. Provider outcome and reserved credits require reconciliation.",
        updated_at: checkedAt,
        completed_at: checkedAt,
      })
      .eq("id", job.id)
      .eq("status", "submitting");
    if (!updateError)
      await notifyKalizaUser({
        admin,
        userId: job.user_id,
        businessId: job.business_id,
        category: "creative",
        title: "Image generation needs reconciliation",
        body: "The image provider result could not be confirmed. Reserved credits remain held while the job is reviewed.",
        idempotencyKey: "image:" + job.id + ":stale-submission",
      });
  }
  const { data: staleArtifacts } = await admin
    .from("business_artifacts")
    .select("id,business_id,uploaded_by")
    .eq("processing_status", "processing")
    .lt("updated_at", staleBefore)
    .limit(50);
  for (const artifact of staleArtifacts ?? []) {
    const { error: updateError } = await admin
      .from("business_artifacts")
      .update({
        processing_status: "needs_attention",
        last_error:
          "Document processing stopped before its result was fully recorded. Provider usage and reserved credits require reconciliation.",
        updated_at: checkedAt,
      })
      .eq("id", artifact.id)
      .eq("processing_status", "processing");
    if (!updateError)
      await notifyKalizaUser({
        admin,
        userId: artifact.uploaded_by,
        businessId: artifact.business_id,
        category: "business",
        title: "Business document needs reconciliation",
        body: "Document processing stopped before its result was fully recorded. Any uncertain AI credit reservation remains held for administrator review.",
        idempotencyKey: "artifact:" + artifact.id + ":stale-processing",
      });
  }
  results["staleArtifactsRequiringReview"] = staleArtifacts?.length ?? 0;
  const { data: staleVideoJobs } = await admin
    .from("video_generation_jobs")
    .select("id,business_id,user_id")
    .eq("status", "submitting")
    .lt("updated_at", staleBefore)
    .limit(50);
  for (const job of staleVideoJobs ?? []) {
    const { error: updateError } = await admin
      .from("video_generation_jobs")
      .update({
        status: "needs_attention",
        error_message:
          "Video submission stopped before its provider job reference was recorded. Provider outcome and reserved credits require reconciliation.",
        updated_at: checkedAt,
        completed_at: checkedAt,
      })
      .eq("id", job.id)
      .eq("status", "submitting");
    if (!updateError)
      await notifyKalizaUser({
        admin,
        userId: job.user_id,
        businessId: job.business_id,
        category: "creative",
        title: "Video generation needs reconciliation",
        body: "The video provider result could not be confirmed. Reserved credits remain held while the job is reviewed.",
        idempotencyKey: "video:" + job.id + ":stale-submission",
      });
  }
  results["mediaReconciliationRequired"] = {
    images: staleImageJobs?.length ?? 0,
    videos: staleVideoJobs?.length ?? 0,
  };
  const staleTaskBefore = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const { data: staleTasks } = await admin
    .from("agent_tasks")
    .select("id,request_id")
    .in("status", ["queued", "processing"])
    .lt("updated_at", staleTaskBefore)
    .limit(50);
  for (const task of staleTasks ?? []) {
    await admin
      .from("agent_tasks")
      .update({
        status: "needs_attention",
        error_code: "stale_task",
        updated_at: checkedAt,
      })
      .eq("id", task.id)
      .in("status", ["queued", "processing"]);
  }
  const staleRequestIds = (staleTasks ?? []).map((task) => task.request_id).filter(Boolean);
  if (staleRequestIds.length) {
    await admin.from("business_rate_limit_events").update({ completed_at: checkedAt })
      .in("request_id", staleRequestIds).eq("bucket_key", "agent").is("completed_at", null);
  }

  await admin.from("integration_health").upsert({
    provider: "supabase",
    status: "healthy",
    last_checked_at: checkedAt,
    last_success_at: checkedAt,
    last_error_code: null,
    metadata: {},
  });

  return new Response(JSON.stringify({ ok: true, checkedAt, results }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
