import { requiredEnv } from "../../src/lib/provider-http.server";

/** Dispatch the long-running maintenance worker every 15 minutes (UTC). */
export const config = { schedule: "*/15 * * * *" };

export default async function scheduleMaintenance(request: Request) {
  let nextRun: string | undefined;
  try {
    const payload = await request.json() as { next_run?: unknown };
    if (typeof payload.next_run === "string") nextRun = payload.next_run;
  } catch {
    // Netlify scheduled events should include next_run; keep dispatch safe if omitted.
  }

  const origin = requiredEnv("KALIZA_APP_URL").replace(/\/$/, "");
  const response = await fetch(origin + "/.netlify/functions/kaliza-maintenance", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-kaliza-worker-secret": requiredEnv("KALIZA_WORKER_SECRET"),
    },
    body: JSON.stringify({ scheduledAt: nextRun ?? new Date().toISOString() }),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status !== 202 && !response.ok) {
    throw new Error("Netlify did not accept the scheduled maintenance background task.");
  }
  return new Response(null, { status: 202 });
}
