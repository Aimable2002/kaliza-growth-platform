/** Money is handled in minor units (cents) to avoid floating-point drift. */
export interface DepositBreakdown {
  grossMinor: number;
  feeRate: number;
  feeMinor: number;
  netMinor: number;
}

/** Marketing fee is deducted from the deposit: fee = gross × rate, net = gross − fee. */
export function calculateDeposit(grossMinor: number, feeRate: number): DepositBreakdown {
  if (!Number.isInteger(grossMinor) || grossMinor < 0) throw new Error("Invalid deposit amount");
  if (feeRate < 0 || feeRate >= 1) throw new Error("Invalid fee rate");
  const feeMinor = Math.round(grossMinor * feeRate);
  return { grossMinor, feeRate, feeMinor, netMinor: grossMinor - feeMinor };
}

export function formatMoney(minor: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);
}
