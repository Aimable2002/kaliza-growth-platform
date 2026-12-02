import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownToLine, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/app/kit";
import { useQuery } from "@tanstack/react-query";
import { useActiveBusiness, walletQuery } from "@/lib/business";
import { formatMoney, type WalletSummary } from "@/lib/finance";

export const Route = createFileRoute("/app/wallet")({
  head: () => ({
    meta: [
      { title: "Wallet — Kaliza" },
      { name: "description", content: "Deposits, marketing fees, net advertising allocation, spend and remaining balance." },
      { property: "og:title", content: "Wallet — Kaliza" },
      { property: "og:description", content: "Deposits, marketing fees, net advertising allocation, spend and remaining balance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WalletPage,
});

/** Order matters: gross deposit is never shown as the available balance. */
const steps = [
  { label: "Gross deposits", hint: "What you paid", tone: "muted", key: "grossMinor" },
  { label: "Marketing fees", hint: "Deducted from each deposit", tone: "minus", key: "feesMinor" },
  { label: "Net advertising allocation", hint: "Money your campaigns can use", tone: "strong", key: "netMinor" },
  { label: "Reserved for campaigns", hint: "Committed budgets", tone: "minus", key: "reservedMinor" },
  { label: "Actual Meta spend", hint: "Reported spend", tone: "minus", key: "spendMinor" },
] as const satisfies readonly { key: keyof WalletSummary }[];

function WalletPage() {
  const { active } = useActiveBusiness();
  const { data } = useQuery({ ...walletQuery(active?.id ?? ""), enabled: !!active });
  const fmt = (k: keyof WalletSummary) => (data ? formatMoney(data.summary[k]) : "—");
  return (
    <>
      <PageHeader title="Wallet" description="Every dollar, from deposit to spend." actions={<><Button variant="outline">Request withdrawal</Button><Button><ArrowDownToLine /> Add funds</Button></>} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Balance breakdown">
          <ol className="divide-y divide-border">
            {steps.map((s) => (
              <li key={s.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3.5">
                <div className="min-w-0">
                  <p className={s.tone === "strong" ? "font-bold" : "text-sm font-medium"}>{s.tone === "minus" && <span className="mr-1 text-muted-foreground">−</span>}{s.label}</p>
                  <p className="text-xs text-muted-foreground">{s.hint}</p>
                </div>
                <span className="num font-semibold text-muted-foreground">{fmt(s.key)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-xl bg-midnight px-4 py-4 text-cloud">
            <div>
              <p className="font-bold">Remaining balance</p>
              <p className="text-xs text-cloud/60">Available for new campaigns</p>
            </div>
            <span className="num font-display text-2xl font-bold text-mint">{fmt("remainingMinor")}</span>
          </div>
        </Panel>
        <Panel title="Funding history">
          {data && data.deposits.length > 0 ? (
            <ul className="divide-y divide-border">
              {data.deposits.map((d) => (
                <li key={d.id} className="space-y-1 py-3 text-sm">
                  <div className="flex items-center justify-between"><span className="num font-semibold">{formatMoney(d.gross_minor, d.currency)}</span><StatusBadge status={d.status === "succeeded" ? "active" : d.status === "failed" ? "failed" : "pending"}>{d.status}</StatusBadge></div>
                  {d.status === "succeeded" && d.fee_minor != null && d.net_minor != null && (
                    <p className="num text-xs text-muted-foreground">Fee {Number(d.fee_rate) * 100}% · {formatMoney(d.fee_minor, d.currency)} → Net {formatMoney(d.net_minor, d.currency)}</p>
                  )}
                  <p className="text-xs text-muted-foreground">{new Date(d.created_at).toLocaleDateString()}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Receipt} title="No deposits yet" description="Each deposit will show the amount paid, the fee rate applied and the net allocation you received." />
          )}
        </Panel>
      </div>
    </>
  );
}
