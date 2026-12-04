import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BrainCircuit, CircleHelp, Database, FileText, Megaphone, ShieldCheck, Sparkles } from "lucide-react";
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

function displayValue(value: unknown) {
  if (typeof value === "string") return value;
  if (value == null) return "Not provided";
  try { return JSON.stringify(value); } catch { return String(value); }
}

function IntelligencePage() {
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
