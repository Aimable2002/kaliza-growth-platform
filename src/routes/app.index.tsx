import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, Bot, LineChart, Megaphone, Sparkles, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";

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
  return (
    <>
      <PageHeader
        title="Good to see you"
        description="Here's where your business growth stands today."
        actions={<Button asChild><Link to="/app/agent"><Bot /> Ask your agent</Link></Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available ad balance" value={null} hint="Net allocation after fees, minus spend" icon={Wallet} accent />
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
