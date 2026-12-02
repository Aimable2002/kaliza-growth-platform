import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownToLine, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel } from "@/components/app/kit";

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
  { label: "Gross deposits", hint: "What you paid", tone: "muted" },
  { label: "Marketing fees", hint: "Deducted from each deposit", tone: "minus" },
  { label: "Net advertising allocation", hint: "Money your campaigns can use", tone: "strong" },
  { label: "Reserved for campaigns", hint: "Committed budgets", tone: "minus" },
  { label: "Actual Meta spend", hint: "Reported spend", tone: "minus" },
] as const;

function WalletPage() {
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
                <span className="num font-semibold text-muted-foreground">—</span>
              </li>
            ))}
          </ol>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-xl bg-midnight px-4 py-4 text-cloud">
            <div>
              <p className="font-bold">Remaining balance</p>
              <p className="text-xs text-cloud/60">Available for new campaigns</p>
            </div>
            <span className="num font-display text-2xl font-bold text-mint">—</span>
          </div>
        </Panel>
        <Panel title="Funding history">
          <EmptyState icon={Receipt} title="No deposits yet" description="Each deposit will show the amount paid, the fee rate applied and the net allocation you received." />
        </Panel>
      </div>
    </>
  );
}
