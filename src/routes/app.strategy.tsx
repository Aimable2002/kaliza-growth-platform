import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bot, Compass, LockKeyhole, Megaphone, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/strategy")({
  head: () => ({ meta: [{ title: "Strategy Center — Kaliza" }, { name: "description", content: "Turn verified business and advertising evidence into a growth strategy." }] }),
  component: StrategyPage,
});

function StrategyPage() {
  const { active, isLoading } = useActiveBusiness();
  const campaigns = useQuery({
    queryKey: ["strategy-campaign-evidence", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns")
        .select("id,status,campaign_performance(date,impressions,clicks,results)")
        .eq("business_id", active!.id).limit(50);
      if (error) throw new Error("Campaign evidence could not be loaded.");
      return data ?? [];
    },
  });
  const knowledge = useQuery({
    queryKey: ["strategy-business-knowledge", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { count, error } = await supabase.from("business_knowledge")
        .select("id", { count: "exact", head: true }).eq("business_id", active!.id);
      if (error) throw new Error("Business knowledge could not be counted.");
      return count ?? 0;
    },
  });
  if (isLoading) return <div className="h-48 animate-pulse rounded-2xl bg-muted" />;
  if (!active) return <EmptyState icon={Compass} title="Choose a business" description="A strategy must be grounded in one business's goals, context and evidence." action={<Button asChild><Link to="/app/onboarding">Add your business</Link></Button>} />;
  const campaignsCount = campaigns.data?.length ?? 0;
  const evidenceCount = (campaigns.data ?? []).reduce((sum, campaign) => sum + (campaign.campaign_performance?.length ?? 0), 0);
  return <div className="space-y-8">
    <PageHeader title="Strategy center" description={`A decision workspace for ${active.name}. Strategies must explain their evidence, assumptions, confidence and risks.`} actions={<Button asChild variant="outline"><Link to="/app/opportunities">Review opportunities</Link></Button>} />
    <div className="grid gap-3 sm:grid-cols-3">
      <StatCard label="Business knowledge" value={knowledge.data == null ? null : String(knowledge.data)} hint="Saved context records" icon={ShieldCheck} />
      <StatCard label="Campaigns" value={campaigns.data == null ? null : String(campaignsCount)} hint="Known to Kaliza" icon={Megaphone} />
      <StatCard label="Performance records" value={campaigns.data == null ? null : String(evidenceCount)} hint="Synced daily observations" icon={Compass} />
    </div>
    <Panel title="Build a strategy with Kaliza">
      <div className="flex items-start gap-3"><span className="rounded-xl bg-muted p-3"><Bot className="h-5 w-5" /></span><div><p className="font-semibold">The agent is the strategy interface; this page is its evidence workspace.</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Ask Kaliza to review your business context and measured campaign signals, then propose a testable next step. It should distinguish facts from assumptions and avoid promising sales outcomes.</p></div></div>
      <Button asChild className="mt-5"><Link to="/app/agent">Discuss a strategy <ArrowRight className="h-4 w-4" /></Link></Button>
    </Panel>
    <Panel title="Decision safeguards">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-muted/50 p-4"><ShieldCheck className="h-4 w-4" /><p className="mt-2 text-sm font-semibold">Evidence before recommendations</p><p className="mt-1 text-xs leading-5 text-muted-foreground">No synthetic metrics or unsupported performance claims.</p></div>
        <div className="rounded-xl bg-muted/50 p-4"><LockKeyhole className="h-4 w-4" /><p className="mt-2 text-sm font-semibold">Approval and execution boundaries</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Campaign execution continues through the existing Superclerk workflow and its configured approval rules.</p></div>
      </div>
    </Panel>
    {campaigns.isError || knowledge.isError ? <p role="alert" className="text-sm text-destructive">Some strategy evidence could not be loaded.</p> : null}
  </div>;
}
