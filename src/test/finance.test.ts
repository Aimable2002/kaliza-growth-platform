import { describe, expect, it } from "vitest";
import { calculateDeposit } from "@/lib/finance";

describe("marketing fee deduction", () => {
  it("$10 at 2% gives $0.20 fee and $9.80 net allocation", () => {
    expect(calculateDeposit(1000, 0.02)).toEqual({ grossMinor: 1000, feeRate: 0.02, feeMinor: 20, netMinor: 980 });
  });
  it("fee plus net always equals gross", () => {
    const r = calculateDeposit(12345, 0.035);
    expect(r.feeMinor + r.netMinor).toBe(12345);
  });
  it("rejects an invalid rate", () => {
    expect(() => calculateDeposit(1000, 1.2)).toThrow();
  });
});
