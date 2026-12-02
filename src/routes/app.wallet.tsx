import { createFileRoute } from "@tanstack/react-router";
import { Receipt, Wallet as WalletIcon } from "lucide-react";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/app/kit";
import { useQuery } from "@tanstack/react-query";
import { useActiveBusiness, walletQuery } from "@/lib/business";
import { formatMoney, type WalletSummary } from "@/lib/finance";

export const Route = createFileRoute("/app/wallet")({
  head: () => ({ meta: [{ title: "Wallet — Kaliza" }, { name: "description", content: "A transparent view of advertising deposits, fees and available funds." }] }),
  component: WalletPage,
});

/** Gross deposits, Kaliza fee and net ad allocation remain separate. */
const steps = [
  { label: "Gross deposits", hint: "Total paid into Kaliza", key: "grossMinor", tone: "muted" },
  { label: "Marketing fees", hint: "Deducted from each successful deposit", key: "feesMinor", tone: "minus" },
  { label: "Net advertising allocation", hint: "The amount available to fund campaigns", key: "netMinor", tone: "strong" },
  { label: "Reserved for campaigns", hint: "Committed campaign budgets", key: "reservedMinor", tone: "minus" },
  { label: "Actual Meta spend", hint: "Spend confirmed by the advertising provider", key: "spendMinor", tone: "minus" },
  { label: "Withdrawal holds and payouts", hint: "Funds frozen or already paid out", key: "frozenMinor", tone: "minus" },
] as const satisfies readonly { key: keyof WalletSummary; label: string; hint: string; tone: string }[];

function WalletPage() {
  const { active } = useActiveBusiness();
  const { data, isLoading, error } = useQuery({ ...walletQuery(active?.id ?? ""), enabled: !!active });
  const fmt = (key: keyof WalletSummary) => data ? formatMoney(data.summary[key]) : "—";
  return (
    <div className="space-y-8">
      <PageHeader title="Advertising wallet" description="Customer advertising funds are kept separate from Kaliza's revenue." />
      {!active ? <EmptyState icon={WalletIcon} title="Select a business" description="Choose a business before viewing its advertising funds." /> : (
        <>
          <section className="rounded-[1.5rem] bg-midnight px-6 py-7 text-cloud sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cloud/55">Available advertising allocation</p>
            <p className="num mt-3 font-display text-4xl font-semibold tracking-tight text-mint">{isLoading ? "…" : fmt("remainingMinor")}</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-cloud/60">This is the net amount remaining after the marketing fee, campaign commitments, actual spend and withdrawal holds.</p>
          </section>
          {error && <p role="alert" className="text-sm text-destructive">Wallet information could not be loaded. Refresh to try again.</p>}
          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <section>
              <h2 className="mb-4 text-lg font-semibold tracking-tight">Where the funds stand</h2>
              <ol className="divide-y divide-border/70 border-y border-border/70">
                {steps.map((step) => (
                  <li key={step.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
                    <div><p className={step.tone === "strong" ? "font-semibold" : "text-sm font-medium"}>{step.label}</p><p className="mt-1 text-xs text-muted-foreground">{step.hint}</p></div>
                    <span className={`num text-sm font-semibold ${step.tone === "strong" ? "text-accent-foreground" : "text-foreground"}`}>{isLoading ? "…" : fmt(step.key)}</span>
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h2 className="mb-4 text-lg font-semibold tracking-tight">Funding history</h2>
              {data?.deposits.length ? (
                <ul className="divide-y divide-border/70 border-y border-border/70">
                  {data.deposits.map((deposit) => (
                    <li key={deposit.id} className="space-y-2 py-4 text-sm">
                      <div className="flex items-center justify-between gap-3"><span className="num font-semibold">{formatMoney(deposit.gross_minor, deposit.currency)}</span><StatusBadge status={deposit.status === "succeeded" ? "active" : deposit.status === "failed" ? "failed" : "pending"}>{deposit.status}</StatusBadge></div>
                      {deposit.status === "succeeded" && deposit.fee_minor != null && deposit.net_minor != null && <p className="num text-xs text-muted-foreground">Fee {Number(deposit.fee_rate) * 100}% · {formatMoney(deposit.fee_minor, deposit.currency)} · Net allocation {formatMoney(deposit.net_minor, deposit.currency)}</p>}
                      <p className="text-xs text-muted-foreground">{new Date(deposit.created_at).toLocaleString()}</p>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState icon={Receipt} title="No deposits recorded" description="Verified advertising deposits will appear here with their fee and net allocation." />}
            </section>
          </div>
          <p className="rounded-xl border border-border/70 px-4 py-3 text-xs leading-5 text-muted-foreground">Funding and withdrawal actions are intentionally unavailable until Flutterwave payment verification, server-side ledger posting and manual payout workflows are connected. No payment will be presented as successful before it is verified.</p>
        </>
      )}
    </div>
  );
}
