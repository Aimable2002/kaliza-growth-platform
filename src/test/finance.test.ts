import { describe, expect, it } from "vitest";
import { calculateDeposit } from "@/lib/finance";

describe("marketing fee deduction", () => {
  it("$10 at 2% gives $0.20 fee and $9.80 net allocation", () => {
    expect(calculateDeposit(1000, 0.02)).toEqual({
      grossMinor: 1000,
      feeRate: 0.02,
      feeMinor: 20,
      netMinor: 980,
    });
  });
  it("fee plus net always equals gross", () => {
    const r = calculateDeposit(12345, 0.035);
    expect(r.feeMinor + r.netMinor).toBe(12345);
  });
  it("rejects an invalid rate", () => {
    expect(() => calculateDeposit(1000, 1.2)).toThrow();
  });
});

import { summariseLedger } from "@/lib/finance";
describe("wallet summary", () => {
  it("$10 deposit at 2% leaves $9.80 remaining, not $10", () => {
    const s = summariseLedger([
      { entry_type: "deposit_gross", amount_minor: 1000 },
      { entry_type: "marketing_fee", amount_minor: 20 },
      { entry_type: "net_allocation", amount_minor: 980 },
    ]);
    expect(s.remainingMinor).toBe(980);
  });
  it("spend and reservations reduce the remaining balance", () => {
    const s = summariseLedger([
      { entry_type: "net_allocation", amount_minor: 980 },
      { entry_type: "reservation", amount_minor: 500 },
      { entry_type: "ad_spend", amount_minor: 100 },
    ]);
    expect(s.remainingMinor).toBe(380);
  });
});
