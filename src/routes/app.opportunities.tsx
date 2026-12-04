import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, AlertCircle, CheckCircle2, Lightbulb, Megaphone, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/opportunities")({
  head: () => ({ meta: [{ title: "Opportunities — Kaliza" }, { name: "description", content: "Evidence-backed growth opportunities and signals to investigate." }] }),
  component: OpportunitiesPage,
});

type Campaign = {
  id: string; name: string; status: string;
  campaign_performance: Array<{ date: string; impressions: number; clicks: number; results: number; spend_minor: number }>;
};

function OpportunitiesPage() {
  const { active, isLoading } = useActiveBusiness();
  const campaigns = useQuery({
    queryKey: ["opportunity-campaign-evidence", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns")
        .select("id,name,status,campaign_performance(date,impressions,clicks,results,spend_minor)")
        .eq("business_id", active!.id).order("created_at", { ascending: false }).limit(50);
      if (error) throw new Error("Campaign evidence could not be loaded.");
      return (data ?? []) as Campaign[];
    },
  });
  const knowledge = useQuery({
    queryKey: ["opportunity-knowledge-review", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("business_knowledge")
        .select("id,knowledge_key,fact_status,confidence,updated_at")
        .eq("business_id", active!.id).in("fact_status", ["needs_confirmation", "conflicted", "stale", "assumption"])
        .order("updated_at", { ascending: false }).limit(30);
      if (error) throw new Error("Knowledge review items could not be loaded.");
      return data ?? [];
    },
  });

  if (isLoading) return <div className="h-48 animate-pulse rounded-2xl bg-muted" />;
  if (!active) return <EmptyState icon={Lightbulb} title="Select a business first" description="Opportunities are evaluated separately for each business." action={<Button asChild><Link to="/app/onboarding">Add your business</Link></Button>} />;

  const rows = (campaigns.data ?? []).flatMap((campaign) => (campaign.campaign_performance ?? []).map((metric) => ({ ...metric, campaignName: campaign.name, campaignId: campaign.id })));
  const noClickDelivery = rows.filter((row) => Number(row.impressions) > 0 && Number(row.clicks) === 0);
  const clicksNoRecordedResults = rows.filter((row) => Number(row.clicks) > 0 && Number(row.results) === 0);
  const reviewItems = knowledge.data ?? [];
  const signals = [
    ...noClickDelivery.slice(0, 5).map((row) => ({ id: row.campaignId + row.date + "delivery", title: "Impressions recorded, no clicks recorded", detail: `${row.campaignName} · ${row.date}`, explanation: "The synced row records delivery but no clicks. Review the creative, audience and message before deciding whether to change anything.", type: "ad" })),
    ...clicksNoRecordedResults.slice(0, 5).map((row) => ({ id: row.campaignId + row.date + "results", title: "Clicks recorded, no result events recorded", detail: `${row.campaignName} · ${row.date}`, explanation: "The provider row records clicks but no configured result events. This does not prove that no sale occurred; it identifies a measurement gap worth reviewing.", type: "ad" })),
    ...reviewItems.slice(0, 8).map((item) => ({ id: item.id, title: `Business fact ${item.fact_status.replaceAll("_", " ")}`, detail: item.knowledge_key.replaceAll("_", " "), explanation: "Reviewing this knowledge can improve the context available to Kaliza's future recommendations.", type: "knowledge" })),
  ];

  return <div className="space-y-8">
    <PageHeader title="Opportunities" description={`Signals worth investigating for ${active.name}. Every item is tied to evidence or an explicit knowledge gap.`} actions={<Button asChild variant="outline"><Link to="/app/intelligence">View intelligence</Link></Button>} />
    <div className="grid gap-3 sm:grid-cols-3">
      <StatCard label="Signals to investigate" value={String(signals.length)} hint="Observed in current business data" icon={Search} />
      <StatCard label="Knowledge reviews" value={String(reviewItems.length)} hint="Assumptions, stale or conflicting facts" icon={AlertCircle} />
      <StatCard label="Campaign evidence rows" value={String(rows.length)} hint="Daily provider observations" icon={Megaphone} />
    </div>
    <Panel title="Evidence-backed signals">
      {campaigns.isLoading || knowledge.isLoading ? <div className="h-28 animate-pulse rounded-xl bg-muted" /> : campaigns.isError || knowledge.isError ? <p role="alert" className="text-sm text-destructive">Opportunity evidence could not be loaded. Try refreshing.</p> : signals.length === 0 ? <EmptyState icon={CheckCircle2} title="No actionable signals detected yet" description="Kaliza has not found any of the currently measurable data-quality or campaign signals. As verified campaign evidence and business knowledge accumulate, this list will update." /> : <div className="space-y-3">{signals.map((signal) => <article key={signal.id} className="rounded-xl border border-border p-4"><div className="flex items-start gap-3"><span className="mt-0.5 rounded-lg bg-muted p-2">{signal.type === "ad" ? <Megaphone className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><p className="font-semibold">{signal.title}</p><p className="mt-1 text-xs text-muted-foreground">{signal.detail}</p><p className="mt-2 text-sm leading-6 text-muted-foreground">{signal.explanation}</p></div></div></article>)}</div>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">These are investigation prompts derived from recorded observations, not proof of cause, missed sales, or guaranteed growth. Cross-business market opportunities will appear only after the required provider capability and privacy checks are complete.</p>
    </Panel>
    <div className="flex flex-wrap gap-2"><Button asChild><Link to="/app/agent">Discuss these signals with Kaliza <ArrowRight className="h-4 w-4" /></Link></Button><Button asChild variant="outline"><Link to="/app/campaigns">Review campaigns</Link></Button></div>
  </div>;
}
