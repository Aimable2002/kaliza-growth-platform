import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Megaphone,
  Pause,
  Play,
  RefreshCw,
  LoaderCircle,
  AlertTriangle,
  Wallet,
  BarChart3,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader, Panel, StatusBadge, StatCard } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";
import { formatMoney } from "@/lib/finance";
import {
  createMetaCampaign,
  listBusinessCampaigns,
  pauseMetaCampaign,
  resumeTrafficCampaign,
  syncMetaCampaignInsights,
  getCampaignOptimizationPolicy,
  saveCampaignOptimizationPolicy,
} from "@/lib/campaigns.functions";

export const Route = createFileRoute("/app/campaigns")({
  head: () => ({
    meta: [
      { title: "Campaigns — Kaliza" },
      {
        name: "description",
        content: "Create and manage Facebook and Instagram advertising campaigns.",
      },
      { property: "og:title", content: "Campaigns — Kaliza" },
      {
        property: "og:description",
        content: "Create and manage Facebook and Instagram advertising campaigns.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CampaignsPage,
});

type Campaign = {
  id: string;
  name: string;
  objective: string;
  status: string;
  pause_reason: string | null;
  budget_minor: number;
  currency: string;
  provider_campaign_id: string | null;
  reserved_minor: number;
  created_at: string;
  campaign_performance?: Array<{
    date: string;
    impressions: number;
    reach: number;
    clicks: number;
    spend_minor: number;
    results: number;
    frequency: number | null;
    cpc_minor: number | null;
    cost_per_result_minor: number | null;
  }>;
};

function CampaignsPage() {
  const { active } = useActiveBusiness();
  const qc = useQueryClient();
  const [builderOpen, setBuilderOpen] = useState(false);
  const [name, setName] = useState("");
  const [budget, setBudget] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [headline, setHeadline] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [callToAction, setCallToAction] = useState<
    | "LEARN_MORE"
    | "SHOP_NOW"
    | "SIGN_UP"
    | "BOOK_NOW"
    | "CONTACT_US"
    | "GET_QUOTE"
    | "ORDER_NOW"
    | "BUY_NOW"
  >("LEARN_MORE");
  const [specialAdCategory, setSpecialAdCategory] = useState<
    | "NONE"
    | "EMPLOYMENT"
    | "FINANCIAL_PRODUCTS_SERVICES"
    | "HOUSING"
    | "ISSUES_ELECTIONS_POLITICS"
    | "ONLINE_GAMBLING_AND_GAMING"
  >("NONE");
  const [countryCode, setCountryCode] = useState("RW");
  const [ageMin, setAgeMin] = useState("18");
  const [ageMax, setAgeMax] = useState("65");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [optimizerEnabled, setOptimizerEnabled] = useState(false);
  const [pauseNoResults, setPauseNoResults] = useState(false);
  const [pauseHighFrequency, setPauseHighFrequency] = useState(false);
  const [pauseHighCost, setPauseHighCost] = useState(false);
  const [pauseDailySpend, setPauseDailySpend] = useState(false);
  const [lookbackDays, setLookbackDays] = useState("7");
  const [minClicks, setMinClicks] = useState("30");
  const [minResults, setMinResults] = useState("1");
  const [maxFrequency, setMaxFrequency] = useState("4");
  const [maxCostPerResult, setMaxCostPerResult] = useState("");
  const [maxDailySpend, setMaxDailySpend] = useState("");
  const [cooldownHours, setCooldownHours] = useState("12");

  const config = useQuery({
    queryKey: ["campaign-config"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_config")
        .select("currency,currency_precision,min_active_balance_minor")
        .eq("id", true)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const optimizationPolicy = useQuery({
    queryKey: ["campaign-optimization-policy", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session || !active) throw new Error("Sign in and select a business.");
      return getCampaignOptimizationPolicy({
        data: { accessToken: session.session.access_token, businessId: active.id },
      });
    },
  });
  useEffect(() => {
    const p = optimizationPolicy.data;
    if (!p) return;
    setOptimizerEnabled(p.enabled);
    setPauseNoResults(p.auto_pause_no_results);
    setPauseHighFrequency(p.auto_pause_high_frequency);
    setPauseHighCost(p.auto_pause_high_cost);
    setPauseDailySpend(p.auto_pause_daily_spend);
    setLookbackDays(String(p.lookback_days));
    setMinClicks(String(p.min_clicks));
    setMinResults(String(p.min_results));
    setMaxFrequency(String(p.max_frequency));
    setCooldownHours(String(p.cooldown_hours));
    setMaxCostPerResult(
      p.max_cost_per_result_minor == null
        ? ""
        : String(
            Number(p.max_cost_per_result_minor) / 10 ** (config.data?.currency_precision ?? 2),
          ),
    );
    setMaxDailySpend(
      p.max_daily_spend_minor == null
        ? ""
        : String(Number(p.max_daily_spend_minor) / 10 ** (config.data?.currency_precision ?? 2)),
    );
  }, [optimizationPolicy.data, config.data?.currency_precision]);
  const saveOptimization = useMutation({
    mutationFn: async () => {
      if (!active || !config.data)
        throw new Error("Select a business and load its currency settings.");
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      const precision = 10 ** config.data.currency_precision;
      return saveCampaignOptimizationPolicy({
        data: {
          accessToken: session.session.access_token,
          businessId: active.id,
          enabled: optimizerEnabled,
          autoPauseNoResults: pauseNoResults,
          autoPauseHighFrequency: pauseHighFrequency,
          autoPauseHighCost: pauseHighCost,
          autoPauseDailySpend: pauseDailySpend,
          lookbackDays: Number(lookbackDays),
          minClicks: Number(minClicks),
          minResults: Number(minResults),
          maxFrequency: Number(maxFrequency),
          maxCostPerResultMinor: maxCostPerResult.trim()
            ? Math.round(Number(maxCostPerResult) * precision)
            : null,
          maxDailySpendMinor: maxDailySpend.trim()
            ? Math.round(Number(maxDailySpend) * precision)
            : null,
          cooldownHours: Number(cooldownHours),
        },
      });
    },
    onSuccess: async () => {
      setNotice("Campaign optimization rules saved. Automatic actions remain within these rules.");
      await qc.invalidateQueries({ queryKey: ["campaign-optimization-policy", active?.id] });
    },
    onError: (error) =>
      setFormError(
        error instanceof Error ? error.message : "Optimization rules could not be saved.",
      ),
  });
  const optimizationEvents = useQuery({
    queryKey: ["campaign-optimization-events", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaign_optimization_events")
        .select("id,campaign_id,action,reason,metrics,status,created_at")
        .eq("business_id", active?.id ?? "")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

  const campaigns = useQuery({
    queryKey: ["business-campaigns", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session || !active) throw new Error("Sign in and select a business.");
      return (await listBusinessCampaigns({
        data: { accessToken: session.session.access_token, businessId: active.id },
      })) as Campaign[];
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      if (!active || !config.data)
        throw new Error("Select a business and wait for wallet settings to load.");
      const amount = Number(budget);
      if (!Number.isFinite(amount) || amount <= 0)
        throw new Error("Enter a valid total campaign budget.");
      const factor = 10 ** config.data.currency_precision;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return await createMetaCampaign({
        data: {
          accessToken: session.session.access_token,
          businessId: active.id,
          requestId: crypto.randomUUID(),
          name,
          budgetMinor: Math.round(amount * factor),
          destinationUrl,
          imageUrl,
          headline,
          primaryText,
          callToAction,
          specialAdCategory,
          countryCode: countryCode.toUpperCase(),
          ageMin: Number(ageMin),
          ageMax: Number(ageMax),
        },
      });
    },
    onSuccess: async (result) => {
      setFormError(null);
      setNotice("Campaign created and activated in Meta.");
      setName("");
      setBudget("");
      setDestinationUrl("");
      setImageUrl("");
      setHeadline("");
      setPrimaryText("");
      setCallToAction("LEARN_MORE");
      setSpecialAdCategory("NONE");
      await qc.invalidateQueries({ queryKey: ["business-campaigns", active?.id] });
      await qc.invalidateQueries({ queryKey: ["wallet", active?.id] });
      if (!result.ok) setNotice("Campaign execution did not start.");
    },
    onError: (error) => {
      setNotice(null);
      setFormError(error instanceof Error ? error.message : "Campaign creation failed.");
    },
  });
  const sync = useMutation({
    mutationFn: async () => {
      if (!active) throw new Error("Select a business.");
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return syncMetaCampaignInsights({
        data: { accessToken: session.session.access_token, businessId: active.id },
      });
    },
    onSuccess: async (result) => {
      setNotice(`Updated ${result.synced} campaign performance rows from Meta.`);
      await qc.invalidateQueries({ queryKey: ["business-campaigns", active?.id] });
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : "Meta sync failed."),
  });
  const pause = useMutation({
    mutationFn: async (campaignId: string) => {
      if (!active) throw new Error("Select a business.");
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return pauseMetaCampaign({
        data: {
          accessToken: session.session.access_token,
          businessId: active.id,
          campaignId,
          requestId: crypto.randomUUID(),
        },
      });
    },
    onSuccess: async () => {
      setNotice("Meta confirmed the campaign is paused.");
      await qc.invalidateQueries({ queryKey: ["business-campaigns", active?.id] });
    },
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : "Could not pause the campaign."),
  });

  const resume = useMutation({
    mutationFn: async (campaignId: string) => {
      if (!active) throw new Error("Select a business.");
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return resumeTrafficCampaign({
        data: {
          accessToken: session.session.access_token,
          businessId: active.id,
          campaignId,
          requestId: crypto.randomUUID(),
        },
      });
    },
    onSuccess: async () => {
      setNotice("Meta confirmed the campaign is resumed and its remaining budget is reserved.");
      await qc.invalidateQueries({ queryKey: ["business-campaigns", active?.id] });
      await qc.invalidateQueries({ queryKey: ["wallet", active?.id] });
    },
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : "Could not resume the campaign."),
  });

  const all = campaigns.data ?? [];
  const activeRows = all.filter((c) => c.status === "active");
  const pausedRows = all.filter((c) => c.status === "paused" || c.status === "pending_approval");
  const historyRows = all.filter((c) => ["completed", "failed"].includes(c.status));
  const totalSpend = all.reduce(
    (sum, c) => sum + (c.campaign_performance ?? []).reduce((s, p) => s + Number(p.spend_minor), 0),
    0,
  );
  const totalReserved = all.reduce((s, c) => s + Number(c.reserved_minor ?? 0), 0);
  const currency = config.data?.currency ?? "USD";

  const renderRows = (rows: Campaign[], emptyTitle: string, emptyDescription: string) =>
    rows.length ? (
      <div className="divide-y divide-border/70 border-y border-border/70">
        {rows.map((c) => {
          const metrics = c.campaign_performance ?? [];
          const impressions = metrics.reduce((s, p) => s + Number(p.impressions), 0);
          const clicks = metrics.reduce((s, p) => s + Number(p.clicks), 0);
          const spend = metrics.reduce((s, p) => s + Number(p.spend_minor), 0);
          return (
            <article key={c.id} className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-semibold">{c.name}</h3>
                  <StatusBadge
                    status={
                      c.status === "active"
                        ? "active"
                        : c.status === "failed"
                          ? "failed"
                          : "pending"
                    }
                  >
                    {c.status.replaceAll("_", " ")}
                  </StatusBadge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.objective.replaceAll("_", " ")} · {c.currency} · Created{" "}
                  {new Date(c.created_at).toLocaleDateString()}
                </p>
                {c.pause_reason && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Status detail: {c.pause_reason.replaceAll("_", " ")}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                  <span>
                    Total budget{" "}
                    <strong className="num text-foreground">
                      {formatMoney(c.budget_minor, c.currency)}
                    </strong>
                  </span>
                  <span>
                    Still reserved{" "}
                    <strong className="num text-foreground">
                      {formatMoney(c.reserved_minor ?? 0, c.currency)}
                    </strong>
                  </span>
                  <span>
                    Spend reported{" "}
                    <strong className="num text-foreground">
                      {formatMoney(spend, c.currency)}
                    </strong>
                  </span>
                  <span>
                    Impressions{" "}
                    <strong className="num text-foreground">{impressions.toLocaleString()}</strong>
                  </span>
                  <span>
                    Clicks{" "}
                    <strong className="num text-foreground">{clicks.toLocaleString()}</strong>
                  </span>
                </div>
              </div>
              {(c.status === "active" || c.status === "paused") && (
                <div className="flex items-start gap-2">
                  {c.status === "active" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pause.isPending}
                      onClick={() => pause.mutate(c.id)}
                    >
                      <Pause className="mr-2 h-4 w-4" /> Pause
                    </Button>
                  ) : (
                    c.pause_reason !== "withdrawal_request" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resume.isPending}
                        onClick={() => resume.mutate(c.id)}
                      >
                        <Play className="mr-2 h-4 w-4" /> Resume
                      </Button>
                    )
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    ) : (
      <div className="py-3">
        <EmptyState icon={Megaphone} title={emptyTitle} description={emptyDescription} />
      </div>
    );

  return (
    <div className="campaign-workspace space-y-5">
      <PageHeader
        title="Campaigns"
        description="Kaliza creates and manages campaigns on Facebook and Instagram through the central Meta account."
        actions={
          <>
            <Button
              disabled={!active}
              onClick={() => {
                setBuilderOpen(true);
                requestAnimationFrame(() =>
                  document
                    .getElementById("campaign-builder")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
            >
              <Rocket className="h-4 w-4" /> New campaign
            </Button>
            <Button
              variant="outline"
              onClick={() => sync.mutate()}
              disabled={!active || sync.isPending}
            >
              <RefreshCw
                className={sync.isPending ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"}
              />{" "}
              Sync Meta results
            </Button>
          </>
        }
      />
      <section className="campaign-hero relative isolate overflow-hidden rounded-[1.75rem] border border-border/70 bg-gradient-to-r from-accent via-card to-accent px-6 py-7 shadow-card dark:border-border/20 dark:from-card/60 dark:via-card dark:to-card/50 sm:px-8">
        <div className="campaign-hero-copy relative z-10 min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/75 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary dark:border-border/20 dark:bg-card/40 dark:text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> Meta advertising workspace
          </span>
          <h2 className="mt-3 max-w-xl text-xl font-extrabold tracking-normal text-muted-foreground dark:text-primary-foreground sm:text-3xl">
            Turn your next campaign into a smarter customer-acquisition move.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
            Create and protect Facebook and Instagram campaigns, then bring confirmed performance
            back into Kaliza.
          </p>
          <Button asChild className="mt-4" size="sm">
            <Link to="/app/agent">
              <Rocket className="h-4 w-4" /> Plan with Kaliza
            </Link>
          </Button>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1 flex h-28 w-24 items-center justify-center sm:-right-2 sm:-bottom-8 sm:top-auto sm:h-64 sm:w-64"
        >
          <KalizaRobot className="h-full w-full drop-shadow-card" />
        </div>
      </section>
      {!active ? (
        <EmptyState
          icon={Megaphone}
          title="Select a business"
          description="Choose a business before creating or reviewing campaigns."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Budget reserved"
              value={totalReserved > 0 ? formatMoney(totalReserved, currency) : null}
              hint="Funds committed to campaigns"
              icon={Wallet}
            />
            <StatCard
              label="Meta spend reported"
              value={totalSpend > 0 ? formatMoney(totalSpend, currency) : null}
              hint="Spend confirmed by Meta"
              icon={BarChart3}
            />
            <StatCard
              label="Active campaigns"
              value={String(activeRows.length)}
              hint="Currently active on Meta"
              icon={Rocket}
            />
          </div>

          <Tabs
            defaultValue="active"
            className="min-w-0 rounded-2xl border border-border/70 bg-card p-4 shadow-card dark:border-border/20"
          >
            <TabsList className="grid w-full grid-cols-3 sm:w-auto">
              <TabsTrigger value="active">Active ({activeRows.length})</TabsTrigger>
              <TabsTrigger value="paused">Paused ({pausedRows.length})</TabsTrigger>
              <TabsTrigger value="history">History ({historyRows.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="active">
              {renderRows(
                activeRows,
                "No active campaigns",
                "A campaign appears here after Meta confirms the campaign, ad set, creative and ad are all created and activated.",
              )}
            </TabsContent>
            <TabsContent value="paused">
              {renderRows(
                pausedRows,
                "No paused campaigns",
                "Campaigns paused by you, low balance, or a withdrawal request appear here with their reason.",
              )}
            </TabsContent>
            <TabsContent value="history">
              {renderRows(
                historyRows,
                "No campaign history",
                "Completed and failed campaign records remain available here.",
              )}
            </TabsContent>
          </Tabs>
          <div className="grid min-w-0 items-start gap-5 2xl:grid-cols-2">
            {builderOpen && (
              <div id="campaign-builder" className="min-w-0 scroll-mt-28">
                <Panel className="border-border/70 shadow-card dark:border-border/20">
                  <div className="mb-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                      <h2 className="text-lg font-semibold">Launch a traffic campaign</h2>
                      <Button variant="ghost" size="sm" onClick={() => setBuilderOpen(false)}>
                        Close
                      </Button>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Set the total lifetime budget, audience and creative. Kaliza reserves the full
                      budget, creates the campaign, ad set, creative and ad paused, then activates
                      only after all assets are confirmed.
                    </p>
                  </div>
                  <form
                    className="grid gap-4 md:grid-cols-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setFormError(null);
                      setNotice(null);
                      create.mutate();
                    }}
                  >
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="campaign-name">Campaign name</Label>
                      <Input
                        id="campaign-name"
                        required
                        minLength={3}
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Kigali weekend offer"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="campaign-budget">Total lifetime budget ({currency})</Label>
                      <Input
                        id="campaign-budget"
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="campaign-country">Audience country (ISO code)</Label>
                      <Input
                        id="campaign-country"
                        required
                        minLength={2}
                        maxLength={2}
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="age-min">Minimum age</Label>
                      <Input
                        id="age-min"
                        type="number"
                        min="18"
                        max="65"
                        value={ageMin}
                        onChange={(e) => setAgeMin(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="age-max">Maximum age</Label>
                      <Input
                        id="age-max"
                        type="number"
                        min="18"
                        max="65"
                        value={ageMax}
                        onChange={(e) => setAgeMax(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="destination">Destination website</Label>
                      <Input
                        id="destination"
                        type="url"
                        required
                        value={destinationUrl}
                        onChange={(e) => setDestinationUrl(e.target.value)}
                        placeholder="https://example.com/offer"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="creative-image">Public HTTPS image URL</Label>
                      <Input
                        id="creative-image"
                        type="url"
                        required
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="https://.../campaign-image.jpg"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="creative-headline">Ad headline (max 40 characters)</Label>
                      <Input
                        id="creative-headline"
                        required
                        maxLength={40}
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="Your offer headline"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="creative-message">Primary ad text</Label>
                      <textarea
                        id="creative-message"
                        required
                        minLength={5}
                        maxLength={4096}
                        rows={4}
                        value={primaryText}
                        onChange={(e) => setPrimaryText(e.target.value)}
                        className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        placeholder="Explain the offer and why the right customer should act."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="creative-cta">Call to action</Label>
                      <select
                        id="creative-cta"
                        value={callToAction}
                        onChange={(e) => setCallToAction(e.target.value as typeof callToAction)}
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                      >
                        <option value="LEARN_MORE">Learn more</option>
                        <option value="SHOP_NOW">Shop now</option>
                        <option value="SIGN_UP">Sign up</option>
                        <option value="BOOK_NOW">Book now</option>
                        <option value="CONTACT_US">Contact us</option>
                        <option value="GET_QUOTE">Get quote</option>
                        <option value="ORDER_NOW">Order now</option>
                        <option value="BUY_NOW">Buy now</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="special-category">Special ad category</Label>
                      <select
                        id="special-category"
                        value={specialAdCategory}
                        onChange={(e) =>
                          setSpecialAdCategory(e.target.value as typeof specialAdCategory)
                        }
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                      >
                        <option value="NONE">None</option>
                        <option value="EMPLOYMENT">Employment</option>
                        <option value="FINANCIAL_PRODUCTS_SERVICES">
                          Financial products/services
                        </option>
                        <option value="HOUSING">Housing</option>
                        <option value="ISSUES_ELECTIONS_POLITICS">
                          Social issues, elections or politics
                        </option>
                        <option value="ONLINE_GAMBLING_AND_GAMING">
                          Online gambling and gaming
                        </option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
                      <p className="max-w-xl text-xs leading-5 text-muted-foreground">
                        This builder launches standard traffic campaigns. Special-category campaigns
                        are blocked until their dedicated compliance targeting workflow is
                        implemented. The Meta connection and Page are configured centrally.
                      </p>
                      <Button type="submit" disabled={create.isPending || !config.data}>
                        {create.isPending ? (
                          <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Megaphone className="mr-2 h-4 w-4" />
                        )}{" "}
                        Create and launch
                      </Button>
                    </div>
                  </form>
                  {formError && (
                    <p
                      role="alert"
                      className="mt-4 flex items-start gap-2 text-sm text-destructive"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      {formError}
                    </p>
                  )}
                  {notice && (
                    <p role="status" className="mt-4 text-sm text-success">
                      {notice}
                    </p>
                  )}
                </Panel>
              </div>
            )}
            {campaigns.isError && (
              <p role="alert" className="text-sm text-destructive">
                Campaign data could not be loaded. Refresh to try again.
              </p>
            )}
            <details className="campaign-protection min-w-0 rounded-2xl border border-border bg-card p-5 shadow-card">
              <summary className="cursor-pointer text-base font-semibold">
                Automatic campaign protection
              </summary>
              <div className="mt-4 mb-5">
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Kaliza can pause campaigns when your own performance limits are breached. It never
                  increases budgets or starts campaigns automatically. You remain in control of
                  resuming a paused campaign.
                </p>
              </div>
              <div className="space-y-4">
                <label className="flex items-center gap-3 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={optimizerEnabled}
                    onChange={(e) => setOptimizerEnabled(e.target.checked)}
                  />{" "}
                  Enable automatic campaign protection
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={pauseNoResults}
                      onChange={(e) => setPauseNoResults(e.target.checked)}
                      className="mt-1"
                    />{" "}
                    Pause after enough clicks but too few results
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={pauseHighFrequency}
                      onChange={(e) => setPauseHighFrequency(e.target.checked)}
                      className="mt-1"
                    />{" "}
                    Pause when audience frequency is too high
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={pauseHighCost}
                      onChange={(e) => setPauseHighCost(e.target.checked)}
                      className="mt-1"
                    />{" "}
                    Pause when cost per result exceeds your limit
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={pauseDailySpend}
                      onChange={(e) => setPauseDailySpend(e.target.checked)}
                      className="mt-1"
                    />{" "}
                    Pause when daily spend reaches your limit
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1">
                    <Label>Performance lookback (days)</Label>
                    <Input
                      type="number"
                      min="1"
                      max="30"
                      value={lookbackDays}
                      onChange={(e) => setLookbackDays(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Minimum clicks before a rule acts</Label>
                    <Input
                      type="number"
                      min="1"
                      value={minClicks}
                      onChange={(e) => setMinClicks(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Minimum results for cost rule</Label>
                    <Input
                      type="number"
                      min="1"
                      value={minResults}
                      onChange={(e) => setMinResults(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Maximum frequency</Label>
                    <Input
                      type="number"
                      min="1.1"
                      step="0.1"
                      value={maxFrequency}
                      onChange={(e) => setMaxFrequency(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Maximum cost per result ({currency})</Label>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={maxCostPerResult}
                      onChange={(e) => setMaxCostPerResult(e.target.value)}
                      placeholder="Disabled unless entered"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Maximum daily spend ({currency})</Label>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={maxDailySpend}
                      onChange={(e) => setMaxDailySpend(e.target.value)}
                      placeholder="Disabled unless entered"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Cooldown between automatic pauses (hours)</Label>
                    <Input
                      type="number"
                      min="1"
                      max="168"
                      value={cooldownHours}
                      onChange={(e) => setCooldownHours(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    onClick={() => saveOptimization.mutate()}
                    disabled={saveOptimization.isPending || optimizationPolicy.isLoading}
                  >
                    {saveOptimization.isPending ? "Saving rules…" : "Save protection rules"}
                  </Button>
                </div>
              </div>
            </details>
          </div>
          <div className="min-w-0">
            <Panel className="border-border/70 dark:border-border/20">
              <div className="mb-4">
                <h2 className="text-lg font-semibold">Optimization activity</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Automatic pauses and the performance evidence that triggered them.
                </p>
              </div>
              {optimizationEvents.data?.length ? (
                <div className="divide-y divide-border/70">
                  {optimizationEvents.data.map((event) => (
                    <div
                      key={event.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium">{event.reason.replaceAll("_", " ")}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {new Date(event.created_at).toLocaleString()} · {event.action}
                        </p>
                      </div>
                      <StatusBadge
                        status={
                          event.status === "succeeded"
                            ? "active"
                            : event.status === "failed"
                              ? "failed"
                              : "pending"
                        }
                      >
                        {event.status}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={AlertTriangle}
                  title="No optimization actions yet"
                  description="When enabled rules are triggered by confirmed Meta performance data, Kaliza will record the action here."
                />
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
import { KalizaRobot } from "@/components/brand/KalizaRobot";
