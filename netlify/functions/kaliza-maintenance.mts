import { getAdminClient } from "../../src/lib/supabase-admin.server";
import { syncAllMetaCampaignInsights } from "../../src/lib/campaigns.functions";
import { processPendingVideoJobs } from "../../src/lib/creatives.server";

export const config = { schedule: "*/5 * * * *" };

export default async function maintenance(_request: Request) {
  const admin = getAdminClient();
  const checkedAt = new Date().toISOString();
  const results: Record<string, unknown> = {};

  try {
    if (process.env["KALIZA_META_EXECUTION_ENABLED"] !== "true") {
      results["meta"] = { status: "disabled" };
      await admin.from("provider_health").upsert({
        provider: "superclerk", status: "disabled", last_checked_at: checkedAt,
        last_error: null, details: { reason: "Meta execution is disabled by environment policy." }, updated_at: checkedAt,
      });
    } else {
      const meta = await syncAllMetaCampaignInsights(admin);
      results["meta"] = meta;
      await admin.from("provider_health").upsert({
        provider: "superclerk", status: "healthy", last_checked_at: checkedAt, last_success_at: checkedAt,
        last_error: null, details: meta, updated_at: checkedAt,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scheduled Meta sync failed.";
    results["meta"] = { status: "degraded", error: message };
    await admin.from("provider_health").upsert({
      provider: "superclerk", status: "degraded", last_checked_at: checkedAt,
      last_error: message.slice(0, 500), updated_at: checkedAt,
    });
    console.error("Kaliza scheduled Meta sync failed", error);
  }

  try {
    if (!process.env["OPENROUTER_API_KEY"]) {
      results["openrouter"] = { status: "not_configured" };
      await admin.from("provider_health").upsert({
        provider: "openrouter", status: "not_configured", last_checked_at: checkedAt,
        last_error: "OPENROUTER_API_KEY is not configured.", updated_at: checkedAt,
      });
    } else {
      const videos = await processPendingVideoJobs(admin);
      results["openrouter"] = videos;
      await admin.from("provider_health").upsert({
        provider: "openrouter", status: videos.needsAttention > 0 ? "degraded" : "healthy",
        last_checked_at: checkedAt, last_success_at: checkedAt, last_error: null,
        details: videos, updated_at: checkedAt,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scheduled OpenRouter job processing failed.";
    results["openrouter"] = { status: "degraded", error: message };
    await admin.from("provider_health").upsert({
      provider: "openrouter", status: "degraded", last_checked_at: checkedAt,
      last_error: message.slice(0, 500), updated_at: checkedAt,
    });
    console.error("Kaliza scheduled OpenRouter processing failed", error);
  }

  await admin.from("provider_health").upsert({
    provider: "supabase", status: "healthy", last_checked_at: checkedAt, last_success_at: checkedAt,
    last_error: null, updated_at: checkedAt,
  });

  return new Response(JSON.stringify({ ok: true, checkedAt, results }), {
    status: 200, headers: { "Content-Type": "application/json" },
  });
}
