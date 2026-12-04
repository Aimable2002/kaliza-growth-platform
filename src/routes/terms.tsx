import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { DATA_POLICY_VERSION, TERMS_VERSION } from "@/lib/data-policy";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms and Agreements — Kaliza" },
      { name: "description", content: "Kaliza service terms and shared business intelligence data-use policy." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="min-h-screen bg-background px-5 py-10 text-foreground sm:px-8">
      <article className="mx-auto max-w-3xl space-y-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/register" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to sign up
          </Link>
          <Logo />
        </header>
        <div className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Service agreement</p>
          <h1 className="text-4xl font-semibold tracking-tight">Terms and Agreements</h1>
          <p className="text-sm text-muted-foreground">Terms version {TERMS_VERSION} · Data policy version {DATA_POLICY_VERSION}</p>
        </div>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">1. Shared business intelligence is part of every plan</h2>
          <p className="leading-7 text-muted-foreground">
            Kaliza operates a shared business intelligence network. By creating and using a Kaliza account, you agree that Kaliza may process eligible business workspace data from your account, whether you use a Free or Paid plan, to operate, develop and improve its intelligence systems.
          </p>
          <p className="leading-7 text-muted-foreground">
            This arrangement applies to all plans. It is not an optional data-contribution program, a voluntary community feature or a setting that can be switched off while continuing to use the service. If you do not agree to these terms, do not create or use a Kaliza account.
          </p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">2. What eligible data is used for</h2>
          <p className="leading-7 text-muted-foreground">
            Eligible business data may be used to identify aggregate patterns, understand business performance, improve recommendations, discover opportunities and develop shared intelligence across participating businesses. Examples may include business category, products and offers, campaign performance, advertising metrics and business outcomes that are available to Kaliza.
          </p>
          <p className="leading-7 text-muted-foreground">
            Kaliza aims to present network-derived insights in aggregated or de-identified form. Other businesses do not receive your raw workspace records or direct access to your account.
          </p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">3. Data boundaries and safeguards</h2>
          <p className="leading-7 text-muted-foreground">
            Shared insights are not intended to expose account credentials, authentication secrets, payment-card details, directly identifying customer records or private customer communications. Kaliza applies access controls and aggregation safeguards intended to reduce the risk of identifying an individual business or person through network outputs.
          </p>
          <p className="leading-7 text-muted-foreground">
            The data-use arrangement does not authorize unrestricted use of personal information. Processing remains subject to applicable privacy and data-protection requirements, the purposes described here and any rights that cannot lawfully be waived.
          </p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">4. What each plan receives</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border p-4">
              <h3 className="font-semibold">Free plan</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Eligible business data contributes under the same shared-network rules. Free-plan access does not include premium cross-business intelligence, network insights or premium opportunities.</p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <h3 className="font-semibold">Paid plans</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Eligible business data contributes under the same shared-network rules. Paid plans unlock premium shared insights and opportunities according to their plan entitlements.</p>
            </div>
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">5. Your responsibilities</h2>
          <p className="leading-7 text-muted-foreground">
            You must have the rights and authority needed to provide business information to Kaliza. Do not upload information that you are not permitted to share or that is unnecessary for the business services you use. You remain responsible for complying with laws and obligations that apply to information you submit.
          </p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">6. Changes and applicable rights</h2>
          <p className="leading-7 text-muted-foreground">
            Kaliza may update these terms as its services and legal obligations evolve. Material changes will be communicated through appropriate channels. Nothing in these terms removes privacy rights or other protections that apply under mandatory law.
          </p>
        </section>
        <section className="rounded-2xl bg-muted/50 p-5">
          <h2 className="font-semibold">Before you create an account</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Both Free and Paid users participate in the shared business intelligence network through eligible business data. The difference between plans is access to the resulting premium intelligence—not whether data contributes.
          </p>
          <Link to="/register" className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">Return to account creation</Link>
        </section>
      </article>
    </main>
  );
}
