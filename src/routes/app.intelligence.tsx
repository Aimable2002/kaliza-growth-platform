import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BrainCircuit, CircleHelp, Database, FileText, Megaphone, ShieldCheck, Sparkles, Users } from "lucide-react";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/intelligence")({
  head: () => ({ meta: [{ title: "Business Intelligence — Kaliza" }, { name: "description", content: "Evidence-backed understanding of your business and advertising." }] }),
  component: IntelligencePage,
});

type Knowledge = {
  id: string; category: string; knowledge_key: string; value: unknown; confidence: number;
  fact_status: string; source_type: string; updated_at: string;
};
type Campaign = {
  id: string; name: string; status: string; objective: string; currency: string;
  campaign_performance: Array<{ date: string; impressions: number; reach: number; clicks: number; spend_minor: number; results: number; frequency: number | null }>;
};
type Pattern = {
  id: string; business_type_key: string; campaign_objective: string; metric_key: string;
  sample_businesses: number; sample_campaigns: number; sample_days: number;
  lower_quartile: number | null; median_value: number; upper_quartile: number | null;
  period_start: string; period_end: string; refreshed_at: string; expires_at: string;
};
type LearningPattern = {
  id: string; experiment_type: string; evidence_source: string; sample_size: number;
  positive_count: number; mixed_count: number; negative_count: number; inconclusive_count: number;
  positive_rate: number; average_confidence: number; refreshed_at: string; expires_at: string;
};
type ExperimentSummary = { id: string; status: string; outcome: string | null; evidence_source: string; };

function displayValue(value: unknown) {
  if (typeof value === "string") return value;
  if (value == null) return "Not provided";
  try { return JSON.stringify(value); } catch { return String(value); }
}
function metricLabel(key: string) {
  if (key === "click_through_rate_percent") return "Click-through rate";
  if (key === "click_to_result_rate_percent") return "Click-to-result rate";
  if (key === "average_frequency") return "Average frequency";
  return key.replaceAll("_", " ");
}
function metricFormat(key: string, value: number) {
  return key === "average_frequency" ? value.toFixed(2) : value.toFixed(2) + "%";
}

function IntelligencePage() {
  const qc = useQueryClient();
  const { active, isLoading } = useActiveBusiness();
  const currencyConfig = useQuery({
    queryKey: ["intelligence-currency-config"],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_config")
        .select("currency,currency_precision").eq("id", true).single();
      if (error) throw new Error("Currency settings could not be loaded.");
      return data;
    },
  });
  const knowledge = useQuery({
    queryKey: ["intelligence-knowledge", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("business_knowledge")
        .select("id,category,knowledge_key,value,confidence,fact_status,source_type,updated_at")
        .eq("business_id", active!.id).order("updated_at", { ascending: false }).limit(100);
      if (error) throw new Error("Business knowledge could not be loaded.");
      return (data ?? []) as Knowledge[];
    },
  });
  const campaigns = useQuery({
    queryKey: ["intelligence-campaigns", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns")
        .select("id,name,status,objective,currency,campaign_performance(date,impressions,reach,clicks,spend_minor,results,frequency)")
        .eq("business_id", active!.id).order("created_at", { ascending: false }).limit(50);
      if (error) throw new Error("Campaign intelligence could not be loaded.");
      return (data ?? []) as Campaign[];
    },
  });
  const contribution = useQuery({
    queryKey: ["intelligence-contribution-consent", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("business_intelligence_preferences")
        .select("share_anonymized_campaign_data,consent_version,consented_at,revoked_at")
        .eq("business_id", active!.id).maybeSingle();
      if (error) throw new Error("Intelligence privacy settings could not be loaded.");
      return data;
    },
  });
  const patterns = useQuery({
    queryKey: ["intelligence-cohort-patterns", active?.business_type],
    enabled: !!active?.business_type?.trim(),
    queryFn: async () => {
      const businessType = active!.business_type!.trim().toLowerCase();
      const { data, error } = await supabase.from("intelligence_patterns")
        .select("id,business_type_key,campaign_objective,metric_key,sample_businesses,sample_campaigns,sample_days,lower_quartile,median_value,upper_quartile,period_start,period_end,refreshed_at,expires_at")
        .eq("business_type_key", businessType).order("campaign_objective").order("metric_key");
      if (error) throw new Error("Cross-business benchmarks could not be loaded.");
      return (data ?? []) as Pattern[];
    },
    staleTime: 60_000,
  });
  const experiments = useQuery({
    queryKey: ["intelligence-growth-experiments", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("growth_experiments")
        .select("id,status,outcome,evidence_source")
        .eq("business_id", active!.id).order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error("Growth learning activity could not be loaded.");
      return (data ?? []) as ExperimentSummary[];
    },
  });
  const learningPatterns = useQuery({
    queryKey: ["intelligence-business-learning", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("business_learning_patterns")
        .select("id,experiment_type,evidence_source,sample_size,positive_count,mixed_count,negative_count,inconclusive_count,positive_rate,average_confidence,refreshed_at,expires_at")
        .eq("business_id", active!.id).gt("expires_at", new Date().toISOString())
        .order("sample_size", { ascending: false });
      if (error) throw new Error("Business learning patterns could not be loaded.");
      return (data ?? []) as LearningPattern[];
    },
    staleTime: 30_000,
  });
  const consent = useMutation({
    mutationFn: async (share: boolean) => {
      if (!active) throw new Error("Select a business first.");
      if (share && !active.business_type?.trim())
        throw new Error("Add a business category before contributing to anonymized benchmarks.");
      const now = new Date().toISOString();
      const { error } = await supabase.from("business_intelligence_preferences").upsert({
        business_id: active.id,
        share_anonymized_campaign_data: share,
        consent_version: share ? "cross-business-aggregate-v1" : null,
        consented_at: share ? now : null,
        revoked_at: share ? null : now,
        updated_at: now,
      }, { onConflict: "business_id" });
      if (error) throw new Error("Your intelligence privacy preference could not be saved.");
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["intelligence-contribution-consent", active?.id] }),
        qc.invalidateQueries({ queryKey: ["intelligence-cohort-patterns"] }),
      ]);
    },
  });

  if (isLoading) return <div className="h-48 animate-pulse rounded-2xl bg-muted" />;
  if (!active) return <EmptyState icon={BrainCircuit} title="Start with a business" description="Create or select a business before Kaliza builds its understanding." action={<Button asChild><Link to="/app/onboarding">Add your business</Link></Button>} />;

  const facts = knowledge.data ?? [];
  const rows = campaigns.data ?? [];
  const metrics = rows.flatMap((campaign) => campaign.campaign_performance ?? []);
  const totals = metrics.reduce((acc, row) => ({
    impressions: acc.impressions + Number(row.impressions ?? 0),
    clicks: acc.clicks + Number(row.clicks ?? 0),
    spend: acc.spend + Number(row.spend_minor ?? 0),
    results: acc.results + Number(row.results ?? 0),
  }), { impressions: 0, clicks: 0, spend: 0, results: 0 });
  const confirmed = facts.filter((fact) => fact.fact_status === "confirmed").length;
  const review = facts.filter((fact) => ["needs_confirmation", "conflicted", "stale", "assumption"].includes(fact.fact_status)).length;
  const sourceCount = new Set(facts.map((fact) => fact.source_type)).size;
  const sharing = contribution.data?.share_anonymized_campaign_data === true;

  return <div className="space-y-8">
    <PageHeader title="Business intelligence" description={`What Kaliza knows about ${active.name}, what the advertising evidence shows, and where the knowledge still has gaps.`} actions={<Button asChild variant="outline"><Link to="/app/business">Manage business knowledge</Link></Button>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Knowledge records" value={String(facts.length)} hint="Business-scoped facts and context" icon={BrainCircuit} />
      <StatCard label="Confirmed facts" value={String(confirmed)} hint="Reviewed or owner-confirmed" icon={ShieldCheck} />
      <StatCard label="Needs review" value={String(review)} hint="Assumptions, stale or conflicting facts" icon={CircleHelp} />
      <StatCard label="Campaigns observed" value={String(rows.length)} hint={`${metrics.length} daily performance records`} icon={Megaphone} />
    </div>
    <Panel title="Advertising evidence">
      {campaigns.isLoading ? <div className="h-20 animate-pulse rounded-xl bg-muted" /> : campaigns.isError ? <p className="text-sm text-destructive">Campaign evidence could not be loaded.</p> : metrics.length === 0 ? <EmptyState icon={Megaphone} title="No verified campaign evidence yet" description="Once Meta campaigns have delivered and their insights have synced through Superclerk, Kaliza can include measured advertising evidence here." action={<Button asChild variant="outline"><Link to="/app/campaigns">Open campaigns</Link></Button>} /> : <div className="grid gap-4 sm:grid-cols-4">
        <div><p className="text-xs text-muted-foreground">Impressions</p><p className="num mt-1 text-2xl font-semibold">{totals.impressions.toLocaleString()}</p></div>
        <div><p className="text-xs text-muted-foreground">Clicks</p><p className="num mt-1 text-2xl font-semibold">{totals.clicks.toLocaleString()}</p></div>
        <div><p className="text-xs text-muted-foreground">Recorded results</p><p className="num mt-1 text-2xl font-semibold">{totals.results.toLocaleString()}</p></div>
        <div><p className="text-xs text-muted-foreground">Recorded ad spend</p><p className="num mt-1 text-2xl font-semibold">{(totals.spend / 10 ** (currencyConfig.data?.currency_precision ?? 2)).toLocaleString(undefined, { maximumFractionDigits: currencyConfig.data?.currency_precision ?? 2 })} {currencyConfig.data?.currency ?? ""}</p><p className="mt-1 text-[11px] text-muted-foreground">Provider-reported spend</p></div>
      </div>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">These are provider-reported advertising observations, not completed sales or proof of causation. Kaliza does not replace Superclerk's campaign reporting.</p>
    </Panel>
    <Panel title="Cross-business intelligence" action={<span className="text-xs text-muted-foreground">Opt-in, aggregated evidence</span>}>
      <div className="flex items-start gap-3 rounded-xl bg-muted/40 p-4">
        <Users className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">Contribute anonymized campaign-rate data</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Your business is private by default. If you opt in, Kaliza may use aggregated click-through, click-to-result and frequency rates with other consenting businesses in the same category. Raw campaign rows, campaign names, business identity, customer identities and absolute spend are never shown in shared benchmarks. A minimum cohort size must be met before a benchmark is published.</p>
          <p className="mt-2 text-xs text-muted-foreground">{sharing ? `Contribution enabled since ${contribution.data?.consented_at ? new Date(contribution.data.consented_at).toLocaleDateString() : "your opt-in"}.` : "Your campaign data is currently excluded from shared benchmarks."}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button size="sm" variant={sharing ? "destructive" : "default"} disabled={consent.isPending || contribution.isLoading || (!sharing && !active.business_type?.trim())} onClick={() => consent.mutate(!sharing)}>
              {consent.isPending ? "Saving…" : sharing ? "Stop contributing" : "Opt in to anonymized benchmarks"}
            </Button>
            {contribution.isError && <span className="text-xs text-destructive">Privacy preference could not be loaded.</span>}
            {consent.isError && <span className="text-xs text-destructive">{consent.error.message}</span>}
          </div>
          {!active.business_type?.trim() && <p className="mt-2 text-xs text-muted-foreground">Add a business category before opting in.</p>}
        </div>
      </div>
      <div className="mt-5">
        <h3 className="font-semibold">Available category benchmarks</h3>
        {!active.business_type?.trim() ? <p className="mt-2 text-sm text-muted-foreground">Add a business category to find comparable benchmarks.</p> : patterns.isLoading ? <div className="mt-3 h-20 animate-pulse rounded-xl bg-muted" /> : patterns.isError ? <p className="mt-2 text-sm text-destructive">Benchmarks could not be loaded.</p> : (patterns.data ?? []).length === 0 ? <EmptyState icon={Database} title="No privacy-safe benchmark is available yet" description="Benchmarks appear only after enough businesses in this category explicitly contribute sufficient campaign evidence. Kaliza will not fill this area with estimates or sample data." /> : <div className="mt-3 divide-y divide-border rounded-xl border border-border">
          {(patterns.data ?? []).map((pattern) => <div key={pattern.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
            <div><p className="font-medium">{metricLabel(pattern.metric_key)} <span className="font-normal text-muted-foreground">· {pattern.campaign_objective.replaceAll("_", " ")}</span></p><p className="mt-1 text-xs text-muted-foreground">{pattern.sample_businesses} consenting businesses · {pattern.sample_campaigns} campaigns · {pattern.sample_days} daily observations · {pattern.period_start} to {pattern.period_end}</p></div>
            <div className="text-left sm:text-right"><p className="num text-lg font-semibold">{metricFormat(pattern.metric_key, Number(pattern.median_value))}</p><p className="text-xs text-muted-foreground">middle 50%: {pattern.lower_quartile == null ? "—" : metricFormat(pattern.metric_key, Number(pattern.lower_quartile))}–{pattern.upper_quartile == null ? "—" : metricFormat(pattern.metric_key, Number(pattern.upper_quartile))}</p></div>
          </div>)}
        </div>}
      </div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">Benchmarks describe observed distributions among consenting businesses. They are not market-wide statistics, causal explanations, or guaranteed targets. You can withdraw consent at any time.</p>
    </Panel>
    <Panel title="Business learning engine" action={<Button asChild variant="outline" size="sm"><Link to="/app/strategy">Manage experiments</Link></Button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Experiments recorded</p><p className="num mt-1 text-2xl font-semibold">{experiments.data?.length ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">Plans and completed tests</p></div>
        <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Completed outcomes</p><p className="num mt-1 text-2xl font-semibold">{experiments.data?.filter((item) => item.status === "completed").length ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">With a recorded outcome</p></div>
        <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Repeated patterns</p><p className="num mt-1 text-2xl font-semibold">{learningPatterns.data?.length ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">Private to this business</p></div>
      </div>
      {learningPatterns.isLoading ? <div className="mt-4 h-16 animate-pulse rounded-xl bg-muted" /> : learningPatterns.isError ? <p className="mt-4 text-sm text-destructive">Business learning could not be loaded.</p> : (learningPatterns.data ?? []).length === 0 ? <EmptyState icon={BrainCircuit} title="No repeated learning pattern yet" description="Kaliza can plan and record experiments now. Repeated patterns appear only after completed, evidence-backed tests meet the administrator-configured sample and confidence thresholds." /> : <div className="mt-4 divide-y divide-border">{(learningPatterns.data ?? []).map((pattern) => <div key={pattern.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center"><div><p className="font-medium">{pattern.experiment_type.replaceAll("_", " ")} · {pattern.evidence_source.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted-foreground">{pattern.sample_size} tests · {pattern.positive_count} positive · {pattern.mixed_count} mixed · {pattern.negative_count} negative · average confidence {Math.round(Number(pattern.average_confidence) * 100)}%</p></div><p className="num text-lg font-semibold">{(Number(pattern.positive_rate) * 100).toFixed(0)}% <span className="text-xs font-normal text-muted-foreground">positive outcomes</span></p></div>)}</div>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">These patterns summarize repeated observations within this business. They do not establish causation and never borrow learning from another business.</p>
    </Panel>
    <Panel title="What Kaliza knows" action={<span className="text-xs text-muted-foreground">{sourceCount} source types</span>}>
      {knowledge.isLoading ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : knowledge.isError ? <p className="text-sm text-destructive">Business knowledge could not be loaded.</p> : facts.length === 0 ? <EmptyState icon={Database} title="Knowledge is still being built" description="Add business details or talk with Kaliza. Confirmed information is saved to this business only." action={<Button asChild><Link to="/app/agent">Talk to Kaliza</Link></Button>} /> : <div className="divide-y divide-border">
        {facts.slice(0, 12).map((fact) => <div key={fact.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0"><p className="text-sm font-medium">{fact.knowledge_key.replaceAll("_", " ")}</p><p className="mt-1 break-words text-sm text-muted-foreground">{displayValue(fact.value)}</p><p className="mt-1 text-[11px] text-muted-foreground">Source: {fact.source_type.replaceAll("_", " ")} · Confidence: {Math.round(Number(fact.confidence) * 100)}%</p></div>
          <span className="w-fit shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs capitalize text-muted-foreground">{fact.fact_status.replaceAll("_", " ")}</span>
        </div>)}
      </div>}
      <div className="mt-4 flex flex-wrap gap-2"><Button asChild variant="outline" size="sm"><Link to="/app/business">Review knowledge <ArrowRight className="h-4 w-4" /></Link></Button><Button asChild variant="ghost" size="sm"><Link to="/app/agent">Add context with Kaliza <Sparkles className="h-4 w-4" /></Link></Button></div>
    </Panel>
    <Panel title="Evidence quality">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted/50 p-4"><FileText className="h-4 w-4 text-muted-foreground" /><p className="mt-2 text-sm font-semibold">Traceable sources</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Each knowledge record retains its source type, confidence and review status.</p></div>
        <div className="rounded-xl bg-muted/50 p-4"><ShieldCheck className="h-4 w-4 text-muted-foreground" /><p className="mt-2 text-sm font-semibold">Business isolation</p><p className="mt-1 text-xs leading-5 text-muted-foreground">This view is scoped to the selected business and its authorized records.</p></div>
        <div className="rounded-xl bg-muted/50 p-4"><Database className="h-4 w-4 text-muted-foreground" /><p className="mt-2 text-sm font-semibold">No invented metrics</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Missing provider evidence stays missing rather than being filled with sample data.</p></div>
      </div>
    </Panel>
  </div>;
}
