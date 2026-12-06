import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  MessageSquareText,
  Megaphone,
  LineChart,
  Wallet,
  Target,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SiteFooter, SiteHeader } from "@/components/brand/SiteHeader";
import { KSymbol } from "@/components/brand/Logo";
import { calculateDeposit, formatMoney } from "@/lib/finance";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kaliza — Your business growth, intelligently managed" },
      {
        name: "description",
        content:
          "Meet your AI business-growth agent. Plan smarter marketing, manage Meta advertising, and turn opportunities into action.",
      },
      { property: "og:title", content: "Kaliza — Your business growth, intelligently managed" },
      {
        property: "og:description",
        content:
          "An AI business-growth agent for small businesses, advertising on Facebook and Instagram.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const example = calculateDeposit(1000, 0.02);

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-foreground">
      {children}
    </p>
  );
}

function Index() {
  return (
    <div className="public-home min-h-screen bg-background">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-midnight text-cloud">
        <div className="pointer-events-none absolute inset-0 glow-mint" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 md:py-28 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-cloud/15 px-3 py-1 text-xs text-cloud/75">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" /> AI business-growth agent for
              small businesses
            </span>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              Your business growth, <span className="text-mint">intelligently</span> managed.
            </h1>
            <p className="max-w-xl text-lg text-cloud/70">
              Meet your AI business-growth agent. Plan smarter marketing, manage your advertising,
              and turn business opportunities into action.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="bg-mint text-midnight hover:bg-mint/90">
                <Link to="/register">
                  Create your account <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-cloud/20 bg-transparent text-cloud hover:bg-cloud/10 hover:text-cloud"
              >
                <a href="#how">See how it works</a>
              </Button>
            </div>
            <p className="text-xs text-cloud/50">
              No Meta Business account or Ads Manager needed. Results are never guaranteed.
            </p>
          </div>
          <HeroPreview />
        </div>
      </section>

      {/* Explanation */}
      <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <div className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:items-end">
          <div className="space-y-4">
            <Eyebrow>What Kaliza is</Eyebrow>
            <h2 className="text-3xl font-bold sm:text-4xl">
              A growth partner that understands your business.
            </h2>
          </div>
          <p className="text-lg text-muted-foreground">
            You wake up asking how to get more customers. Kaliza learns your products, customers and
            goals, develops a strategy, runs your Facebook and Instagram campaigns, and explains
            every decision and every dollar in plain language.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold sm:text-4xl">
            From first conversation to running campaigns.
          </h2>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-4">
            {[
              [
                "Tell Kaliza about your business",
                "Products, prices, customers and goals. Add documents any time.",
              ],
              [
                "Fund your advertising",
                "Deposit through card. The marketing fee is shown before you pay.",
              ],
              [
                "Approve a strategy",
                "Your agent proposes campaigns, audiences and budgets, with reasons.",
              ],
              [
                "Track and improve",
                "See spend, results and next steps. Kaliza learns from each campaign.",
              ],
            ].map(([t, d], i) => (
              <li key={t} className="space-y-3 bg-card p-7">
                <span className="num font-display text-sm font-bold text-accent-foreground">
                  0{i + 1}
                </span>
                <h3 className="text-lg font-bold">{t}</h3>
                <p className="text-sm text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <Eyebrow>Core capabilities</Eyebrow>
        <h2 className="mt-3 max-w-2xl text-3xl font-bold sm:text-4xl">
          Everything growth needs, in one place.
        </h2>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [
              Building2,
              "Business understanding",
              "Persistent knowledge of your offers, pricing, audience and brand voice.",
            ],
            [
              Target,
              "Growth strategy",
              "Opportunities identified and turned into concrete marketing plans.",
            ],
            [
              Megaphone,
              "Meta advertising",
              "Campaigns on Facebook and Instagram, created and managed for you.",
            ],
            [
              LineChart,
              "Performance insight",
              "Reach, clicks, messages, leads and cost per result, explained.",
            ],
            [
              Wallet,
              "Transparent wallet",
              "Deposits, fees, allocation, spend and balance kept clearly apart.",
            ],
            [
              ShieldCheck,
              "You stay in control",
              "Approvals where needed, pause any time, withdraw unused funds.",
            ],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Building2;
            return (
              <div
                key={t as string}
                className="rounded-2xl border border-border bg-card p-6 shadow-card"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <I className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{t as string}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Advertising */}
      <section className="bg-midnight text-cloud">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-2 md:items-center md:py-28">
          <div className="space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mint">
              Advertising management
            </p>
            <h2 className="text-3xl font-bold sm:text-4xl">
              Facebook and Instagram ads, without Ads Manager.
            </h2>
            <p className="text-cloud/70">
              Campaigns run through Kaliza's own Meta advertising identity. You don't need a
              Business Manager, an ad account or a payment method on Meta.
            </p>
            <ul className="space-y-3 text-sm">
              {[
                "Objectives, audiences and creatives planned for you",
                "Budgets enforced against your net advertising allocation",
                "Every campaign, spend and result tied to your business",
              ].map((x) => (
                <li key={x} className="flex gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-mint" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-cloud/10 bg-deep-navy p-6">
            <p className="text-xs uppercase tracking-wider text-cloud/50">
              Example deposit breakdown
            </p>
            <dl className="mt-5 space-y-4 text-sm">
              <Row label="You deposit" value={formatMoney(example.grossMinor)} />
              <Row
                label={`Marketing fee (${example.feeRate * 100}%)`}
                value={`− ${formatMoney(example.feeMinor)}`}
                muted
              />
              <div className="h-px bg-cloud/10" />
              <Row
                label="Net advertising allocation"
                value={formatMoney(example.netMinor)}
                strong
              />
            </dl>
            <p className="mt-5 text-xs text-cloud/50">
              Campaigns can only spend the net allocation. Fee rate is shown before every deposit.
            </p>
          </div>
        </div>
      </section>

      {/* Agent */}
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-2 md:items-center md:py-28">
        <div className="order-2 rounded-2xl border border-border bg-card p-5 shadow-card md:order-1">
          <div className="flex items-center gap-2 border-b border-border pb-4 text-sm font-semibold">
            <KSymbol className="h-6 w-6" /> Kaliza agent
          </div>
          <div className="space-y-4 py-5 text-sm">
            <p className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-secondary px-4 py-3">
              How do I get more customers this month?
            </p>
            <div className="max-w-[90%] space-y-3 rounded-2xl rounded-bl-sm border border-border px-4 py-3">
              <p>
                Based on your profile, I suggest a local awareness campaign on Instagram plus a
                messaging campaign on Facebook.
              </p>
              <div className="rounded-xl bg-accent px-3 py-2 text-xs text-accent-foreground">
                <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                Plan ready for your approval
              </div>
            </div>
          </div>
        </div>
        <div className="order-1 space-y-5 md:order-2">
          <Eyebrow>AI business agent</Eyebrow>
          <h2 className="text-3xl font-bold sm:text-4xl">
            Not a chatbot. A manager that remembers.
          </h2>
          <p className="text-muted-foreground">
            Your agent keeps your business context between conversations, proposes strategies, plans
            campaigns, shows execution status and summarises every action it takes.
          </p>
        </div>
      </section>

      {/* Insights */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <Eyebrow>Performance and insights</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold sm:text-4xl">
            Know what you spent, and what it achieved.
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              [
                "Spend you can trust",
                "Actual Meta spend, reserved budget and remaining allocation, side by side.",
              ],
              [
                "Results in plain words",
                "Reach, clicks, messages and leads with cost per result for each campaign.",
              ],
              [
                "Next best action",
                "Recommendations grounded in your campaign history, with the reasoning shown.",
              ],
            ].map(([t, d]) => (
              <div key={t} className="border-l-2 border-mint pl-5">
                <h3 className="font-bold">{t}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Clear costs. No surprises.</h2>
          <p className="mt-4 text-muted-foreground">
            Current plan prices and the marketing-fee rate are always shown in the app before you
            pay.
          </p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            [
              "Advertising funds",
              "Deposit what you want to spend. A marketing-fee percentage is deducted and the rest becomes your ad allocation.",
              false,
            ],
            [
              "Subscription",
              "Access to your Kaliza agent, campaign management and insights, billed by plan.",
              true,
            ],
            [
              "AI credits",
              "Daily and plan allowances, with top-ups when you need more agent work.",
              false,
            ],
          ].map(([t, d, featured]) => (
            <div
              key={t as string}
              className={`flex flex-col rounded-2xl border p-7 ${featured ? "border-midnight bg-midnight text-cloud shadow-lift" : "border-border bg-card shadow-card"}`}
            >
              <h3 className="text-xl font-bold">{t as string}</h3>
              <p
                className={`mt-3 grow text-sm ${featured ? "text-cloud/70" : "text-muted-foreground"}`}
              >
                {d as string}
              </p>
              <Button
                asChild
                className={`mt-7 ${featured ? "bg-mint text-midnight hover:bg-mint/90" : ""}`}
                variant={featured ? "default" : "outline"}
              >
                <Link to="/register">Get started</Link>
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border bg-card">
        <div className="mx-auto max-w-3xl px-5 py-20 md:py-28">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Frequently asked questions</h2>
          <Accordion type="single" collapsible className="mt-10">
            {(
              [
                [
                  "Do I need a Facebook or Meta ad account?",
                  "No. Campaigns run through Kaliza's central Meta advertising account. Your campaigns and spend are tracked separately for your business.",
                ],
                [
                  "Which platforms do you advertise on?",
                  "Facebook and Instagram, through Meta. Other ad networks are not supported.",
                ],
                [
                  "How does the marketing fee work?",
                  "It's a percentage deducted from each advertising deposit. For example, with a 2% fee a $10 deposit gives you a $9.80 advertising allocation. The current rate is shown before you pay.",
                ],
                [
                  "Can I get unused money back?",
                  "Yes. You can request a withdrawal of unused advertising funds. Marketing pauses while it's reviewed, and payouts are processed manually, usually within 2–3 business days.",
                ],
                [
                  "Do you guarantee customers or sales?",
                  "No. Kaliza plans and manages your marketing carefully and reports results honestly, but advertising outcomes are never guaranteed.",
                ],
              ] as const
            ).map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left font-semibold">{q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-midnight px-8 py-14 text-center text-cloud md:py-20">
          <div className="pointer-events-none absolute inset-0 glow-mint" />
          <h2 className="relative text-3xl font-bold sm:text-4xl">
            Start growing with your own AI manager.
          </h2>
          <p className="relative mx-auto mt-4 max-w-lg text-cloud/70">
            Set up your business in minutes. Your agent starts learning from the first conversation.
          </p>
          <Button
            asChild
            size="lg"
            className="relative mt-8 bg-mint text-midnight hover:bg-mint/90"
          >
            <Link to="/register">
              Create your account <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function Row({
  label,
  value,
  muted,
  strong,
}: {
  label: string;
  value: string;
  muted?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className={muted ? "text-cloud/55" : "text-cloud/80"}>{label}</dt>
      <dd
        className={`num ${strong ? "text-lg font-bold text-mint" : muted ? "text-cloud/55" : "font-semibold"}`}
      >
        {value}
      </dd>
    </div>
  );
}

function HeroPreview() {
  return (
    <div className="relative">
      <div className="rounded-2xl border border-cloud/10 bg-deep-navy/90 p-5 shadow-lift">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-cloud/50">Today's plan</span>
          <span className="rounded-full bg-mint/15 px-2.5 py-0.5 text-xs text-mint">
            Awaiting approval
          </span>
        </div>
        <div className="mt-5 space-y-3">
          {[
            [MessageSquareText, "Messaging campaign", "Facebook · local audience"],
            [Megaphone, "Awareness campaign", "Instagram · reels & stories"],
            [LineChart, "Weekly review", "Compare creatives and audiences"],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Megaphone;
            return (
              <div
                key={t as string}
                className="flex items-center gap-3 rounded-xl border border-cloud/8 bg-midnight/60 p-3"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cloud/5 text-mint">
                  <I className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{t as string}</p>
                  <p className="truncate text-xs text-cloud/50">{d as string}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex items-end gap-1.5" aria-hidden="true">
          {[30, 42, 38, 55, 50, 68, 74, 88].map((h, i) => (
            <span
              key={i}
              className={`flex-1 rounded-t ${i === 7 ? "bg-mint" : "bg-cloud/10"}`}
              style={{ height: `${h}px` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
