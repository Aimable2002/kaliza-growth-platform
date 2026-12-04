import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listBusinessCampaigns } from "@/lib/campaigns.functions";
import { supabase } from "@/lib/supabase";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  CheckCircle2,
  Lightbulb,
  Megaphone,
  Rocket,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/app/kit";
import { useActiveBusiness, walletQuery } from "@/lib/business";

type HomeCampaign = {
  currency: string;
  campaign_performance?: Array<{
    date: string;
    impressions: number;
    clicks: number;
    spend_minor: number;
  }>;
};
import { formatMoney } from "@/lib/finance";
import { Skeleton } from "@/components/ui/skeleton";
import { KalizaRobot } from "@/components/brand/KalizaRobot";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Home — Kaliza" },
      { name: "description", content: "Your business growth workspace." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { user } = useRouteContext({ from: "/app" });
  const firstName = user.name.trim().split(/\s+/)[0] || user.email.split("@")[0] || "there";
  const { active, isLoading, error } = useActiveBusiness();
  const wallet = useQuery({ ...walletQuery(active?.id ?? ""), enabled: !!active });
  const campaigns = useQuery({
    queryKey: ["business-campaigns", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session || !active) throw new Error("Sign in and select a business.");
      return (await listBusinessCampaigns({
        data: { accessToken: session.session.access_token, businessId: active.id },
      })) as HomeCampaign[];
    },
  });

  if (isLoading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full rounded-[1.75rem]" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    );

  if (error)
    return (
      <EmptyState
        icon={BriefcaseBusiness}
        title="Couldn't load your business"
        description="Refresh the page to try again."
      />
    );

  if (!active)
    return (
      <div className="mx-auto max-w-3xl py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700 dark:text-violet-300">
          Welcome to Kaliza
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
          Let's get your business moving.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
          Start with a short conversation about what you do. Kaliza will use that context to help
          you decide where to focus your growth efforts.
        </p>
        <Button asChild className="mt-7">
          <Link to="/app/onboarding">
            Introduce your business <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    );

  const balance = wallet.data ? formatMoney(wallet.data.summary.remainingMinor) : "—";
  const coverageItems = [
    active.description,
    active.products,
    active.pricing,
    active.target_customers,
    active.goals,
    active.challenges,
    active.brand_preferences,
  ];
  const coverage = coverageItems.filter((value) => !!value?.trim()).length;
  const businessType = active.business_type?.trim() || "Business profile";
  const performanceRows = (campaigns.data ?? []).flatMap((campaign) =>
    (campaign.campaign_performance ?? []).map((row) => ({ ...row, currency: campaign.currency })),
  );
  const performanceCurrency = performanceRows[0]?.currency ?? "USD";
  const sameCurrencyRows = performanceRows.filter((row) => row.currency === performanceCurrency);
  const totalImpressions = sameCurrencyRows.reduce((sum, row) => sum + Number(row.impressions), 0);
  const totalClicks = sameCurrencyRows.reduce((sum, row) => sum + Number(row.clicks), 0);
  const totalSpendMinor = sameCurrencyRows.reduce((sum, row) => sum + Number(row.spend_minor), 0);
  const dailySpend = Array.from(
    sameCurrencyRows.reduce((map, row) => map.set(row.date, (map.get(row.date) ?? 0) + Number(row.spend_minor)), new Map<string, number>()),
  ).sort(([a], [b]) => a.localeCompare(b)).slice(-7);
  const maxDailySpend = Math.max(1, ...dailySpend.map(([, value]) => value));

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[1.8rem] border border-violet-200/70 bg-gradient-to-br from-[#f1eaff] via-[#f9f7ff] to-[#e9e2ff] px-6 py-7 shadow-[0_18px_55px_-38px_rgba(91,33,182,0.5)] dark:border-violet-400/20 dark:from-violet-950/60 dark:via-card dark:to-fuchsia-950/30 sm:px-8 sm:py-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-violet-300/35 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-[28%] h-64 w-64 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_220px]">
          <div className="relative z-10 max-w-3xl">
            <div className="max-w-[74%] sm:max-w-[78%] lg:max-w-none">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-200/80 bg-white/65 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-800 dark:border-violet-300/20 dark:bg-violet-950/40 dark:text-violet-200">
              <Sparkles className="h-3.5 w-3.5" /> Your AI business-growth manager
            </span>
            <p className="mt-4 text-xl font-bold tracking-tight text-[#17133d] dark:text-white sm:text-2xl">
              Hello {firstName}! <span aria-hidden="true">👋</span>
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#17133d] dark:text-white sm:text-[2.55rem]">
              What would you like Kaliza to do today?
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#514b78] dark:text-slate-300 sm:text-base">
              Your growth partner is ready to help you find customers, make better marketing
              decisions and move your business forward.
            </p>
            </div>
            <Link
              to="/app/agent"
              className="mt-6 flex min-h-[58px] items-center gap-3 rounded-full border border-violet-200 bg-white/90 px-4 py-2.5 text-sm text-slate-500 shadow-[0_5px_20px_-12px_rgba(76,29,149,0.45)] transition hover:border-violet-400 hover:shadow-md dark:border-violet-300/20 dark:bg-slate-950/60 dark:text-slate-300"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-violet-600" />
              <span className="min-w-0 flex-1 truncate">Ask Kaliza anything… e.g. “Create a Meta campaign for my café”</span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-700 text-white shadow-sm">
                <ArrowRight className="h-5 w-5" />
              </span>
            </Link>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/app/campaigns" className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-xs font-semibold text-violet-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-white dark:border-violet-300/20 dark:bg-violet-950/40 dark:text-violet-100">
                <Megaphone className="h-4 w-4 text-violet-600" /> Plan a campaign
              </Link>
              <Link to="/app/opportunities" className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-xs font-semibold text-violet-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-white dark:border-violet-300/20 dark:bg-violet-950/40 dark:text-violet-100">
                <Lightbulb className="h-4 w-4 text-violet-600" /> Find growth opportunities
              </Link>
              <Link to="/app/strategy" className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-xs font-semibold text-violet-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-white dark:border-violet-300/20 dark:bg-violet-950/40 dark:text-violet-100">
                <BarChart3 className="h-4 w-4 text-violet-600" /> Improve my strategy
              </Link>
              <Link to="/app/campaigns" className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-xs font-semibold text-violet-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-white dark:border-violet-300/20 dark:bg-violet-950/40 dark:text-violet-100">
                <CheckCircle2 className="h-4 w-4 text-violet-600" /> Check performance
              </Link>
            </div>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute right-1 top-2 h-36 w-32 sm:right-4 sm:top-4 sm:h-44 sm:w-40 lg:hidden">
            <KalizaRobot className="h-full w-full drop-shadow-[0_12px_18px_rgba(76,29,149,0.18)]" />
          </div>
          <div className="relative hidden h-[230px] items-center justify-center lg:flex">
            <div aria-hidden="true" className="absolute h-48 w-48 rounded-full border border-white/80 bg-white/35 shadow-[inset_0_0_45px_rgba(139,92,246,0.14)]" />
            <KalizaRobot className="relative z-10 h-[230px] w-[220px] drop-shadow-[0_18px_22px_rgba(76,29,149,0.18)]" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border border-violet-200/70 bg-card p-5 shadow-[0_14px_40px_-32px_rgba(76,29,149,0.5)] dark:border-violet-400/20">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><BriefcaseBusiness className="h-5 w-5" /></span>
            Your business
          </div>
          <div className="mt-5 flex items-center gap-3">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-700 dark:from-violet-950 dark:to-fuchsia-950 dark:text-violet-200">
              <BriefcaseBusiness className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold tracking-tight">{active.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{businessType}</p>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Selected business
              </span>
            </div>
          </div>
          <Link to="/app/business" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-violet-700 hover:text-violet-900 dark:text-violet-300">
            View business <ArrowUpRight className="h-4 w-4" />
          </Link>
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-violet-200/70 bg-gradient-to-br from-white to-violet-50 p-5 shadow-[0_14px_40px_-32px_rgba(76,29,149,0.5)] dark:border-violet-400/20 dark:from-card dark:to-violet-950/30">
          <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-violet-200/50 blur-2xl dark:bg-violet-600/10" />
          <div className="relative flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><Wallet className="h-5 w-5" /></span>
            Advertising funds
          </div>
          <p className="relative mt-5 font-display text-3xl font-bold tracking-tight tabular-nums">{balance}</p>
          <p className="relative mt-1 text-sm text-muted-foreground">
            {wallet.isLoading ? "Loading campaign funds…" : wallet.isError ? "Campaign funds could not be loaded" : wallet.data?.summary.remainingMinor ? "Available to fund Meta campaigns" : "Add funds to run Meta campaigns"}
          </p>
          <Link to="/app/wallet" className="relative mt-4 inline-flex items-center gap-1 rounded-full border border-violet-300 bg-white/80 px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-white dark:border-violet-400/30 dark:bg-violet-950/40 dark:text-violet-200">
            {wallet.data?.summary.remainingMinor ? "Manage funds" : "Deposit funds"} <ArrowRight className="h-4 w-4" />
          </Link>
          {wallet.isError && <p role="alert" className="relative mt-2 text-xs text-destructive">Wallet information could not be loaded.</p>}
        </article>

        <article className="rounded-2xl border border-violet-200/70 bg-card p-5 shadow-[0_14px_40px_-32px_rgba(76,29,149,0.5)] dark:border-violet-400/20">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"><Lightbulb className="h-5 w-5" /></span>
            Business knowledge
          </div>
          <div className="mt-4 flex items-end gap-2">
            <p className="font-display text-3xl font-bold tracking-tight tabular-nums">{coverage}<span className="ml-1 text-lg text-muted-foreground">/ 7</span></p>
            <p className="pb-1 text-xs text-muted-foreground">areas completed</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100 dark:bg-violet-950">
            <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500" style={{ width: `${(coverage / 7) * 100}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Complete your business context to improve the relevance of Kaliza's guidance.</p>
          <Link to="/app/business" className="mt-3 inline-flex items-center gap-1 rounded-full border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-400/30 dark:text-violet-200 dark:hover:bg-violet-950/40">
            Complete profile <ArrowRight className="h-4 w-4" />
          </Link>
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <article className="rounded-2xl border border-violet-200/70 bg-card p-5 shadow-[0_14px_40px_-32px_rgba(76,29,149,0.5)] dark:border-violet-400/20 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-base font-bold">
              <BarChart3 className="h-5 w-5 text-violet-700 dark:text-violet-300" /> Campaign performance
            </div>
            <Button asChild variant="ghost" size="sm" className="text-violet-700 dark:text-violet-300">
              <Link to="/app/campaigns">View campaigns <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
          {campaigns.isLoading ? (
            <div className="mt-5 flex min-h-52 items-center justify-center rounded-xl bg-violet-50/60 text-sm text-muted-foreground dark:bg-violet-950/20">
              Loading verified Meta performance…
            </div>
          ) : campaigns.isError ? (
            <div role="alert" className="mt-5 flex min-h-52 flex-col items-center justify-center rounded-xl bg-violet-50/60 px-4 text-center dark:bg-violet-950/20">
              <p className="text-sm font-semibold">Campaign performance could not be loaded</p>
              <p className="mt-1 text-xs text-muted-foreground">No sample figures are shown in place of your campaign data.</p>
            </div>
          ) : sameCurrencyRows.length ? (
            <div className="mt-5 rounded-xl bg-gradient-to-b from-violet-50/70 to-transparent p-4 dark:from-violet-950/20">
              <div className="grid grid-cols-3 gap-3">
                <div><p className="text-[11px] text-muted-foreground">Impressions</p><p className="mt-1 text-xl font-bold tabular-nums">{totalImpressions.toLocaleString()}</p></div>
                <div><p className="text-[11px] text-muted-foreground">Clicks</p><p className="mt-1 text-xl font-bold tabular-nums">{totalClicks.toLocaleString()}</p></div>
                <div><p className="text-[11px] text-muted-foreground">Spend reported</p><p className="mt-1 text-lg font-bold tabular-nums">{formatMoney(totalSpendMinor, performanceCurrency)}</p></div>
              </div>
              {dailySpend.length > 0 && (
                <div className="mt-5">
                  <div className="flex h-24 items-end gap-2" role="img" aria-label="Daily confirmed Meta campaign spend for the latest reported dates">
                    {dailySpend.map(([date, value]) => (
                      <div key={date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                        <div className="w-full max-w-10 rounded-t-md bg-gradient-to-t from-violet-700 to-violet-400" style={{ height: String(Math.max(4, (value / maxDailySpend) * 100)) + "%" }} />
                        <span className="text-[9px] text-muted-foreground">{new Date(date + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-center text-[11px] text-muted-foreground">Spend by reported date · confirmed Meta data</p>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 flex min-h-52 flex-col items-center justify-center rounded-xl bg-gradient-to-b from-violet-50/70 to-transparent px-4 py-7 text-center dark:from-violet-950/20">
              <div className="grid h-20 w-20 place-items-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-300">
                <BarChart3 className="h-10 w-10" />
              </div>
              <h2 className="mt-4 text-base font-bold">No verified campaign results yet</h2>
              <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                Launch a Meta campaign to start collecting real performance data. Verified results will appear here when available.
              </p>
              <Button asChild className="mt-4 rounded-full bg-violet-700 px-5 hover:bg-violet-800">
                <Link to="/app/campaigns"><Rocket className="h-4 w-4" /> Create a campaign <ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </div>
          )}

            <h2 className="mt-4 text-base font-bold">No verified campaign results yet</h2>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              Launch a Meta campaign to start collecting real performance data. Verified results will appear here when available.
            </p>
            <Button asChild className="mt-4 rounded-full bg-violet-700 px-5 hover:bg-violet-800">
              <Link to="/app/campaigns"><Rocket className="h-4 w-4" /> Create a campaign <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
        </article>

        <article className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-white to-fuchsia-50/70 p-5 shadow-[0_14px_40px_-32px_rgba(76,29,149,0.5)] dark:border-violet-400/20 dark:from-violet-950/30 dark:via-card dark:to-fuchsia-950/20 sm:p-6">
          <div className="flex items-center gap-2 text-base font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"><Sparkles className="h-5 w-5" /></span>
            Recommended next steps
          </div>
          <div className="mt-4 space-y-2.5">
            <Link to="/app/campaigns" className="group flex items-center gap-3 rounded-xl border border-white/90 bg-white/85 p-3 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-white/10 dark:bg-slate-950/40">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><Megaphone className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Launch a Meta campaign</span><span className="mt-0.5 block text-xs text-muted-foreground">Turn your business goals into customer reach.</span></span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
            <Link to="/app/business" className="group flex items-center gap-3 rounded-xl border border-white/90 bg-white/85 p-3 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-white/10 dark:bg-slate-950/40">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><CheckCircle2 className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Complete business knowledge</span><span className="mt-0.5 block text-xs text-muted-foreground">Help Kaliza make more relevant decisions.</span></span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
            <Link to="/app/opportunities" className="group flex items-center gap-3 rounded-xl border border-white/90 bg-white/85 p-3 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-white/10 dark:bg-slate-950/40">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"><Lightbulb className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Explore growth opportunities</span><span className="mt-0.5 block text-xs text-muted-foreground">Discover possible ways to reach more customers.</span></span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
