import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, AlertCircle, CheckCircle2, Lightbulb, Megaphone, Search, ShieldAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/opportunities")({
  head: () => ({ meta: [{ title: "Opportunities — Kaliza" }, { name: "description", content: "Evidence-backed growth opportunities and signals to investigate." }] }),
  component: OpportunitiesPage,
});

type Campaign = {
  id: string; name: string; status: string; objective: string;
  campaign_performance: Array<{ date: string; impressions: number; clicks: number; results: number; spend_minor: number; frequency: number | null }>;
};
type CohortPattern = {
  id: string; campaign_objective: string; metric_key: string; sample_businesses: number;
  sample_campaigns: number; minimum_days_per_business: number; lower_quartile: number | null;
  median_value: number; upper_quartile: number | null; period_start: string; period_end: string;
};

function OpportunitiesPage() {
  const { active, isLoading } = useActiveBusiness();
  const campaigns = useQuery({
    queryKey: ["opportunity-campaign-evidence", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns")
        .select("id,name,status,objective,campaign_performance(date,impressions,clicks,results,spend_minor,frequency)")
        .eq("business_id", active!.id).order("created_at", { ascending: false }).limit(50);
      if (error) throw new Error("Campaign evidence could not be loaded.");
      return (data ?? []) as Campaign[];
    },
  });
  const cohortPatterns = useQuery({
    queryKey: ["opportunity-cohort-patterns", active?.business_type],
    enabled: !!active?.business_type?.trim(),
    queryFn: async () => {
      const { data, error } = await supabase.from("intelligence_patterns")
        .select("id,campaign_objective,metric_key,sample_businesses,sample_campaigns,minimum_days_per_business,lower_quartile,median_value,upper_quartile,period_start,period_end")
        .eq("business_type_key", active!.business_type!.trim().toLowerCase());
      if (error) throw new Error("Cross-business benchmark evidence could not be loaded.");
      return (data ?? []) as CohortPattern[];
    },
    staleTime: 60_000,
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
  const objectiveMetrics = new Map<string, { impressions: number; clicks: number; results: number; days: Set<string>; frequencyTotal: number; frequencyCount: number }>();
  for (const campaign of campaigns.data ?? []) {
    const objective = campaign.objective.trim().toLowerCase() || "unspecified";
    const group = objectiveMetrics.get(objective) ?? { impressions: 0, clicks: 0, results: 0, days: new Set<string>(), frequencyTotal: 0, frequencyCount: 0 };
    for (const row of campaign.campaign_performance ?? []) {
      group.impressions += Number(row.impressions ?? 0);
      group.clicks += Number(row.clicks ?? 0);
      group.results += Number(row.results ?? 0);
      group.days.add(row.date);
      if (row.frequency != null && Number.isFinite(Number(row.frequency))) { group.frequencyTotal += Number(row.frequency); group.frequencyCount += 1; }
    }
    objectiveMetrics.set(objective, group);
  }
  const cohortSignals = (cohortPatterns.data ?? []).flatMap((pattern) => {
    const group = objectiveMetrics.get(pattern.campaign_objective);
    if (!group || group.days.size < pattern.minimum_days_per_business || pattern.lower_quartile == null) return [];
    let value: number | null = null;
    if (pattern.metric_key === "click_through_rate_percent" && group.impressions > 0) value = group.clicks / group.impressions * 100;
    if (pattern.metric_key === "click_to_result_rate_percent" && group.clicks > 0) value = group.results / group.clicks * 100;
    if (pattern.metric_key === "average_frequency" && group.frequencyCount > 0) value = group.frequencyTotal / group.frequencyCount;
    if (value == null || value >= Number(pattern.lower_quartile)) return [];
    const current = pattern.metric_key === "average_frequency" ? value.toFixed(2) : value.toFixed(2) + "%";
    const floor = pattern.metric_key === "average_frequency" ? Number(pattern.lower_quartile).toFixed(2) : Number(pattern.lower_quartile).toFixed(2) + "%";
    return [{
      id: pattern.id,
      title: pattern.metric_key.replaceAll("_", " ") + " is below the cohort lower quartile",
      detail: pattern.campaign_objective.replaceAll("_", " ") + " · " + group.days.size + " observed days · cohort of " + pattern.sample_businesses + " consenting businesses · " + pattern.period_start + " to " + pattern.period_end,
      explanation: "This business records " + current + "; the lower quartile of the anonymized consenting-business cohort is " + floor + ". Review the campaign setup and evidence before deciding whether to test a change. This comparison does not establish cause or predict sales.",
      type: "cohort",
    }];
  });
  const signals = [
    ...cohortSignals,
    ...noClickDelivery.slice(0, 5).map((row) => ({ id: row.campaignId + row.date + "delivery", title: "Impressions recorded, no clicks recorded", detail: `${row.campaignName} · ${row.date}`, explanation: "The synced row records delivery but no clicks. Review the creative, audience and message before deciding whether to change anything.", type: "ad" })),
    ...clicksNoRecordedResults.slice(0, 5).map((row) => ({ id: row.campaignId + row.date + "results", title: "Clicks recorded, no result events recorded", detail: `${row.campaignName} · ${row.date}`, explanation: "The provider row records clicks but no configured result events. This does not prove that no sale occurred; it identifies a measurement gap worth reviewing.", type: "ad" })),
    ...reviewItems.slice(0, 8).map((item) => ({ id: item.id, title: `Business fact ${item.fact_status.replaceAll("_", " ")}`, detail: item.knowledge_key.replaceAll("_", " "), explanation: "Reviewing this knowledge can improve the context available to Kaliza's future recommendations.", type: "knowledge" })),
  ];

  return <div className="space-y-8">
    <PageHeader title="Opportunities" description={`Signals worth investigating for ${active.name}. Every item is tied to evidence or an explicit knowledge gap.`} actions={<Button asChild variant="outline"><Link to="/app/intelligence">View intelligence</Link></Button>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Signals to investigate" value={String(signals.length)} hint="Observed in current business data" icon={Search} />
      <StatCard label="Knowledge reviews" value={String(reviewItems.length)} hint="Assumptions, stale or conflicting facts" icon={AlertCircle} />
      <StatCard label="Campaign evidence rows" value={String(rows.length)} hint="Daily provider observations" icon={Megaphone} />
      <StatCard label="Cohort comparisons" value={String(cohortSignals.length)} hint="Only when evidence thresholds are met" icon={Users} />
    </div>
    <Panel title="Evidence-backed signals">
      {campaigns.isLoading || knowledge.isLoading || cohortPatterns.isLoading ? <div className="h-28 animate-pulse rounded-xl bg-muted" /> : campaigns.isError || knowledge.isError || cohortPatterns.isError ? <p role="alert" className="text-sm text-destructive">Opportunity evidence could not be loaded. Try refreshing.</p> : signals.length === 0 ? <EmptyState icon={CheckCircle2} title="No actionable signals detected yet" description="Kaliza has not found any of the currently measurable data-quality or campaign signals. As verified campaign evidence and business knowledge accumulate, this list will update." /> : <div className="space-y-3">{signals.map((signal) => <article key={signal.id} className="rounded-xl border border-border p-4"><div className="flex items-start gap-3"><span className="mt-0.5 rounded-lg bg-muted p-2">{signal.type === "ad" ? <Megaphone className="h-4 w-4" /> : signal.type === "cohort" ? <Users className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><p className="font-semibold">{signal.title}</p><p className="mt-1 text-xs text-muted-foreground">{signal.detail}</p><p className="mt-2 text-sm leading-6 text-muted-foreground">{signal.explanation}</p></div></div></article>)}</div>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">These are investigation prompts derived from recorded observations, not proof of cause, missed sales, or guaranteed growth. Broader market-opportunity discovery remains gated on additional verified provider evidence and privacy checks.</p>
    </Panel>
    <div className="flex flex-wrap gap-2"><Button asChild><Link to="/app/agent">Discuss these signals with Kaliza <ArrowRight className="h-4 w-4" /></Link></Button><Button asChild variant="outline"><Link to="/app/campaigns">Review campaigns</Link></Button></div>
  </div>;
}
