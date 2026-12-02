import { createFileRoute } from "@tanstack/react-router";
import { AppIcon, KSymbol, Logo, Wordmark } from "@/components/brand/Logo";
import { SiteFooter, SiteHeader } from "@/components/brand/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/app/kit";

export const Route = createFileRoute("/brand")({
  head: () => ({
    meta: [
      { title: "Brand identity — Kaliza" },
      {
        name: "description",
        content: "Kaliza logo system, colors, typography and interface components.",
      },
      { property: "og:title", content: "Brand identity — Kaliza" },
      {
        property: "og:description",
        content: "Kaliza logo system, colors, typography and interface components.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BrandPage,
});

const palette = [
  ["Midnight Navy", "#101C2C", "bg-midnight text-cloud"],
  ["Deep Navy", "#17283B", "bg-deep-navy text-cloud"],
  ["Growth Mint", "#42D6B0", "bg-mint text-midnight"],
  ["Cloud White", "#F4F7FA", "bg-cloud text-midnight border border-border"],
  ["Slate", "#718096", "bg-slate-brand text-cloud"],
] as const;

function Tile({
  label,
  dark,
  children,
}: {
  label: string;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <figure className="space-y-2">
      <div
        className={`grid h-40 place-items-center rounded-2xl border ${dark ? "border-midnight bg-midnight" : "border-border bg-card"}`}
      >
        {children}
      </div>
      <figcaption className="text-sm text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

function BrandPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-20 px-5 py-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-foreground">
            Brand identity
          </p>
          <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">The Kaliza system</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            The K symbol pairs a steady stem with an upper arm that rises as an arrow: direction and
            growth, built on a solid foundation.
          </p>
        </div>

        <section className="space-y-6">
          <h2 className="text-2xl font-bold">Logo system</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Primary wordmark">
              <Wordmark className="text-4xl" />
            </Tile>
            <Tile label="K symbol">
              <KSymbol className="h-20 w-20" />
            </Tile>
            <Tile label="Horizontal logo">
              <Logo className="scale-150" />
            </Tile>
            <Tile label="App icon">
              <AppIcon className="h-20 w-20 rounded-[1.4rem]" />
            </Tile>
            <Tile label="Light background">
              <Logo className="scale-150" tone="light" />
            </Tile>
            <Tile label="Dark background" dark>
              <Logo className="scale-150" tone="dark" />
            </Tile>
            <Tile label="Monochrome">
              <span className="text-midnight">
                <Logo className="scale-150" tone="mono" />
              </span>
            </Tile>
            <Tile label="Monochrome reversed" dark>
              <span className="text-cloud">
                <Logo className="scale-150" tone="mono" />
              </span>
            </Tile>
          </div>
        </section>

        <section className="space-y-6">
          <h2 className="text-2xl font-bold">Color</h2>
          <div className="grid gap-4 sm:grid-cols-5">
            {palette.map(([n, hex, cls]) => (
              <div key={n} className={`flex h-36 flex-col justify-end rounded-2xl p-4 ${cls}`}>
                <p className="font-semibold">{n}</p>
                <p className="num text-xs opacity-75">{hex}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Mint is an accent: key actions, positive status and the single highlight in a chart.
            Navy carries the structure.
          </p>
        </section>

        <section className="grid gap-10 md:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Typography</h2>
            <p className="font-display text-5xl font-extrabold tracking-tight">Manrope</p>
            <p className="text-sm text-muted-foreground">Headings · 600–800</p>
            <p className="text-3xl">Inter</p>
            <p className="text-sm text-muted-foreground">Interface and body · 400–600</p>
            <p className="num font-display text-3xl font-bold">$1,284.50 · 3.42%</p>
            <p className="text-sm text-muted-foreground">
              Figures use tabular numbers so columns align.
            </p>
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Components</h2>
            <div className="flex flex-wrap gap-3">
              <Button>Primary</Button>
              <Button className="bg-mint text-midnight hover:bg-mint/90">Accent</Button>
              <Button variant="outline">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
            </div>
            <Input placeholder="Business name" aria-label="Example input" />
            <div className="flex flex-wrap gap-2">
              <StatusBadge status="active">Active</StatusBadge>
              <StatusBadge status="paused">Paused</StatusBadge>
              <StatusBadge status="failed">Failed</StatusBadge>
              <StatusBadge status="pending">Pending</StatusBadge>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
