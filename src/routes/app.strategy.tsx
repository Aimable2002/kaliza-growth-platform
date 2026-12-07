import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Beaker, CheckCircle2, Compass, FlaskConical, Lightbulb, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/strategy")({
  head: () => ({ meta: [{ title: "Strategy Center — Kaliza" }, { name: "description", content: "Turn business context into testable growth strategies and evidence-backed learning." }] }),
  component: StrategyPage,
});

type Opportunity = { id: string; title: string; hypothesis: string; status: string; evidence_type: string };
type Experiment = {
  id: string; title: string; hypothesis: string; experiment_type: string; intervention: string;
  success_metric: string; status: string; outcome: string | null; evidence_source: string;
  evidence_summary: string; confidence: number; started_at: string | null; completed_at: string | null;
};
type LearningPattern = {
  id: string; experiment_type: string; evidence_source: string; sample_size: number;
  positive_count: number; mixed_count: number; negative_count: number; inconclusive_count: number;
  positive_rate: number; average_confidence: number; refreshed_at: string; expires_at: string;
};

const outcomeLabels: Record<string, string> = {
  success: "Positive signal", mixed: "Mixed result", no_effect: "No measurable effect",
  negative: "Negative result", inconclusive: "Inconclusive",
};
const sourceLabels: Record<string, string> = {
  provider_observation: "Provider observation", owner_reported: "Owner reported",
  manual_observation: "Manual observation", external_research: "External research",
  hypothesis: "Hypothesis only",
};

function StrategyPage() {
  const { active, isLoading } = useActiveBusiness();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [experimentType, setExperimentType] = useState("offer_test");
  const [intervention, setIntervention] = useState("");
  const [successMetric, setSuccessMetric] = useState("");
  const [opportunityId, setOpportunityId] = useState("");
  const [completionId, setCompletionId] = useState("");
  const [outcome, setOutcome] = useState("inconclusive");
  const [evidenceSource, setEvidenceSource] = useState("owner_reported");
  const [evidenceSummary, setEvidenceSummary] = useState("");
  const [confidence, setConfidence] = useState("0.7");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const opportunities = useQuery({
    queryKey: ["growth-opportunities", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("growth_opportunities")
        .select("id,title,hypothesis,status,evidence_type")
        .eq("business_id", active!.id)
        .not("status", "in", '("implemented","dismissed")')
        .order("priority", { ascending: false }).order("updated_at", { ascending: false }).limit(100);
      if (error) throw new Error("Growth opportunities could not be loaded.");
      return (data ?? []) as Opportunity[];
    },
  });
  const providerEvidence = useQuery({
    queryKey: ["strategy-provider-evidence", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { count, error } = await supabase.from("campaign_performance")
        .select("campaign_id", { count: "exact", head: true })
        .eq("business_id", active!.id);
      if (error) throw new Error("Provider evidence availability could not be checked.");
      return count ?? 0;
    },
  });
  const experiments = useQuery({
    queryKey: ["growth-experiments", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.from("growth_experiments")
        .select("id,title,hypothesis,experiment_type,intervention,success_metric,status,outcome,evidence_source,evidence_summary,confidence,started_at,completed_at")
        .eq("business_id", active!.id).order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error("Growth experiments could not be loaded.");
      return (data ?? []) as Experiment[];
    },
  });
  const patterns = useQuery({
    queryKey: ["business-learning-patterns", active?.id],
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

  const createExperiment = useMutation({
    mutationFn: async () => {
      if (!active) throw new Error("Select a business first.");
      if (title.trim().length < 3 || hypothesis.trim().length < 3)
        throw new Error("Add an experiment name and a testable hypothesis.");
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in again.");
      const { error } = await supabase.from("growth_experiments").insert({
        business_id: active.id, created_by: auth.user.id,
        opportunity_id: opportunityId || null, title: title.trim(),
        hypothesis: hypothesis.trim(), experiment_type: experimentType.trim().toLowerCase(),
        intervention: intervention.trim(), success_metric: successMetric.trim(),
        status: "planned", evidence_source: "hypothesis", confidence: 0.5,
      });
      if (error) throw new Error("The experiment could not be saved.");
      if (opportunityId) {
        const { error: opportunityError } = await supabase.from("growth_opportunities")
          .update({ status: "testing", updated_at: new Date().toISOString() })
          .eq("id", opportunityId).eq("business_id", active.id);
        if (opportunityError) throw new Error("Experiment saved, but its opportunity status could not be updated.");
      }
    },
    onSuccess: async () => {
      setTitle(""); setHypothesis(""); setIntervention(""); setSuccessMetric(""); setOpportunityId("");
      setNotice("Experiment saved. It is planned, not yet evidence of success."); setErrorText(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["growth-experiments", active?.id] }),
        qc.invalidateQueries({ queryKey: ["growth-opportunities", active?.id] }),
      ]);
    },
    onError: (error) => { setNotice(null); setErrorText(error instanceof Error ? error.message : "Experiment could not be saved."); },
  });

  const startExperiment = useMutation({
    mutationFn: async (id: string) => {
      if (!active) throw new Error("Select a business first.");
      const { error } = await supabase.from("growth_experiments").update({
        status: "running", started_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", id).eq("business_id", active.id).eq("status", "planned");
      if (error) throw new Error("Experiment could not be started.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["growth-experiments", active?.id] }),
  });

  const completeExperiment = useMutation({
    mutationFn: async () => {
      if (!active || !completionId) throw new Error("Choose an experiment to record.");
      if (evidenceSummary.trim().length < 8) throw new Error("Describe what was observed before recording the outcome.");
      const confidenceValue = Number(confidence);
      if (!Number.isFinite(confidenceValue) || confidenceValue < 0 || confidenceValue > 1)
        throw new Error("Confidence must be between 0 and 1.");
      const { error } = await supabase.from("growth_experiments").update({
        status: "completed", outcome, evidence_source: evidenceSource,
        evidence_summary: evidenceSummary.trim(), confidence: confidenceValue,
        completed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", completionId).eq("business_id", active.id);
      if (error) throw new Error("Experiment outcome could not be recorded.");
    },
    onSuccess: async () => {
      setEvidenceSummary(""); setCompletionId(""); setNotice("Outcome recorded. Eligible evidence has been included in this business's private learning."); setErrorText(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["growth-experiments", active?.id] }),
        qc.invalidateQueries({ queryKey: ["business-learning-patterns", active?.id] }),
      ]);
    },
    onError: (error) => { setNotice(null); setErrorText(error instanceof Error ? error.message : "Outcome could not be recorded."); },
  });

  if (isLoading) return <div className="h-48 animate-pulse rounded-2xl bg-muted" />;
  if (!active) return <EmptyState icon={Compass} title="Choose a business" description="Strategies and experiments are kept separate for every business." action={<Button asChild><Link to="/app/onboarding">Add your business</Link></Button>} />;

  const experimentRows = experiments.data ?? [];
  const planned = experimentRows.filter((item) => item.status === "planned" || item.status === "running").length;
  const completed = experimentRows.filter((item) => item.status === "completed").length;
  const learningRows = patterns.data ?? [];

  return <div className="grid min-w-0 gap-5 lg:grid-cols-2 [&>*]:min-w-0 reference-workspace strategy-page">
    <div className="lg:col-span-2"><PageHeader icon={Compass} tagline="Test. Learn. Grow!" title="Strategy Center" description={`Turn what Kaliza knows about ${active.name} into focused, testable growth decisions. A plan is a hypothesis until its outcome is observed.`} actions={<Button asChild variant="outline"><Link to="/app/opportunities">Review opportunities</Link></Button>} /></div>
    <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2">
      <StatCard label="Open experiments" value={String(planned)} hint="Planned or currently running" icon={FlaskConical} />
      <StatCard label="Completed tests" value={String(completed)} hint="Outcomes recorded with evidence" icon={CheckCircle2} />
      <StatCard label="Private learned patterns" value={String(learningRows.length)} hint="Only when evidence thresholds are met" icon={ShieldCheck} />
    </div>

    <Panel icon={FlaskConical} className="lg:col-span-2" title="Plan a growth experiment" description="Create a small test before spending money." action={<span className="text-xs text-muted-foreground">Business-scoped</span>}>
      <p className="mb-5 text-sm leading-6 text-muted-foreground">Create a small test before spending money. Define what you believe, what you will change, and what observable signal would support or challenge the idea. You can plan experiments before any Meta campaign exists.</p>
      <form className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={(event) => { event.preventDefault(); createExperiment.mutate(); }}>
        <div className="space-y-2">
          <Label htmlFor="experiment-title">Experiment name</Label>
          <Input id="experiment-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Example: Compare two product offers" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-type">Experiment category</Label>
          <Input id="experiment-type" value={experimentType} onChange={(event) => setExperimentType(event.target.value)} placeholder="offer_test, pricing_test, audience_test…" required />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="experiment-hypothesis">Hypothesis</Label>
          <Textarea id="experiment-hypothesis" value={hypothesis} onChange={(event) => setHypothesis(event.target.value)} placeholder="If we make the offer clearer for this customer group, more qualified people may enquire because…" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-intervention">What will change?</Label>
          <Textarea id="experiment-intervention" value={intervention} onChange={(event) => setIntervention(event.target.value)} placeholder="Describe the offer, message, channel or campaign change." />
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-metric">What will you observe?</Label>
          <Textarea id="experiment-metric" value={successMetric} onChange={(event) => setSuccessMetric(event.target.value)} placeholder="For example: qualified enquiries per week, booked visits, or provider-reported leads." />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="experiment-opportunity">Link an opportunity (optional)</Label>
          <select id="experiment-opportunity" value={opportunityId} onChange={(event) => setOpportunityId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">No linked opportunity</option>
            {(opportunities.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={createExperiment.isPending}>{createExperiment.isPending ? "Saving…" : "Save experiment plan"}</Button>
          {createExperiment.isError && <span className="text-xs text-destructive">{createExperiment.error.message}</span>}
        </div>
      </form>
    </Panel>

    <Panel icon={Beaker} className="lg:col-span-2" title="Record an experiment outcome" description="Record only what was actually observed.">
      <p className="mb-4 text-sm leading-6 text-muted-foreground">Record only what was actually observed. Owner-reported and manual observations remain labelled as such; they are not presented as provider-verified results.</p>
      <form className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={(event) => { event.preventDefault(); completeExperiment.mutate(); }}>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="completion-experiment">Experiment</Label>
          <select id="completion-experiment" value={completionId} onChange={(event) => setCompletionId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Choose a planned or running experiment</option>
            {experimentRows.filter((item) => item.status !== "completed" && item.status !== "cancelled").map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-outcome">Observed outcome</Label>
          <select id="experiment-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            {Object.entries(outcomeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-source">Evidence source</Label>
          <select id="experiment-source" value={evidenceSource} onChange={(event) => setEvidenceSource(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="owner_reported">Owner reported</option>
            <option value="manual_observation">Manual observation</option>
            <option value="provider_observation" disabled={!providerEvidence.data}>Provider observation{providerEvidence.data ? "" : " (available after first synced campaign)"}</option>
            <option value="external_research">External research (not a measured outcome)</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-confidence">Evidence confidence (0–1)</Label>
          <Input id="experiment-confidence" type="number" min="0" max="1" step="0.05" value={confidence} onChange={(event) => setConfidence(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="experiment-evidence">What happened?</Label>
          <Textarea id="experiment-evidence" value={evidenceSummary} onChange={(event) => setEvidenceSummary(event.target.value)} placeholder="Describe the observation, timeframe and any limitations." required />
        </div>
        <div className="flex items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={completeExperiment.isPending || !completionId}>{completeExperiment.isPending ? "Recording…" : "Record outcome"}</Button>
          {completeExperiment.isError && <span className="text-xs text-destructive">{completeExperiment.error.message}</span>}
        </div>
      </form>
    </Panel>

    {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
    {errorText && <p role="alert" className="text-sm text-destructive">{errorText}</p>}
    {startExperiment.isError && <p role="alert" className="text-sm text-destructive">{startExperiment.error.message}</p>}

    <Panel icon={CheckCircle2} title="Experiment history">
      {experiments.isLoading ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : experiments.isError ? <p role="alert" className="text-sm text-destructive">Experiments could not be loaded.</p> : experimentRows.length === 0 ? <EmptyState icon={Beaker} title="No experiments planned yet" description="Start with one small, measurable test. Kaliza will keep its hypothesis, intervention, outcome and evidence together." /> : <div className="divide-y divide-border">{experimentRows.map((item) => <article key={item.id} className="py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{item.title}</p><p className="mt-1 text-sm text-muted-foreground">{item.hypothesis}</p><p className="mt-2 text-xs text-muted-foreground">{item.experiment_type.replaceAll("_", " ")} · {item.success_metric || "No success metric specified"}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize text-muted-foreground">{item.status.replaceAll("_", " ")}</span></div>{item.status === "planned" && <Button className="mt-3" size="sm" variant="outline" disabled={startExperiment.isPending} onClick={() => startExperiment.mutate(item.id)}>Start test</Button>}{item.status === "completed" && <div className="mt-3 rounded-lg bg-muted/50 p-3"><p className="text-sm font-medium">{outcomeLabels[item.outcome ?? "inconclusive"]} · {sourceLabels[item.evidence_source] ?? item.evidence_source}</p><p className="mt-1 text-sm text-muted-foreground">{item.evidence_summary}</p><p className="mt-2 text-xs text-muted-foreground">Confidence {Math.round(Number(item.confidence) * 100)}% · {item.completed_at ? new Date(item.completed_at).toLocaleDateString() : "Date unavailable"}</p></div>}</article>)}</div>}
    </Panel>

    <Panel icon={Lightbulb} title="What this business has learned">
      {patterns.isLoading ? <div className="h-20 animate-pulse rounded-xl bg-muted" /> : patterns.isError ? <p className="text-sm text-destructive">Learning patterns could not be loaded.</p> : learningRows.length === 0 ? <EmptyState icon={ShieldCheck} title="Learning starts with evidence, not assumptions" description="No repeated pattern has met the configured sample-size and confidence thresholds yet. Planned tests and hypotheses are stored, but they are not counted as successful outcomes." /> : <div className="divide-y divide-border">{learningRows.map((pattern) => <div key={pattern.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center"><div><p className="font-semibold">{pattern.experiment_type.replaceAll("_", " ")} · repeated outcomes</p><p className="mt-1 text-xs text-muted-foreground">{pattern.sample_size} completed experiments · {sourceLabels[pattern.evidence_source]} · {pattern.positive_count} positive · {pattern.mixed_count} mixed · {pattern.negative_count} negative · {pattern.inconclusive_count} inconclusive</p><p className="mt-1 text-xs text-muted-foreground">Average evidence confidence {Math.round(Number(pattern.average_confidence) * 100)}% · refreshed {new Date(pattern.refreshed_at).toLocaleDateString()}</p></div><div className="sm:text-right"><p className="num text-xl font-semibold">{(Number(pattern.positive_rate) * 100).toFixed(0)}%</p><p className="text-xs text-muted-foreground">recorded positive outcomes</p></div></div>)}</div>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">These are repeated observations within this business, not proof that a change caused the outcome. Evidence sources stay visible and each pattern expires according to administrator settings.</p>
    </Panel>

    <Panel icon={ShieldCheck} className="lg:col-span-2" title="Strategy safeguards">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-muted/50 p-4"><ShieldCheck className="h-4 w-4" /><p className="mt-2 text-sm font-semibold">Facts, hypotheses and outcomes stay distinct</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Business context can shape a test, but it is not presented as campaign performance or proven demand.</p></div>
        <div className="rounded-xl bg-muted/50 p-4"><Lightbulb className="h-4 w-4" /><p className="mt-2 text-sm font-semibold">Small tests before scaling</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Record the success signal and evidence before increasing spend or repeating an approach.</p></div>
      </div>
      <Button asChild variant="outline" className="mt-4"><Link to="/app/agent">Discuss a strategy with Kaliza <ArrowRight className="h-4 w-4" /></Link></Button>
    </Panel>
  </div>;
}
