import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Target, AlertCircle, ArrowRight, CheckCircle2, Lightbulb, Megaphone, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/opportunities")({
  head: () => ({ meta: [{ title: "Opportunities — Kaliza" }, { name: "description", content: "Discover business-context gaps and evidence-backed growth opportunities." }] }),
  component: OpportunitiesPage,
});

type Campaign = {
  id: string; name: string; status: string; objective: string;
  campaign_performance: Array<{ date: string; impressions: number; clicks: number; results: number; spend_minor: number; frequency: number | null }>;
};
type SavedOpportunity = {
  id: string; title: string; summary: string; hypothesis: string; recommended_action: string;
  category: string; priority: number; confidence: number; evidence_type: string;
  evidence_summary: string; evidence: { field?: string } | null; status: string; created_at: string;
};
type Signal = {
  key: string; title: string; summary: string; hypothesis: string; action: string;
  category: string; priority: number; confidence: number; evidenceSummary: string;
};

function OpportunitiesPage() {
  const { active, isLoading } = useActiveBusiness();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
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
  const knowledge = useQuery({
    queryKey: ["opportunity-knowledge-review", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("business_knowledge")
        .select("id,knowledge_key,fact_status,confidence,updated_at")
        .eq("business_id", active!.id).in("fact_status", ["needs_confirmation","conflicted","stale","assumption"])
        .order("updated_at", { ascending: false }).limit(30);
      if (error) throw new Error("Knowledge review items could not be loaded.");
      return data ?? [];
    },
  });
  const saved = useQuery({
    queryKey: ["growth-opportunities", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("growth_opportunities")
        .select("id,title,summary,hypothesis,recommended_action,category,priority,confidence,evidence_type,evidence_summary,evidence,status,created_at")
        .eq("business_id", active!.id).order("priority", { ascending: false }).order("updated_at", { ascending: false }).limit(100);
      if (error) throw new Error("Saved opportunities could not be loaded.");
      return (data ?? []) as SavedOpportunity[];
    },
  });

  const saveOpportunity = useMutation({
    mutationFn: async (signal: Signal) => {
      if (!active) throw new Error("Select a business first.");
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in again.");
      const { error } = await supabase.from("growth_opportunities").insert({
        business_id: active.id, created_by: auth.user.id, title: signal.title,
        summary: signal.summary, hypothesis: signal.hypothesis,
        recommended_action: signal.action, category: signal.category,
        priority: signal.priority, confidence: signal.confidence,
        evidence_type: "business_context", evidence_summary: signal.evidenceSummary,
        evidence: { source: "business_profile", field: signal.key },
      });
      if (error) throw new Error("Opportunity could not be saved.");
    },
    onSuccess: async () => {
      setNotice("Opportunity saved to this business's growth workspace."); setErrorText(null);
      await qc.invalidateQueries({ queryKey: ["growth-opportunities", active?.id] });
    },
    onError: (error) => { setNotice(null); setErrorText(error instanceof Error ? error.message : "Opportunity could not be saved."); },
  });
  const updateStatus = useMutation({
    mutationFn: async (input: { id: string; status: string }) => {
      if (!active) throw new Error("Select a business first.");
      const { error } = await supabase.from("growth_opportunities")
        .update({ status: input.status, updated_at: new Date().toISOString() })
        .eq("id", input.id).eq("business_id", active.id);
      if (error) throw new Error("Opportunity status could not be updated.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["growth-opportunities", active?.id] }),
  });

  if (isLoading) return <div className="h-48 animate-pulse rounded-2xl bg-muted" />;
  if (!active) return <EmptyState icon={Lightbulb} title="Select a business first" description="Opportunities are evaluated separately for each business." action={<Button asChild><Link to="/app/onboarding">Add your business</Link></Button>} />;

  const rows = (campaigns.data ?? []).flatMap((campaign) => (campaign.campaign_performance ?? []).map((metric) => ({ ...metric, campaignName: campaign.name, campaignId: campaign.id, objective: campaign.objective })));
  const noClickDelivery = rows.filter((row) => Number(row.impressions) > 0 && Number(row.clicks) === 0);
  const clicksNoRecordedResults = rows.filter((row) => Number(row.clicks) > 0 && Number(row.results) === 0);
  const reviewItems = knowledge.data ?? [];
  const profileGaps: Signal[] = [];
  if (!active.target_customers?.trim()) profileGaps.push({
    key: "target_customers", title: "Clarify the highest-value customer",
    summary: "Kaliza does not yet have a confirmed description of the people most likely to buy.",
    hypothesis: "A clearer customer definition may help the business shape a more relevant offer and message. This is a planning hypothesis, not evidence of demand.",
    action: "Describe the customer problem, who experiences it most often, what they currently use, and why they would choose this business.",
    category: "customer_discovery", priority: 5, confidence: 0.95,
    evidenceSummary: "The business profile has no confirmed target-customer description.",
  });
  if (!active.products?.trim()) profileGaps.push({
    key: "products", title: "Define the product or service offer",
    summary: "The products and services this business sells are not yet recorded.",
    hypothesis: "A specific, understandable offer gives future marketing tests something concrete to communicate and measure.",
    action: "List the main products or services, the problem each solves, and which offer matters most right now.",
    category: "offer_clarity", priority: 5, confidence: 0.95,
    evidenceSummary: "The business profile has no recorded products or services.",
  });
  if (!active.pricing?.trim()) profileGaps.push({
    key: "pricing", title: "Make pricing and offer structure clear",
    summary: "Pricing, packages or quote rules are not yet available to the growth manager.",
    hypothesis: "Clear pricing context can reduce avoidable uncertainty when comparing offers and planning acquisition tests.",
    action: "Record price ranges, packages, minimum order values or the conditions under which a quote is prepared.",
    category: "offer_clarity", priority: 4, confidence: 0.9,
    evidenceSummary: "The business profile has no pricing or package information.",
  });
  if (!active.goals?.trim()) profileGaps.push({
    key: "goals", title: "Choose a measurable growth goal",
    summary: "The business has not recorded the main outcome it wants marketing to support.",
    hypothesis: "A specific goal helps Kaliza prioritize actions and choose a meaningful signal for each experiment.",
    action: "Choose the near-term priority: more qualified enquiries, bookings, store visits, orders, repeat purchases or another observable outcome.",
    category: "measurement", priority: 4, confidence: 0.9,
    evidenceSummary: "The business profile has no stated growth goal.",
  });
  if (!active.description?.trim()) profileGaps.push({
    key: "description", title: "Explain what makes the business valuable",
    summary: "The business description is too limited for Kaliza to explain its value proposition.",
    hypothesis: "A concise explanation of the problem solved and the reason customers choose this business may improve strategy quality.",
    action: "Describe what the business does, who it serves, and what customers value most.",
    category: "positioning", priority: 3, confidence: 0.9,
    evidenceSummary: "The business profile has no business description.",
  });
  if (!active.challenges?.trim()) profileGaps.push({
    key: "challenges", title: "Identify the current customer-acquisition constraint",
    summary: "The business has not recorded what is currently making customer acquisition difficult.",
    hypothesis: "Knowing the current constraint helps distinguish an awareness problem from an offer, trust, price or follow-up problem.",
    action: "Tell Kaliza what is currently stopping more customers from choosing the business.",
    category: "diagnosis", priority: 3, confidence: 0.85,
    evidenceSummary: "The business profile has no recorded customer-acquisition challenge.",
  });

  const savedKeys = new Set((saved.data ?? []).map((item) => item.evidence?.field).filter(Boolean));
  const unsavedGaps = profileGaps.filter((signal) => !savedKeys.has(signal.key));
  const adSignals = [
    ...noClickDelivery.slice(0, 5).map((row) => ({
      id: row.campaignId + row.date + "delivery",
      title: "Impressions recorded, no clicks recorded",
      detail: `${row.campaignName} · ${row.date}`,
      explanation: "The synced provider row records delivery but no clicks. Review the creative, audience and message before deciding whether to change anything.",
    })),
    ...clicksNoRecordedResults.slice(0, 5).map((row) => ({
      id: row.campaignId + row.date + "results",
      title: "Clicks recorded, no result events recorded",
      detail: `${row.campaignName} · ${row.date}`,
      explanation: "The provider row records clicks but no configured result events. This does not prove that no sale occurred; it identifies a measurement gap worth reviewing.",
    })),
  ];
  const activeSaved = (saved.data ?? []).filter((item) => !["implemented","dismissed"].includes(item.status));

  return <div className="grid min-w-0 gap-5 lg:grid-cols-2 [&>*]:min-w-0 reference-workspace opportunities-page">
    <div className="lg:col-span-2"><PageHeader icon={Lightbulb} tagline="More customers, bigger growth!" title="Opportunities" description="Discover new growth opportunities and take action to grow your business." actions={<Button asChild variant="outline"><Link to="/app/intelligence">View intelligence</Link></Button>}><div className="flex items-center gap-4"><span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground sm:grid"><Target className="h-7 w-7" /></span><div className="min-w-0"><h2>Unlock new opportunities</h2><p className="mt-1 text-sm">Before campaigns exist, Kaliza starts with business-context gaps and testable hypotheses for {active.name}; measured advertising signals appear when provider data arrives.</p></div></div></PageHeader></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 lg:col-span-2">
      <StatCard label="Profile opportunities" value={String(profileGaps.length)} hint="Business-context gaps, not market claims" icon={Lightbulb} />
      <StatCard label="Saved opportunities" value={String(activeSaved.length)} hint="Being reviewed or acted on" icon={CheckCircle2} />
      <StatCard label="Campaign evidence rows" value={String(rows.length)} hint="Daily provider observations" icon={Megaphone} />
      <StatCard label="Knowledge reviews" value={String(reviewItems.length)} hint="Facts needing confirmation" icon={AlertCircle} />
    </div>

    <Panel icon={Search} title="Top opportunities" description="Pre-campaign discovery from your business context" action={<span className="text-xs text-muted-foreground">Business context</span>}>
      <p className="mb-4 text-sm leading-6 text-muted-foreground">These are observable gaps in the information Kaliza has about this business. They help prepare better decisions; they are not claims that a market opportunity or customer demand has been proven.</p>
      {unsavedGaps.length === 0 ? <EmptyState icon={CheckCircle2} title="No unrecorded profile gaps" description="The current profile has enough basic context for Kaliza to move into more specific research and testing. Continue improving the business knowledge as new information becomes available." /> : <div className="space-y-3">{unsavedGaps.map((signal) => <article key={signal.key} className="rounded-xl border border-border p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start"><span className="rounded-lg bg-muted p-2"><Search className="h-4 w-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{signal.title}</p><span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">Profile gap</span></div><p className="mt-1 text-sm text-muted-foreground">{signal.summary}</p><p className="mt-2 text-sm leading-6">{signal.action}</p><p className="mt-2 text-xs text-muted-foreground">Evidence: {signal.evidenceSummary} · Confidence that this profile gap exists: {Math.round(signal.confidence * 100)}%</p></div><Button size="sm" variant="outline" disabled={saveOpportunity.isPending} onClick={() => saveOpportunity.mutate(signal)}>Save opportunity</Button></div></article>)}</div>}
    </Panel>

    <Panel icon={CheckCircle2} title="My opportunities" description="Saved growth opportunities">
      {saved.isLoading ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : saved.isError ? <p role="alert" className="text-sm text-destructive">Saved opportunities could not be loaded.</p> : activeSaved.length === 0 ? <EmptyState icon={Lightbulb} title="No opportunities saved yet" description="Save a profile gap above, or ask Kaliza to research and document a specific growth hypothesis." action={<Button asChild variant="outline"><Link to="/app/agent">Discuss with Kaliza</Link></Button>} /> : <div className="divide-y divide-border">{activeSaved.map((item) => <article key={item.id} className="py-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="font-semibold">{item.title}</p><p className="mt-1 text-sm text-muted-foreground">{item.summary}</p><p className="mt-2 text-sm leading-6">{item.hypothesis}</p><p className="mt-2 text-xs text-muted-foreground">{item.evidence_type.replaceAll("_"," ")} · confidence {Math.round(Number(item.confidence) * 100)}% · priority {item.priority}/5</p><p className="mt-2 text-sm text-muted-foreground">{item.recommended_action}</p></div><select aria-label={`Status for ${item.title}`} value={item.status} onChange={(event) => updateStatus.mutate({ id: item.id, status: event.target.value })} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm sm:w-40"><option value="identified">Identified</option><option value="reviewing">Reviewing</option><option value="accepted">Accepted</option><option value="testing">Testing</option><option value="implemented">Implemented</option><option value="dismissed">Dismissed</option></select></div></article>)}</div>}
    </Panel>

    <Panel icon={Megaphone} className="lg:col-span-2" title="Advertising evidence signals" action={<span className="text-xs text-muted-foreground">Superclerk-synced observations</span>}>
      {campaigns.isLoading ? <div className="h-20 animate-pulse rounded-xl bg-muted" /> : campaigns.isError ? <p role="alert" className="text-sm text-destructive">Campaign evidence could not be loaded.</p> : rows.length === 0 ? <EmptyState icon={Megaphone} title="No campaign observations yet" description="This is expected before the first campaign. The opportunity and strategy tools above remain usable without campaign history." action={<Button asChild variant="outline"><Link to="/app/campaigns">Prepare campaigns</Link></Button>} /> : adSignals.length === 0 ? <EmptyState icon={CheckCircle2} title="No current data-quality signals" description="The currently measured campaign rows do not contain these specific signals. This does not prove that campaigns are optimal." /> : <div className="space-y-3">{adSignals.map((signal) => <article key={signal.id} className="rounded-xl border border-border p-4"><div className="flex items-start gap-3"><span className="rounded-lg bg-muted p-2"><ShieldAlert className="h-4 w-4" /></span><div><p className="font-semibold">{signal.title}</p><p className="mt-1 text-xs text-muted-foreground">{signal.detail}</p><p className="mt-2 text-sm leading-6 text-muted-foreground">{signal.explanation}</p></div></div></article>)}</div>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">Clicks are not completed sales. These are investigation prompts derived from recorded provider observations, not proof of cause or guaranteed growth.</p>
    </Panel>

    {knowledge.isLoading ? <div className="h-16 animate-pulse rounded-xl bg-muted" /> : reviewItems.length > 0 && <Panel icon={AlertCircle} className="lg:col-span-2" title="Business knowledge to review"><div className="space-y-2">{reviewItems.slice(0, 8).map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 p-3"><span className="text-sm">{item.knowledge_key.replaceAll("_"," ")}</span><span className="text-xs capitalize text-muted-foreground">{item.fact_status.replaceAll("_"," ")}</span></div>)}</div></Panel>}
    {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
    {errorText && <p role="alert" className="text-sm text-destructive">{errorText}</p>}
    {saveOpportunity.isError && <p role="alert" className="text-sm text-destructive">{saveOpportunity.error.message}</p>}
    {updateStatus.isError && <p role="alert" className="text-sm text-destructive">{updateStatus.error.message}</p>}
    <div className="flex flex-wrap gap-2"><Button asChild><Link to="/app/strategy">Plan an experiment <ArrowRight className="h-4 w-4" /></Link></Button><Button asChild variant="outline"><Link to="/app/agent">Ask Kaliza to research an opportunity</Link></Button></div>
  </div>;
}
