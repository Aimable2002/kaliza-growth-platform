import { randomUUID } from "node:crypto";

export type ProviderJson = Record<string, unknown>;

export async function providerJson<T extends ProviderJson = ProviderJson>(
  url: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(30000) });
  const text = await response.text();
  let payload: unknown = {};
  try { payload = text ? JSON.parse(text) : {}; } catch { payload = { message: text.slice(0, 500) }; }
  if (!response.ok) {
    const message = typeof payload === "object" && payload && "message" in payload
      ? String((payload as { message?: unknown }).message)
      : `Provider request failed (${response.status})`;
    throw new Error(message.slice(0, 500));
  }
  return payload as T;
}

export function requestId() { return randomUUID(); }

export function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing server environment variable: ${name}`);
  return value;
}

export function constantTimeEqual(a: string | null, b: string) {
  if (!a || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
