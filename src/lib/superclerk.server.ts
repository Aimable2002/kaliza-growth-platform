import { providerJson, requiredEnv, requestId } from "./provider-http.server";

const API = "https://api.superclerk.com/v1";
type RunResult = { id?: string; status?: string; output?: unknown; error?: { kind?: string; message?: string }; [key: string]: unknown };

async function request<T extends Record<string, unknown>>(path: string, init: RequestInit): Promise<T> {
  return providerJson<T>(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${requiredEnv("SUPERCLERK_API_KEY")}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  });
}

/** Executes only explicitly allowlisted Meta Ads tools in Kaliza's single central connection. */
export async function runMetaTool(tool: string, input: Record<string, unknown>) {
  const allowed = new Set([
    "meta_ads_list_accounts",
    "meta_ads_list_campaigns",
    "meta_ads_get_insights",
    "meta_ads_get_campaign",
    "meta_ads_create_campaign",
    "meta_ads_set_campaign_status",
    "meta_ads_update_campaign",
    "meta_ads_list_ad_sets",
    "meta_ads_list_ads",
    "meta_ads_check_setup",
    "meta_ads_launch_campaign",
  ]);
  if (!allowed.has(tool)) throw new Error("This Meta operation is not enabled in Kaliza.");
  const connectionID = requiredEnv("SUPERCLERK_META_CONNECTION_ID");
  const response = await request<RunResult>("/tools/runs", {
    method: "POST",
    headers: { "Idempotency-Key": requestId() },
    body: JSON.stringify({ tool, connectionID, input }),
  });
  if (response.error) throw new Error(response.error.message || response.error.kind || "Superclerk operation failed");
  if (response.status === "failed") throw new Error("Superclerk could not complete the Meta operation");
  const location = (response as RunResult & { location?: string }).location;
  if (response.status === "pending" && location) {
    const pending = await request<RunResult>(location.replace(API, ""), { method: "GET" });
    if (pending.status === "failed") throw new Error(pending.error?.message || "Meta operation failed");
    return pending;
  }
  return response;
}

export function centralMetaAccountId() {
  return requiredEnv("SUPERCLERK_META_AD_ACCOUNT_ID");
}
