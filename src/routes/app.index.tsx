import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, Bot, LineChart, Megaphone, Sparkles, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useActiveBusiness, walletQuery } from "@/lib/business";
import { formatMoney } from "@/lib/finance";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Home — Kaliza" },
      { name: "description", content: "Your business overview, advertising balance, campaigns and recommendations." },
      { property: "og:title", content: "Home — Kaliza" },
      { property: "og:description", content: "Your business overview, advertising balance, campaigns and recommendations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { active, isLoading, error } = useActiveBusiness();
  const wallet = useQuery({ ...walletQuery(active?.id ?? ""), enabled: !!active });
  if (isLoading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (error) return <Panel><EmptyState icon={Activity} title="Couldn't load your business" description="Please refresh the page to try again." /></Panel>;
  if (!active)
    return (
      <>
        <PageHeader title="Good to see you" description="Let's set up your business so your agent can get to work." />
        <Panel><EmptyState icon={Sparkles} title="Set up your first business" description="Tell Kaliza what you sell and who your customers are. It takes a few minutes." action={<Button asChild><Link to="/app/onboarding">Start setup</Link></Button>} /></Panel>
      </>
    );
  const remaining = wallet.data ? formatMoney(wallet.data.summary.remainingMinor) : null;
  return (
    <>
      <PageHeader
        title={active.name}
        description="Here's where your business growth stands today."
        actions={<Button asChild><Link to="/app/agent"><Bot /> Ask your agent</Link></Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available ad balance" value={remaining} hint="Net allocation after fees, minus spend" icon={Wallet} accent />
        <StatCard label="Active campaigns" value={null} icon={Megaphone} />
        <StatCard label="Spend this month" value={null} hint="Actual Meta spend" icon={LineChart} />
        <StatCard label="Results this month" value={null} icon={Activity} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Results over time">
          <EmptyState icon={LineChart} title="No campaign data yet" description="Once a campaign runs, spend and results appear here day by day." />
        </Panel>
        <Panel title="Recommendations">
          <EmptyState icon={Sparkles} title="Your agent is ready" description="Tell Kaliza about your business to get your first growth recommendations." action={<Button asChild variant="outline" size="sm"><Link to="/app/business">Set up business</Link></Button>} />
        </Panel>
      </div>
      <Panel title="Recent activity">
        <EmptyState icon={Activity} title="Nothing here yet" description="Deposits, campaign launches, pauses and agent actions will be listed here." />
      </Panel>
    </>
  );
}
