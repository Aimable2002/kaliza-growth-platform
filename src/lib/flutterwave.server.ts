import { providerJson, requiredEnv, requestId, ProviderRequestError } from "./provider-http.server";

type FlutterwaveEnvelope<T> = { status?: string; message?: string; data?: T };
type FlutterwaveOrder = {
  id?: string;
  reference?: string;
  status?: string;
  amount?: number;
  currency?: string;
  next_action?: {
    type?: string;
    redirect_url?: { url?: string };
    payment_instruction?: { note?: string };
  };
  redirect_url?: string;
  customer_id?: string;
  payment_method_details?: { id?: string; customer_id?: string; card?: { cof?: { enabled?: boolean; agreement_id?: string } } };
};

function baseUrl() {
  const configured = process.env["FLUTTERWAVE_BASE_URL"]?.trim();
  return (configured || "https://developersandbox-api.flutterwave.com").replace(/\/$/, "");
}

type FlutterwaveToken = { access_token?: string; expires_in?: number };
let cachedAccessToken: { value: string; expiresAt: number } | null = null;

async function getFlutterwaveAccessToken() {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000)
    return cachedAccessToken.value;
  const response = await providerJson<FlutterwaveToken>(
    "https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        client_id: requiredEnv("FLUTTERWAVE_CLIENT_ID"),
        client_secret: requiredEnv("FLUTTERWAVE_CLIENT_SECRET"),
        grant_type: "client_credentials",
      }).toString(),
    },
    { outcomeUnknownOnNetwork: false, outcomeUnknownOnHttpError: false },
  );
  if (!response.access_token) throw new Error("Flutterwave OAuth did not return an access token.");
  const expiresIn = Math.max(60, Number(response.expires_in ?? 600));
  cachedAccessToken = { value: response.access_token, expiresAt: Date.now() + expiresIn * 1000 };
  return cachedAccessToken.value;
}

export async function flutterwaveRequest<T extends object>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown; idempotencyKey?: string } = {},
): Promise<FlutterwaveEnvelope<T>> {
  const accessToken = await getFlutterwaveAccessToken();
  const trace = requestId();
  const method = options.method ?? "GET";
  return providerJson<FlutterwaveEnvelope<T>>(
    `${baseUrl()}${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Trace-Id": trace,
        ...(options.idempotencyKey ? { "X-Idempotency-Key": options.idempotencyKey } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    },
    { outcomeUnknownOnNetwork: method !== "GET", outcomeUnknownOnHttpError: method !== "GET" },
  );
}

export async function createFlutterwaveOrder(input: {
  amount: number;
  currency: string;
  reference: string;
  email: string;
  redirectUrl: string;
  paymentMethod: "card";
  saveForRecurring?: boolean;
  agreementId?: string;
  customer: {
    fullName: string;
    phoneCountryCode: string;
    phoneNumber: string;
    city: string;
    country: string;
    line1: string;
    postalCode: string;
    state: string;
  };
}) {
  const [first = "Kaliza", ...rest] = input.customer.fullName.trim().split(/\s+/);
  const last = rest.join(" ") || first;
  const paymentMethod = input.saveForRecurring
    ? {
        type: "card",
        card: {
          cof: {
            enabled: true,
            agreement_id: input.agreementId,
            agreement_type: "UNSCHEDULED",
            recurring_amount_variability: "FIXED",
          },
        },
      }
    : { type: "card" };
  const result = await flutterwaveRequest<FlutterwaveOrder>("/orchestration/direct-orders", {
    method: "POST",
    idempotencyKey: input.reference.replace(/[^a-zA-Z0-9]/g, ""),
    body: {
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      customer: {
        email: input.email,
        name: { first, last },
        phone: {
          country_code: input.customer.phoneCountryCode,
          number: input.customer.phoneNumber,
        },
        address: {
          city: input.customer.city,
          country: input.customer.country,
          line1: input.customer.line1,
          postal_code: input.customer.postalCode,
          state: input.customer.state,
        },
      },
      payment_method: paymentMethod,
      redirect_url: input.redirectUrl,
      meta: { kaliza_reference: input.reference, payment_method: input.paymentMethod },
    },
  });
  if (result.status === "failed" || result.status === "error")
    throw new Error(result.message || "Flutterwave rejected the payment order.");
  const data = result.data;
  if (!data || typeof data.id !== "string" || !data.id)
    throw new ProviderRequestError(
      "Flutterwave accepted the order request but did not return an order ID.",
      201,
      true,
    );
  const orderId = data.id;
  const redirect = data.next_action?.redirect_url;
  const checkoutUrl =
    (typeof redirect === "string" ? redirect : redirect?.url) ?? data.redirect_url ?? null;
  if (!checkoutUrl)
    throw new ProviderRequestError(
      "Flutterwave created the order but did not return a checkout URL.",
      201,
      true,
    );
  return { orderId, checkoutUrl, status: data.status ?? "pending", raw: result };
}


/** Charges an approved card-on-file token through Flutterwave v4. */
export async function createFlutterwaveRecurringCharge(input: {
  amount: number;
  currency: string;
  reference: string;
  customerId: string;
  paymentMethodId: string;
  idempotencyKey: string;
}) {
  const result = await flutterwaveRequest<FlutterwaveOrder>("/charges", {
    method: "POST",
    idempotencyKey: input.idempotencyKey,
    body: {
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      customer_id: input.customerId,
      payment_method_id: input.paymentMethodId,
      recurring: true,
      description: "Kaliza subscription renewal",
    },
  });
  if (result.status === "failed" || result.status === "error")
    throw new Error(result.message || "Flutterwave declined the recurring charge.");
  if (!result.data?.id)
    throw new ProviderRequestError("Flutterwave may have accepted the recurring charge but did not return its charge ID.", 201, true);
  return result.data;
}

export async function verifyFlutterwaveOrder(orderId: string) {
  const result = await flutterwaveRequest<FlutterwaveOrder>(
    `/orders/${encodeURIComponent(orderId)}`,
  );
  if (!result.data) throw new Error("Flutterwave order verification returned no order");
  return result.data;
}

export async function verifyFlutterwaveCharge(chargeId: string) {
  const result = await flutterwaveRequest<FlutterwaveOrder>(
    `/charges/${encodeURIComponent(chargeId)}`,
  );
  if (!result.data) throw new Error("Flutterwave charge verification returned no charge");
  return result.data;
}

const v3BaseUrl = () =>
  (
    process.env["FLUTTERWAVE_V3_BASE_URL"]?.trim() || "https://ravesandboxapi.flutterwave.com/v3"
  ).replace(/\/$/, "");

export async function flutterwaveV3Request<T extends object>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT"; body?: unknown } = {},
): Promise<FlutterwaveEnvelope<T>> {
  const key = requiredEnv("FLUTTERWAVE_SECRET_KEY");
  const method = options.method ?? "GET";
  return providerJson<FlutterwaveEnvelope<T>>(
    `${v3BaseUrl()}${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    },
    { outcomeUnknownOnNetwork: method !== "GET", outcomeUnknownOnHttpError: method !== "GET" },
  );
}

export async function createFlutterwavePaymentPlan(input: {
  name: string;
  amount: number;
  currency: string;
  interval: "monthly" | "yearly";
  duration?: number;
}) {
  const result = await flutterwaveV3Request<{
    id: number;
    status: string;
    currency: string;
    amount: number;
  }>("/payment-plans", {
    method: "POST",
    body: {
      name: input.name,
      amount: input.amount,
      currency: input.currency,
      interval: input.interval,
      ...(input.duration ? { duration: input.duration } : {}),
    },
  });
  if (result.status === "failed" || result.status === "error")
    throw new Error(result.message || "Flutterwave rejected the recurring payment plan.");
  if (!result.data?.id)
    throw new ProviderRequestError(
      "Flutterwave may have created the recurring payment plan but did not return its ID.",
      200,
      true,
    );
  if (result.data.currency && result.data.currency !== input.currency)
    throw new Error("Flutterwave payment-plan currency does not match Kaliza platform currency.");
  return result.data;
}

export async function createFlutterwaveSubscriptionCheckout(input: {
  amount: number;
  currency: string;
  reference: string;
  redirectUrl: string;
  planId: string;
  customer: { email: string; fullName: string; phoneCountryCode: string; phoneNumber: string };
}) {
  const [first = "Kaliza", ...rest] = input.customer.fullName.trim().split(/\s+/);
  const last = rest.join(" ") || first;
  const result = await flutterwaveV3Request<{ link: string }>("/payments", {
    method: "POST",
    body: {
      tx_ref: input.reference,
      amount: input.amount,
      currency: input.currency,
      redirect_url: input.redirectUrl,
      payment_options: "card",
      payment_plan: Number(input.planId),
      customer: {
        email: input.customer.email,
        name: `${first} ${last}`,
        phonenumber: `${input.customer.phoneCountryCode}${input.customer.phoneNumber}`,
      },
      customizations: { title: "Kaliza", description: "Kaliza platform subscription" },
    },
  });
  if (result.status === "failed" || result.status === "error")
    throw new Error(result.message || "Flutterwave rejected subscription checkout.");
  if (!result.data?.link)
    throw new ProviderRequestError(
      "Flutterwave may have created the subscription checkout but did not return its link.",
      200,
      true,
    );
  return { checkoutUrl: result.data.link, raw: result };
}

export async function verifyFlutterwaveV3Transaction(transactionId: string) {
  const result = await flutterwaveV3Request<Record<string, unknown>>(
    `/transactions/${encodeURIComponent(transactionId)}/verify`,
  );
  if (!result.data) throw new Error("Flutterwave transaction verification returned no data.");
  return result.data;
}

export async function listFlutterwaveSubscriptions(email: string, planId?: string) {
  const query = new URLSearchParams({ email });
  if (planId) query.set("plan", planId);
  query.set("status", "active");
  const result = await flutterwaveV3Request<Array<Record<string, unknown>>>(
    `/subscriptions?${query.toString()}`,
  );
  return result.data ?? [];
}

export async function cancelFlutterwaveSubscription(subscriptionId: string) {
  const result = await flutterwaveV3Request<Record<string, unknown>>(
    `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    { method: "PUT" },
  );
  if (result.status === "failed")
    throw new Error(result.message || "Flutterwave could not cancel the subscription.");
  return result.data;
}
