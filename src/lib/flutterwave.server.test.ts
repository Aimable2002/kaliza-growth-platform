import { afterEach, describe, expect, it, vi } from "vitest";
import { createFlutterwaveOrder, createFlutterwaveRecurringCharge } from "./flutterwave.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Flutterwave v4 card billing", () => {
  it("creates hosted card checkout with optional COF and charges saved cards through v4", async () => {
    vi.stubEnv("FLUTTERWAVE_CLIENT_ID", "test-client");
    vi.stubEnv("FLUTTERWAVE_CLIENT_SECRET", "test-secret");
    vi.stubEnv("FLUTTERWAVE_BASE_URL", "https://developersandbox-api.flutterwave.com");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "v4-token", expires_in: 3600 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        status: "success",
        data: { id: "ord_123", status: "pending", next_action: { type: "redirect_url", redirect_url: { url: "https://checkout.flutterwave.test/order" } } },
      }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: "success", data: { id: "chg_123", status: "succeeded" } }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const order = await createFlutterwaveOrder({
      amount: 10,
      currency: "USD",
      reference: "KZ-SUB-123456",
      email: "customer@example.com",
      redirectUrl: "https://kaliza.app/app/billing",
      paymentMethod: "card",
      saveForRecurring: true,
      agreementId: "KZ-CUSTOMER-PLAN",
      customer: {
        fullName: "Kaliza Customer", phoneCountryCode: "250", phoneNumber: "788123456",
        city: "Kigali", country: "RW", line1: "KG 1 Ave", postalCode: "00000", state: "Kigali",
      },
    });
    expect(order).toMatchObject({ orderId: "ord_123", checkoutUrl: "https://checkout.flutterwave.test/order" });
    const orderBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { payment_method: { card: { cof: { enabled: boolean; agreement_id: string } } } };
    expect(orderBody.payment_method.card.cof).toMatchObject({ enabled: true, agreement_id: "KZ-CUSTOMER-PLAN" });

    const charge = await createFlutterwaveRecurringCharge({
      amount: 10, currency: "USD", reference: "KZ-R-123456789012-20270101",
      customerId: "cus_123", paymentMethodId: "pmd_123", idempotencyKey: "subscription-renewal:1234567890",
    });
    expect(charge).toMatchObject({ id: "chg_123", status: "succeeded" });
    expect(fetchMock.mock.calls[2]?.[0]).toBe("https://developersandbox-api.flutterwave.com/charges");
    const chargeBody = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body)) as Record<string, unknown>;
    expect(chargeBody).toMatchObject({ customer_id: "cus_123", payment_method_id: "pmd_123", recurring: true });
  });
});
