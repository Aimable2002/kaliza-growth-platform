import { createFileRoute, Link } from "@tanstack/react-router";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";

export const Route = createFileRoute("/app/campaigns")({
  head: () => ({
    meta: [
      { title: "Campaigns — Kaliza" },
      { name: "description", content: "Your Facebook and Instagram campaigns, budgets, spend and results." },
      { property: "og:title", content: "Campaigns — Kaliza" },
      { property: "og:description", content: "Your Facebook and Instagram campaigns, budgets, spend and results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CampaignsPage,
});

function CampaignsPage() {
  return (
    <>
      <PageHeader title="Campaigns" description="Facebook and Instagram campaigns managed by Kaliza." actions={<Button asChild><Link to="/app/agent">Plan a campaign</Link></Button>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Reserved budget" value={null} hint="Committed to campaigns" />
        <StatCard label="Actual spend" value={null} hint="Reported by Meta" />
        <StatCard label="Cost per result" value={null} />
      </div>
      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="paused">Paused</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        {[
          ["active", "No active campaigns", "When you approve a plan, its campaigns run here with live budget, spend and results."],
          ["paused", "No paused campaigns", "Campaigns paused by you, low balance or a withdrawal show here with the reason."],
          ["history", "No campaign history", "Finished campaigns and what Kaliza learned from them are kept here."],
        ].map(([v, t, d]) => (
          <TabsContent key={v} value={v!}>
            <Panel><EmptyState icon={Megaphone} title={t!} description={d!} /></Panel>
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
