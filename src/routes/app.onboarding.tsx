import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Panel } from "@/components/app/kit";
import { supabase } from "@/lib/supabase";
import { setActiveBusiness } from "@/lib/business";

export const Route = createFileRoute("/app/onboarding")({
  head: () => ({
    meta: [
      { title: "Set up your business — Kaliza" },
      { name: "description", content: "Tell Kaliza about your business so your agent can start planning." },
      { property: "og:title", content: "Set up your business — Kaliza" },
      { property: "og:description", content: "Tell Kaliza about your business so your agent can start planning." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Onboarding,
});

const steps = [
  { title: "The basics", fields: [["name", "Business name", "input", true], ["business_type", "Type of business", "input"], ["location", "Location", "input"], ["website", "Website (optional)", "input"], ["description", "Describe your business", "textarea"]] },
  { title: "What you sell", fields: [["products", "Products and services", "textarea"], ["pricing", "Pricing", "textarea"], ["target_customers", "Who are your customers?", "textarea"]] },
  { title: "Your goals", fields: [["goals", "Business goals", "textarea"], ["challenges", "Marketing challenges", "textarea"], ["brand_preferences", "Brand style and voice", "textarea"], ["initial_budget", "Planned advertising budget (USD, optional)", "number"]] },
] as const;

function Onboarding() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: async () => {
      const budget = values["initial_budget"] ? Math.round(Number(values["initial_budget"]) * 100) : null;
      const { initial_budget: _omit, ...rest } = values;
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("businesses")
        .insert({ ...rest, owner_id: u.user?.id, initial_budget_minor: budget && budget >= 0 ? budget : null })
        .select("id")
        .single();
      if (error) throw new Error("We couldn't save your business. Please try again.");
      return data.id as string;
    },
    onSuccess: async (id) => {
      setActiveBusiness(id);
      await qc.invalidateQueries({ queryKey: ["businesses"] });
      navigate({ to: "/app" });
    },
  });
  const current = steps[step]!;
  const last = step === steps.length - 1;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (last) create.mutate();
    else setStep(step + 1);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Set up your business" description="Your agent uses this to plan. You can add more later, including through conversation." />
      <div className="flex gap-2">
        {steps.map((s, i) => <span key={s.title} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-mint" : "bg-border"}`} />)}
      </div>
      <Panel title={`${step + 1}. ${current.title}`}>
        <form onSubmit={onSubmit} className="space-y-4">
          {current.fields.map(([key, label, kind, required]) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={key}>{label}</Label>
              {kind === "textarea" ? (
                <Textarea id={key} rows={3} value={values[key] ?? ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
              ) : (
                <Input id={key} type={kind === "number" ? "number" : "text"} min={kind === "number" ? 0 : undefined} step={kind === "number" ? "0.01" : undefined} required={required === true} maxLength={key === "name" ? 120 : undefined} value={values[key] ?? ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
              )}
            </div>
          ))}
          {create.error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{create.error.message}</p>}
          <div className="flex justify-between pt-2">
            <Button type="button" variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />}{last ? "Finish setup" : "Continue"}</Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
