import { createHash } from "node:crypto";
import { providerJson, requiredEnv } from "./provider-http.server";

function birdBaseUrl() {
  const key = requiredEnv("BIRD_API_KEY");
  const match = /^bk_([a-z0-9]+)_/.exec(key);
  if (!match?.[1]) throw new Error("BIRD_API_KEY must be a regional Bird workspace key.");
  return `https://${match[1]}.platform.bird.com`;
}

async function birdRequest<T extends object>(path: string, body: unknown, idempotencyKey: string) {
  return providerJson<T>(
    `${birdBaseUrl()}${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requiredEnv("BIRD_API_KEY")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
    },
    { outcomeUnknownOnNetwork: true, outcomeUnknownOnHttpError: true },
  );
}

/** Bird Verify owns OTP generation, expiry, delivery routing and attempt limits. */
export async function createBirdVerification(to: string, idempotencyKey: string) {
  return birdRequest<{ id: string; status: string; expires_at?: string }>(
    "/v1/verify/verifications",
    { to: { phone_number: to }, options: { channels: ["sms"] }, metadata: { source: "kaliza-phone-verification" } },
    idempotencyKey,
  );
}

/** Bird Verify checks by recipient; no workspace ID or verification ID is required. */
export async function checkBirdVerification(to: string, code: string, challengeId: string) {
  return birdRequest<{ success: boolean; reason?: string; attempts_remaining?: number }>(
    "/v1/verify/verifications/check",
    { to: { phone_number: to }, code },
    `bird-verify-check-${createHash("sha256").update(`${challengeId}:${code}`).digest("hex")}`,
  );
}

/** Sends one transactional SMS. An approved sender is required for free-form messages. */
export async function sendBirdSms(input: { to: string; body: string; idempotencyKey: string }) {
  const originator = process.env["BIRD_SMS_ORIGINATOR"]?.trim();
  if (!originator)
    throw new Error("Bird accepted API-key-only OTP verification. Configure an approved Bird SMS sender before enabling custom SMS notifications.");
  return birdRequest<Record<string, unknown>>(
    "/v1/sms/messages",
    { to: input.to, from: originator, text: input.body, category: "transactional" },
    input.idempotencyKey,
  );
}
