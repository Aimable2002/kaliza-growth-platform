import { constantTimeEqual, requiredEnv } from "../../src/lib/provider-http.server";
import { processBusinessAgentRequest, type AgentRequest } from "../../src/lib/agent.functions";

export const config = { background: true };

/**
 * Protected Netlify background worker for queued business-agent tasks.
 * The public server function validates the user's Supabase token and business ownership again.
 */
export default async function processAgentTask(request: Request) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const suppliedSecret = request.headers.get("x-kaliza-worker-secret");
  if (!constantTimeEqual(suppliedSecret, requiredEnv("KALIZA_WORKER_SECRET"))) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: AgentRequest;
  try {
    payload = (await request.json()) as AgentRequest;
  } catch {
    return new Response("Invalid task payload", { status: 400 });
  }

  try {
    const result = await processBusinessAgentRequest({ data: payload });
    if (!result.ok) {
      console.error("Kaliza agent task did not complete", {
        requestId: payload.requestId,
        businessId: payload.businessId,
        code: result.code,
      });
    }
    return new Response(null, { status: 202 });
  } catch (error) {
    console.error("Kaliza agent background worker failed", {
      requestId: payload.requestId,
      error: error instanceof Error ? error.message : "Unknown worker failure",
    });
    return new Response(null, { status: 202 });
  }
}
