import { providerJson, requiredEnv } from "./provider-http.server";

/** Sends one transactional SMS. Bird's 202 response means accepted, not delivered. */
export async function sendBirdSms(input: { to: string; body: string; idempotencyKey: string }) {
  const base = new URL(requiredEnv("BIRD_BASE_URL"));
  if (base.protocol !== "https:" || !base.hostname.endsWith(".platform.bird.com")) {
    throw new Error("BIRD_BASE_URL must be a regional Bird HTTPS API host.");
  }
  const originator = requiredEnv("BIRD_SMS_ORIGINATOR");
  const key = requiredEnv("BIRD_API_KEY");
  const keyRegion = /^bk_([a-z0-9]+)_/.exec(key)?.[1];
  const hostRegion = base.hostname.split(".")[0];
  if (keyRegion && keyRegion !== hostRegion) {
    throw new Error("Bird API key region does not match BIRD_BASE_URL.");
  }
  return providerJson<Record<string, unknown>>(
    `${base.origin}/v1/sms/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        to: input.to,
        from: originator,
        text: input.body,
        category: "transactional",
      }),
    },
    { outcomeUnknownOnNetwork: true, outcomeUnknownOnHttpError: true },
  );
}
