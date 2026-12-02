import { providerJson, requiredEnv, requestId } from "./provider-http.server";

type FlutterwaveEnvelope<T> = { status?: string; message?: string; data?: T };
type FlutterwaveOrder = {
  id?: string;
  reference?: string;
  status?: string;
  amount?: number;
  currency?: string;
  next_action?: { type?: string; redirect_url?: { url?: string }; payment_instruction?: { note?: string } };
  redirect_url?: string;
};

function baseUrl() {
  const configured = process.env["FLUTTERWAVE_BASE_URL"]?.trim();
  return (configured || "https://developersandbox-api.flutterwave.com").replace(/\/$/, "");
}

export async function flutterwaveRequest<T extends object>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown; idempotencyKey?: string } = {},
): Promise<FlutterwaveEnvelope<T>> {
  const key = requiredEnv("FLUTTERWAVE_SECRET_KEY");
  const trace = requestId();
  return providerJson<FlutterwaveEnvelope<T>>(`${baseUrl()}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Trace-Id": trace,
      ...(options.idempotencyKey ? { "X-Idempotency-Key": options.idempotencyKey } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
}

export async function createFlutterwaveOrder(input: {
  amount: number;
  currency: string;
  reference: string;
  email: string;
  fullName: string;
  redirectUrl: string;
  paymentMethod: "card";
  customer: {fullName:string;phoneCountryCode:string;phoneNumber:string;city:string;country:string;line1:string;postalCode:string;state:string};
}) {
  const [first = "Kaliza", ...rest] = input.customer.fullName.trim().split(/\s+/);
  const last = rest.join(" ") || first;
  const paymentMethod = { card: {} };
  const result = await flutterwaveRequest<FlutterwaveOrder>("/orchestration/direct-orders", {
    method: "POST",
    idempotencyKey: input.reference,
    body: {
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      customer: {
        email: input.email,
        name: { first, last },
        phone: { country_code: input.customer.phoneCountryCode, number: input.customer.phoneNumber },
        address: { city: input.customer.city, country: input.customer.country, line1: input.customer.line1, postal_code: input.customer.postalCode, state: input.customer.state },
      },
      payment_method: paymentMethod,
      redirect_url: input.redirectUrl,
      meta: { kaliza_reference: input.reference, payment_method: input.paymentMethod },
    },
  });
  if (result.status === "failed" || !result.data?.id) {
    throw new Error(result.message || "Flutterwave did not create a payment order");
  }
  const data = result.data;
  const checkoutUrl = data.next_action?.redirect_url?.url ?? data.redirect_url ?? null;
  return { orderId: data.id, checkoutUrl, status: data.status ?? "pending", raw: result };
}

export async function verifyFlutterwaveOrder(orderId: string) {
  const result = await flutterwaveRequest<FlutterwaveOrder>(`/orders/${encodeURIComponent(orderId)}`);
  if (!result.data) throw new Error("Flutterwave order verification returned no order");
  return result.data;
}

export async function verifyFlutterwaveCharge(chargeId: string) {
  const result = await flutterwaveRequest<FlutterwaveOrder>(`/charges/${encodeURIComponent(chargeId)}`);
  if (!result.data) throw new Error("Flutterwave charge verification returned no charge");
  return result.data;
}
