import { providerJson, requiredEnv } from "./provider-http.server";

/** Sends transactional SMS only; delivery is asynchronous and is not reported as delivered on 202. */
export async function sendBirdSms(input: { to: string; body: string; idempotencyKey: string }) {
  const workspace = requiredEnv("BIRD_WORKSPACE_ID");
  const channel = requiredEnv("BIRD_SMS_CHANNEL_ID");
  const originator = requiredEnv("BIRD_SMS_ORIGINATOR");
  const key = requiredEnv("BIRD_API_KEY");
  return providerJson<Record<string, unknown>>(
    `https://api.bird.com/workspaces/${encodeURIComponent(workspace)}/channels/${encodeURIComponent(channel)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `AccessKey ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        receiver: { contacts: [{ identifierValue: input.to }] },
        body: { type: "text", text: { text: input.body } },
        originator,
      }),
    },
  );
}
