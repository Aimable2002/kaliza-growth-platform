import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, BrainCircuit, CheckCircle2, LockKeyhole, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { DATA_POLICY_VERSION, TERMS_VERSION } from "@/lib/data-policy";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms and Agreements — Kaliza" },
      { name: "description", content: "Kaliza service terms and shared business intelligence data-use policy." },
      { property: "og:title", content: "Terms and Agreements — Kaliza" },
      { property: "og:description", content: "Understand how Kaliza uses eligible business workspace data and what each plan receives." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TermsPage,
});

const sections = [
  { id: "shared-intelligence", label: "Shared intelligence" },
  { id: "data-use", label: "How data is used" },
  { id: "safeguards", label: "Data safeguards" },
  { id: "plans", label: "Plan differences" },
  { id: "responsibilities", label: "Your responsibilities" },
  { id: "updates", label: "Changes and rights" },
];

function TermsPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_12%_0%,oklch(0.93_0.07_292_/_70%),transparent_38%),linear-gradient(180deg,oklch(0.985_0.012_292),var(--background)_34%)] px-4 py-6 text-foreground sm:px-7 sm:py-9">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-4">
          <Link to="/register" className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-4 py-2.5 text-sm font-medium text-muted-foreground shadow-sm transition hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to sign up
          </Link>
          <Logo />
        </header>

        <section className="relative isolate mb-8 overflow-hidden rounded-[1.75rem] border border-primary/15 bg-[linear-gradient(115deg,oklch(0.25_0.13_292),oklch(0.38_0.19_292)_62%,oklch(0.48_0.17_300))] px-6 py-8 text-white shadow-[0_22px_60px_-35px_oklch(0.35_0.2_292_/_65%)] sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border border-white/10 shadow-[0_0_0_28px_oklch(1_0_0_/_4%),0_0_0_58px_oklch(1_0_0_/_3%)]" />
          <div className="relative max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white/85">
              <BookOpen className="h-3.5 w-3.5" /> Service agreement
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Terms and Agreements</h1>
            <p className="max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
              Clear expectations for using Kaliza and participating in its shared business intelligence network.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs text-white/70">
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">Terms version {TERMS_VERSION}</span>
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">Data policy version {DATA_POLICY_VERSION}</span>
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-0 right-7 hidden h-44 w-44 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] md:flex">
            <div className="grid h-28 w-28 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
              <ShieldCheck className="h-14 w-14 text-white/80" strokeWidth={1.25} />
            </div>
          </div>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="space-y-4 lg:sticky lg:top-6">
            <nav aria-label="Terms sections" className="rounded-2xl border border-border/80 bg-card/90 p-4 shadow-sm backdrop-blur">
              <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">On this page</p>
              <div className="grid gap-1">
                {sections.map((section, index) => (
                  <a key={section.id} href={`#${section.id}`} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-accent-foreground">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-muted text-[11px] font-semibold text-foreground">{index + 1}</span>
                    {section.label}
                  </a>
                ))}
              </div>
            </nav>
            <div className="rounded-2xl border border-primary/15 bg-accent/70 p-4">
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-card text-accent-foreground">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-semibold">One shared network</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">All plans contribute eligible business data. Paid plans receive access to premium network insights.</p>
            </div>
          </aside>

          <article className="min-w-0 space-y-4">
            <section id="shared-intelligence" className="scroll-mt-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><BrainCircuit className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">01 · Participation</p>
                  <h2 className="text-xl font-semibold tracking-tight">Shared business intelligence is part of every plan</h2>
                </div>
              </div>
              <div className="space-y-3 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                <p>Kaliza operates a shared business intelligence network. By creating and using a Kaliza account, you agree that Kaliza may process eligible business workspace data from your account, whether you use a Free or Paid plan, to operate, develop and improve its intelligence systems.</p>
                <p>This arrangement applies to all plans. It is not an optional data-contribution program, a voluntary community feature or a setting that can be switched off while continuing to use the service. If you do not agree to these terms, do not create or use a Kaliza account.</p>
              </div>
            </section>

            <section id="data-use" className="scroll-mt-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><BookOpen className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">02 · Purpose</p>
                  <h2 className="text-xl font-semibold tracking-tight">What eligible data is used for</h2>
                </div>
              </div>
              <div className="space-y-3 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                <p>Eligible business data may be used to identify aggregate patterns, understand business performance, improve recommendations, discover opportunities and develop shared intelligence across participating businesses. Examples may include business category, products and offers, campaign performance, advertising metrics and business outcomes that are available to Kaliza.</p>
                <p>Kaliza aims to present network-derived insights in aggregated or de-identified form. Other businesses do not receive your raw workspace records or direct access to your account.</p>
              </div>
            </section>

            <section id="safeguards" className="scroll-mt-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><LockKeyhole className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">03 · Protection</p>
                  <h2 className="text-xl font-semibold tracking-tight">Data boundaries and safeguards</h2>
                </div>
              </div>
              <div className="space-y-3 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                <p>Shared insights are not intended to expose account credentials, authentication secrets, payment-card details, directly identifying customer records or private customer communications. Kaliza applies access controls and aggregation safeguards intended to reduce the risk of identifying an individual business or person through network outputs.</p>
                <p>The data-use arrangement does not authorize unrestricted use of personal information. Processing remains subject to applicable privacy and data-protection requirements, the purposes described here and any rights that cannot lawfully be waived.</p>
              </div>
            </section>

            <section id="plans" className="scroll-mt-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">04 · Entitlements</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">What each plan receives</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">The data participation rule is shared. Access to premium network intelligence depends on your plan.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-border bg-muted/35 p-5">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="h-2 w-2 rounded-full bg-muted-foreground" /> Free plan</div>
                  <p className="text-sm leading-6 text-muted-foreground">Eligible business data contributes under the same shared-network rules. Free-plan access does not include premium cross-business intelligence, network insights or premium opportunities.</p>
                </div>
                <div className="rounded-2xl border border-primary/25 bg-accent/45 p-5">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-accent-foreground"><span className="h-2 w-2 rounded-full bg-primary" /> Paid plans</div>
                  <p className="text-sm leading-6 text-muted-foreground">Eligible business data contributes under the same shared-network rules. Paid plans unlock premium shared insights and opportunities according to their plan entitlements.</p>
                </div>
              </div>
            </section>

            <section id="responsibilities" className="scroll-mt-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
              <div className="mb-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">05 · Account use</p>
                <h2 className="text-xl font-semibold tracking-tight">Your responsibilities</h2>
              </div>
              <p className="text-sm leading-7 text-muted-foreground sm:text-[15px]">You must have the rights and authority needed to provide business information to Kaliza. Do not upload information that you are not permitted to share or that is unnecessary for the business services you use. You remain responsible for complying with laws and obligations that apply to information you submit.</p>
            </section>

            <section id="updates" className="scroll-mt-6 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
              <div className="mb-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-foreground">06 · Updates</p>
                <h2 className="text-xl font-semibold tracking-tight">Changes and applicable rights</h2>
              </div>
              <p className="text-sm leading-7 text-muted-foreground sm:text-[15px]">Kaliza may update these terms as its services and legal obligations evolve. Material changes will be communicated through appropriate channels. Nothing in these terms removes privacy rights or other protections that apply under mandatory law.</p>
            </section>

            <section className="rounded-2xl border border-primary/20 bg-[linear-gradient(120deg,oklch(0.95_0.045_292),oklch(0.985_0.012_292))] p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-primary shadow-sm"><CheckCircle2 className="h-5 w-5" /></span>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold tracking-tight">Before you create an account</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">Both Free and Paid users participate in the shared business intelligence network through eligible business data. The difference between plans is access to the resulting premium intelligence—not whether data contributes.</p>
                  <Link to="/register" className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90">Return to account creation</Link>
                </div>
              </div>
            </section>
          </article>
        </div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5 text-xs text-muted-foreground">
          <span>Kaliza · Terms and Agreements</span>
          <Link to="/register" className="font-medium transition hover:text-foreground">Back to registration</Link>
        </footer>
      </div>
    </main>
  );
}
