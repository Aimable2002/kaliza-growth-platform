import { afterEach, describe, expect, it, vi } from "vitest";
import { sendBirdSms } from "./bird.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("sendBirdSms", () => {
  it("sends one transactional message through the matching regional Bird API", async () => {
    vi.stubEnv("BIRD_BASE_URL", "https://eu1.platform.bird.com");
    vi.stubEnv("BIRD_API_KEY", "bk_eu1_test-key");
    vi.stubEnv("BIRD_SMS_ORIGINATOR", "Kaliza");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "sms_123",
          status: "accepted",
        }),
        { status: 202, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendBirdSms({
      to: "+250788123456",
      body: "Your payment was confirmed.",
      idempotencyKey: "payment:123:sms",
    });

    expect(result).toEqual({ id: "sms_123", status: "accepted" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://eu1.platform.bird.com/v1/sms/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer bk_eu1_test-key",
          "Idempotency-Key": "payment:123:sms",
        }),
        body: JSON.stringify({
          to: "+250788123456",
          from: "Kaliza",
          text: "Your payment was confirmed.",
          category: "transactional",
        }),
      }),
    );
  });

  it("rejects a regional key and host mismatch before sending", async () => {
    vi.stubEnv("BIRD_BASE_URL", "https://eu1.platform.bird.com");
    vi.stubEnv("BIRD_API_KEY", "bk_us1_test-key");
    vi.stubEnv("BIRD_SMS_ORIGINATOR", "Kaliza");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      sendBirdSms({
        to: "+250788123456",
        body: "Test",
        idempotencyKey: "test:sms",
      }),
    ).rejects.toThrow("Bird API key region does not match BIRD_BASE_URL.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
