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
      { property: "og:title", content: "Home — Kaliza" },
      { property: "og:description", content: "Your business growth workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary dark:text-primary">
          Welcome to Kaliza
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-normal">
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
    sameCurrencyRows.reduce(
      (map, row) => map.set(row.date, (map.get(row.date) ?? 0) + Number(row.spend_minor)),
      new Map<string, number>(),
    ),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7);
  const maxDailySpend = Math.max(1, ...dailySpend.map(([, value]) => value));

  return (
    <div className="home-workspace space-y-4 sm:space-y-5">
      <section className="home-hero relative isolate overflow-hidden rounded-[1.8rem] border border-border/70 bg-gradient-to-br from-accent via-card to-accent px-6 py-7 shadow-card dark:border-border/20 dark:from-card/60 dark:via-card dark:to-card/30 sm:px-8 sm:py-8">
        <div className="relative grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_220px]">
          <div className="relative z-10 min-w-0 max-w-3xl">
            <div className="home-hero-copy min-w-0">
              <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/65 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary dark:border-border/20 dark:bg-card/40 dark:text-primary">
                <Sparkles className="h-3.5 w-3.5" /> Your AI business-growth manager
              </span>
              <p className="mt-0 sm:mt-4 text-xl font-bold tracking-normal text-foreground dark:text-primary-foreground sm:text-2xl">
                Hello {firstName}! <span aria-hidden="true">👋</span>
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-normal text-foreground dark:text-primary-foreground sm:text-3xl">
                What would you like Kaliza to do today?
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground dark:text-muted-foreground sm:text-base">
                Your growth partner is ready to help you find customers, make better marketing
                decisions and move your business forward.
              </p>
            </div>
            <Link
              to="/app/agent"
              className="mt-6 flex min-h-[58px] items-center gap-3 rounded-full border border-border bg-card/90 px-4 py-2.5 text-sm text-muted-foreground shadow-card transition hover:border-border hover:shadow-md dark:border-border/20 dark:bg-muted/60 dark:text-muted-foreground"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                Ask Kaliza anything… e.g. “Create a Meta campaign for my café”
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
                <ArrowRight className="h-5 w-5" />
              </span>
            </Link>
            <div className="home-shortcuts mt-3 grid grid-cols-2 gap-2">
              <Link
                to="/app/campaigns"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-xs font-semibold text-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-card dark:border-border/20 dark:bg-card/40 dark:text-primary"
              >
                <Megaphone className="h-4 w-4 text-primary" /> Plan a campaign
              </Link>
              <Link
                to="/app/opportunities"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-xs font-semibold text-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-card dark:border-border/20 dark:bg-card/40 dark:text-primary"
              >
                <Lightbulb className="h-4 w-4 text-primary" /> Find growth opportunities
              </Link>
              <Link
                to="/app/strategy"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-xs font-semibold text-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-card dark:border-border/20 dark:bg-card/40 dark:text-primary"
              >
                <BarChart3 className="h-4 w-4 text-primary" /> Improve my strategy
              </Link>
              <Link
                to="/app/campaigns"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-xs font-semibold text-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-card dark:border-border/20 dark:bg-card/40 dark:text-primary"
              >
                <CheckCircle2 className="h-4 w-4 text-primary" /> Check performance
              </Link>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="home-mobile-robot pointer-events-none absolute right-0 top-0 h-36 w-28 sm:h-44 sm:w-40 lg:hidden"
          >
            <KalizaRobot className="h-full w-full drop-shadow-card" />
          </div>
          <div className="relative hidden h-[230px] items-center justify-center lg:flex">
            <div
              aria-hidden="true"
              className="absolute h-48 w-48 rounded-full border border-border/80 bg-card/35 shadow-card"
            />
            <KalizaRobot className="relative z-10 h-[230px] w-[220px] drop-shadow-card" />
          </div>
        </div>
      </section>

      <section className="home-summary grid gap-3 md:grid-cols-3">
        <article className="rounded-2xl border border-border/70 bg-card p-5 shadow-card dark:border-border/20">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-primary dark:bg-card dark:text-primary">
              <BriefcaseBusiness className="h-5 w-5" />
            </span>
            Your business
          </div>
          <div className="mt-5 flex items-center gap-3">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent text-primary dark:from-card dark:to-card dark:text-primary">
              <BriefcaseBusiness className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold tracking-normal">{active.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{businessType}</p>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-[11px] font-semibold text-success dark:bg-success/50 dark:text-success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Selected business
              </span>
            </div>
          </div>
          <Link
            to="/app/business"
            className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary dark:text-primary"
          >
            View business <ArrowUpRight className="h-4 w-4" />
          </Link>
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-card to-card p-5 shadow-card dark:border-border/20 dark:from-card dark:to-card/30">
          <div className="relative flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-primary dark:bg-card dark:text-primary">
              <Wallet className="h-5 w-5" />
            </span>
            Advertising funds
          </div>
          <p className="relative mt-5 font-display text-3xl font-bold tracking-normal tabular-nums">
            {balance}
          </p>
          <p className="relative mt-1 text-sm text-muted-foreground">
            {wallet.isLoading
              ? "Loading campaign funds…"
              : wallet.isError
                ? "Campaign funds could not be loaded"
                : wallet.data?.summary.remainingMinor
                  ? "Available to fund Meta campaigns"
                  : "Add funds to run Meta campaigns"}
          </p>
          <Link
            to="/app/wallet"
            className="relative mt-4 inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-4 py-2 text-xs font-semibold text-primary hover:bg-card dark:border-border/30 dark:bg-card/40 dark:text-primary"
          >
            {wallet.data?.summary.remainingMinor ? "Manage funds" : "Deposit funds"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
          {wallet.isError && (
            <p role="alert" className="relative mt-2 text-xs text-destructive">
              Wallet information could not be loaded.
            </p>
          )}
        </article>

        <article className="rounded-2xl border border-border/70 bg-card p-5 shadow-card dark:border-border/20">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-warning/10 text-warning dark:bg-warning/10 dark:text-warning">
              <Lightbulb className="h-5 w-5" />
            </span>
            Business knowledge
          </div>
          <div className="mt-4 flex items-end gap-2">
            <p className="font-display text-3xl font-bold tracking-normal tabular-nums">
              {coverage}
              <span className="ml-1 text-lg text-muted-foreground">/ 7</span>
            </p>
            <p className="pb-1 text-xs text-muted-foreground">areas completed</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-accent dark:bg-card">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-primary"
              style={{ width: `${(coverage / 7) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Complete your business context to improve the relevance of Kaliza's guidance.
          </p>
          <Link
            to="/app/business"
            className="mt-3 inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-xs font-semibold text-primary hover:bg-accent dark:border-border/30 dark:text-primary dark:hover:bg-card/40"
          >
            Complete profile <ArrowRight className="h-4 w-4" />
          </Link>
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <article className="rounded-2xl border border-border/70 bg-card p-5 shadow-card dark:border-border/20 sm:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="flex min-w-0 items-center gap-2 text-sm sm:text-base font-bold">
              <BarChart3 className="h-5 w-5 text-primary dark:text-primary" /> Campaign performance
            </div>
            <Button asChild variant="ghost" size="sm" className="text-primary dark:text-primary">
              <Link to="/app/campaigns">
                View campaigns <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          {campaigns.isLoading ? (
            <div className="mt-5 flex min-h-40 items-center justify-center rounded-xl bg-accent/60 text-sm text-muted-foreground dark:bg-card/20">
              Loading verified Meta performance…
            </div>
          ) : campaigns.isError ? (
            <div
              role="alert"
              className="mt-5 flex min-h-40 flex-col items-center justify-center rounded-xl bg-accent/60 px-4 text-center dark:bg-card/20"
            >
              <p className="text-sm font-semibold">Campaign performance could not be loaded</p>
              <p className="mt-1 text-xs text-muted-foreground">
                No sample figures are shown in place of your campaign data.
              </p>
            </div>
          ) : sameCurrencyRows.length ? (
            <div className="mt-5 rounded-xl bg-gradient-to-b from-card/70 to-transparent p-4 dark:from-card/20">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] text-muted-foreground">Impressions</p>
                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {totalImpressions.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Clicks</p>
                  <p className="mt-1 text-xl font-bold tabular-nums">
                    {totalClicks.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Spend reported</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatMoney(totalSpendMinor, performanceCurrency)}
                  </p>
                </div>
              </div>
              {dailySpend.length > 0 && (
                <div className="mt-5">
                  <div
                    className="flex h-24 items-end gap-2"
                    role="img"
                    aria-label="Daily confirmed Meta campaign spend for the latest reported dates"
                  >
                    {dailySpend.map(([date, value]) => (
                      <div
                        key={date}
                        className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                      >
                        <div
                          className="w-full max-w-10 rounded-t-md bg-gradient-to-t from-primary to-primary"
                          style={{
                            height: String(Math.max(4, (value / maxDailySpend) * 100)) + "%",
                          }}
                        />
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(date + "T00:00:00").toLocaleDateString(undefined, {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-center text-[11px] text-muted-foreground">
                    Spend by reported date · confirmed Meta data
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 flex min-h-40 flex-col items-center justify-center rounded-xl bg-gradient-to-b from-card/70 to-transparent px-4 py-7 text-center dark:from-card/20">
              <div className="grid h-20 w-20 place-items-center rounded-full bg-accent text-primary dark:bg-card dark:text-primary">
                <BarChart3 className="h-10 w-10" />
              </div>
              <h2 className="mt-4 text-base font-bold">No verified campaign results yet</h2>
              <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                Launch a Meta campaign to start collecting real performance data. Verified results
                will appear here when available.
              </p>
              <Button asChild className="mt-4 rounded-full bg-primary px-5 hover:bg-primary">
                <Link to="/app/campaigns">
                  <Rocket className="h-4 w-4" /> Create a campaign{" "}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-border/70 bg-gradient-to-br from-card/80 via-card to-card/70 p-5 shadow-card dark:border-border/20 dark:from-card/30 dark:via-card dark:to-card/20 sm:p-6">
          <div className="flex min-w-0 items-center gap-2 text-sm sm:text-base font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-warning/10 text-warning dark:bg-warning/10 dark:text-warning">
              <Sparkles className="h-5 w-5" />
            </span>
            Recommended next steps
          </div>
          <div className="mt-4 space-y-2.5">
            <Link
              to="/app/campaigns"
              className="group flex items-center gap-3 border-b border-border/60 py-3 last:border-0 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-border/10 dark:bg-muted/40"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-primary dark:bg-card dark:text-primary">
                <Megaphone className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Launch a Meta campaign</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Turn your business goals into customer reach.
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
            <Link
              to="/app/business"
              className="group flex items-center gap-3 border-b border-border/60 py-3 last:border-0 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-border/10 dark:bg-muted/40"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-success/10 text-success dark:bg-success/10 dark:text-success">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Complete business knowledge</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Help Kaliza make more relevant decisions.
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
            <Link
              to="/app/opportunities"
              className="group flex items-center gap-3 border-b border-border/60 py-3 last:border-0 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-border/10 dark:bg-muted/40"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning dark:bg-warning/10 dark:text-warning">
                <Lightbulb className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Explore growth opportunities</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Discover possible ways to reach more customers.
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
