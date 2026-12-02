import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Bot, CheckCircle2, CircleHelp, Megaphone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/app/kit";
import { useActiveBusiness, walletQuery } from "@/lib/business";
import { formatMoney } from "@/lib/finance";
import { Skeleton } from "@/components/ui/skeleton";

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
  const { active, isLoading, error } = useActiveBusiness();
  const wallet = useQuery({ ...walletQuery(active?.id ?? ""), enabled: !!active });
  if (isLoading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full rounded-3xl" />
      </div>
    );
  if (error)
    return (
      <EmptyState
        icon={CircleHelp}
        title="Couldn't load your business"
        description="Refresh the page to try again."
      />
    );
  if (!active)
    return (
      <div className="mx-auto max-w-3xl py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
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
  const coverage = [
    active.description,
    active.products,
    active.pricing,
    active.target_customers,
    active.goals,
    active.challenges,
    active.brand_preferences,
  ].filter((v) => !!v?.trim()).length;

  return (
    <div className="space-y-9">
      <PageHeader
        title={active.name}
        description="Your growth workspace"
        actions={
          <Button asChild variant="outline">
            <Link to="/app/business">Business profile</Link>
          </Button>
        }
      />

      <section className="relative overflow-hidden rounded-[1.75rem] bg-midnight px-6 py-8 text-cloud sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full bg-mint/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-mint">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" /> Your growth partner
          </p>
          <h2 className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            What is the biggest thing holding back your growth?
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-6 text-cloud/65">
            Talk it through with Kaliza. Get a practical next step based on what we know about this
            business.
          </p>
          <Button asChild className="mt-6 bg-mint text-midnight hover:bg-mint/90">
            <Link to="/app/agent">
              <Bot className="h-4 w-4" /> Talk to Kaliza <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-8 md:grid-cols-[1fr_1fr]">
        <div className="border-b border-border/70 pb-6 md:border-b-0 md:border-r md:pr-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Wallet className="h-4 w-4" /> Advertising funds
          </div>
          <p className="num mt-3 font-display text-4xl font-semibold tracking-tight">{balance}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Available net allocation after fees, commitments and recorded spend.
          </p>
          <Link
            to="/app/wallet"
            className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-foreground hover:text-accent-foreground"
          >
            View wallet <ArrowUpRight className="h-4 w-4" />
          </Link>
          {wallet.isError && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              Wallet information could not be loaded.
            </p>
          )}
        </div>
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <CheckCircle2 className="h-4 w-4" /> Business context
          </div>
          <p className="num mt-3 font-display text-4xl font-semibold tracking-tight">
            {coverage}
            <span className="ml-1 text-lg text-muted-foreground">/ 7</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Core knowledge areas filled in. Keeping this accurate improves the relevance of your
            agent's guidance.
          </p>
          <Link
            to="/app/business"
            className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-foreground hover:text-accent-foreground"
          >
            Improve business profile <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="border-t border-border/70 pt-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Advertising
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">Campaign performance</h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/campaigns">
              Open campaigns <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-muted/45 p-5">
          <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">No verified campaign results to show yet.</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              When the Meta advertising connection is active and campaigns have delivered, this
              workspace will show actual spend, reach, clicks and results. Kaliza will not fill this
              area with sample numbers.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
