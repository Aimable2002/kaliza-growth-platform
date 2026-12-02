import { createFileRoute } from "@tanstack/react-router";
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

const sections = [
  [Package, "Products and services", "What you sell and at what price."],
  [Users, "Target customers", "Who you want to reach and where."],
  [Target, "Goals", "What growth means for you right now."],
  [Palette, "Brand", "Voice, style and marketing preferences."],
  [FileText, "Documents", "Menus, price lists, brochures and more."],
  [Lightbulb, "Learned insights", "What Kaliza has learned from conversations and results."],
] as const;

function BusinessPage() {
  return (
    <>
      <PageHeader title="Business" description="Everything Kaliza knows about your business." actions={<Button>Start onboarding</Button>} />
      <div className="grid gap-5 md:grid-cols-2">
        {sections.map(([Icon, t, d]) => (
          <Panel key={t} title={t}>
            <EmptyState icon={Icon} title="Not added yet" description={d} />
          </Panel>
        ))}
      </div>
    </>
  );
}
