import { createFileRoute, Link } from "@tanstack/react-router";
import { useActiveBusiness, type Business } from "@/lib/business";
import { FileText, Lightbulb, Package, Palette, Target, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel } from "@/components/app/kit";

export const Route = createFileRoute("/app/business")({
  head: () => ({
    meta: [
      { title: "Business — Kaliza" },
      { name: "description", content: "Your business profile, products, customers, goals and what Kaliza has learned." },
      { property: "og:title", content: "Business — Kaliza" },
      { property: "og:description", content: "Your business profile, products, customers, goals and what Kaliza has learned." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BusinessPage,
});

const sections: [typeof Package, string, string, (b: Business) => string | null][] = [
  [Package, "Products and services", "What you sell and at what price.", (b) => [b.products, b.pricing].filter(Boolean).join("\n\n") || null],
  [Users, "Target customers", "Who you want to reach and where.", (b) => b.target_customers],
  [Target, "Goals", "What growth means for you right now.", (b) => [b.goals, b.challenges].filter(Boolean).join("\n\n") || null],
  [Palette, "Brand", "Voice, style and marketing preferences.", (b) => b.brand_preferences],
  [FileText, "Documents", "Menus, price lists, brochures and more.", () => null],
  [Lightbulb, "Learned insights", "What Kaliza has learned from conversations and results.", () => null],
];

function BusinessPage() {
  const { active } = useActiveBusiness();
  if (!active)
    return (
      <>
        <PageHeader title="Business" description="Everything Kaliza knows about your business." />
        <Panel><EmptyState icon={Package} title="No business yet" description="Set up your business so Kaliza can learn about it." action={<Button asChild><Link to="/app/onboarding">Start setup</Link></Button>} /></Panel>
      </>
    );
  return (
    <>
      <PageHeader title={active.name} description={[active.business_type, active.location].filter(Boolean).join(" · ") || "Business profile"} />
      {active.description && <Panel title="About"><p className="whitespace-pre-line text-sm text-muted-foreground">{active.description}</p></Panel>}
      <div className="grid gap-5 md:grid-cols-2">
        {sections.map(([Icon, t, d, get]) => {
          const v = get(active);
          return (
            <Panel key={t} title={t}>
              {v ? <p className="whitespace-pre-line text-sm text-muted-foreground">{v}</p> : <EmptyState icon={Icon} title="Not added yet" description={d} />}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
