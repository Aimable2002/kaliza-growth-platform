import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, Edit3, Package, Save, Target, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader } from "@/components/app/kit";
import { useActiveBusiness, businessesQuery, type Business } from "@/lib/business";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/business")({
  head: () => ({
    meta: [
      { title: "Business — Kaliza" },
      { name: "description", content: "Your business profile and the context Kaliza uses to plan growth." },
    ],
  }),
  component: BusinessPage,
});

const fields = [
  { key: "description", label: "What the business does", hint: "Describe your offer in your own words.", multiline: true },
  { key: "products", label: "Products and services", hint: "What do you sell or provide?", multiline: true },
  { key: "pricing", label: "Pricing", hint: "Prices, packages, margins or typical order value.", multiline: true },
  { key: "target_customers", label: "Target customers", hint: "Who buys from you, and where are they?", multiline: true },
  { key: "goals", label: "Growth goals", hint: "What would meaningful progress look like?", multiline: true },
  { key: "challenges", label: "Current challenges", hint: "What is getting in the way of growth?", multiline: true },
  { key: "brand_preferences", label: "Brand voice and preferences", hint: "How should your business sound and look?", multiline: true },
] as const;

type Editable = Pick<Business, "name" | "business_type" | "location" | "website" | "description" | "products" | "pricing" | "target_customers" | "goals" | "challenges" | "brand_preferences">;

function BusinessPage() {
  const { active } = useActiveBusiness();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Editable | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (active) {
      setValues({
        name: active.name, business_type: active.business_type, location: active.location, website: active.website,
        description: active.description, products: active.products, pricing: active.pricing,
        target_customers: active.target_customers, goals: active.goals, challenges: active.challenges,
        brand_preferences: active.brand_preferences,
      });
    }
  }, [active]);

  const save = useMutation({
    mutationFn: async () => {
      if (!active || !values) throw new Error("Select a business first.");
      const { error } = await supabase.from("businesses").update(values).eq("id", active.id);
      if (error) throw new Error("Your changes could not be saved. Please try again.");
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: businessesQuery.queryKey });
      setEditing(false);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    },
  });

  if (!active) return (
    <>
      <PageHeader title="Business" description="The knowledge Kaliza uses to understand and grow your business." />
      <EmptyState icon={Package} title="No business yet" description="Create your business profile to give Kaliza a starting point." action={<Button asChild><Link to="/app/onboarding">Create business</Link></Button>} />
    </>
  );

  const current = values ?? {
    name: active.name, business_type: active.business_type, location: active.location, website: active.website,
    description: active.description, products: active.products, pricing: active.pricing,
    target_customers: active.target_customers, goals: active.goals, challenges: active.challenges, brand_preferences: active.brand_preferences,
  };
  const complete = [active.description, active.products, active.pricing, active.target_customers, active.goals, active.challenges, active.brand_preferences].filter((v) => !!v?.trim()).length;
  const progress = Math.round((complete / fields.length) * 100);

  function set<K extends keyof Editable>(key: K, value: Editable[K]) {
    setValues((old) => old ? { ...old, [key]: value } : old);
  }

  return (
    <div className="space-y-8">
      <PageHeader title={active.name} description={[active.business_type, active.location].filter(Boolean).join(" · ") || "Your business knowledge"} actions={
        editing ? <><Button variant="ghost" onClick={() => { setEditing(false); setValues(null); }}><X className="h-4 w-4" /> Cancel</Button><Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save changes"}</Button></> :
        <Button variant="outline" onClick={() => { setValues(current); setEditing(true); }}><Edit3 className="h-4 w-4" /> Edit profile</Button>
      } />
      {save.error && <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{save.error.message}</p>}
      {saved && <p role="status" className="flex items-center gap-2 text-sm text-success"><Check className="h-4 w-4" /> Business profile updated.</p>}

      <section className="grid gap-8 border-y border-border/70 py-6 md:grid-cols-[minmax(0,1fr)_220px]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Business understanding</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">The more Kaliza knows, the more relevant its advice becomes.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Keep your offer, customers and goals accurate. These details are used as context for this business only, never mixed with another business you manage.</p>
        </div>
        <div className="self-center">
          <div className="flex items-baseline justify-between"><span className="text-sm font-medium">Profile coverage</span><span className="num text-2xl font-semibold">{progress}%</span></div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-mint transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{complete} of {fields.length} knowledge areas filled</p>
        </div>
      </section>

      {editing ? (
        <div className="space-y-7">
          <section className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="business-name">Business name</Label><Input id="business-name" maxLength={120} value={current.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="business-type">Business type</Label><Input id="business-type" value={current.business_type ?? ""} onChange={(e) => set("business_type", e.target.value || null)} /></div>
            <div className="space-y-2"><Label htmlFor="business-location">Location</Label><Input id="business-location" value={current.location ?? ""} onChange={(e) => set("location", e.target.value || null)} /></div>
            <div className="space-y-2"><Label htmlFor="business-website">Website</Label><Input id="business-website" type="url" value={current.website ?? ""} onChange={(e) => set("website", e.target.value || null)} /></div>
          </section>
          <div className="grid gap-7 lg:grid-cols-2">
            {fields.map((field) => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={field.key}>{field.label}</Label>
                <p className="text-xs text-muted-foreground">{field.hint}</p>
                <Textarea id={field.key} rows={4} value={current[field.key] ?? ""} onChange={(e) => set(field.key, e.target.value || null)} />
              </div>
            ))}
          </div>
          <div className="flex justify-end"><Button onClick={() => save.mutate()} disabled={save.isPending || !current.name.trim()}><Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save business knowledge"}</Button></div>
        </div>
      ) : (
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
          {fields.map((field) => {
            const value = active[field.key];
            return (
              <section key={field.key} className="border-b border-border/70 pb-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {field.key === "products" || field.key === "pricing" ? <Package className="h-4 w-4" /> : field.key === "target_customers" ? <Users className="h-4 w-4" /> : field.key === "goals" || field.key === "challenges" ? <Target className="h-4 w-4" /> : null}
                  {field.label}
                </div>
                {value ? <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{value}</p> : <p className="mt-3 text-sm italic text-muted-foreground">Not added yet. Edit your profile to add this context.</p>}
              </section>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Documents, structured knowledge extraction and learning from campaign outcomes will become available as their backend services are connected.</p>
    </div>
  );
}
