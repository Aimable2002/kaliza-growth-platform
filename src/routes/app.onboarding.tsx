import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, SkipForward, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";
import { setActiveBusiness, businessesQuery } from "@/lib/business";
import { seedBusinessKnowledge } from "@/lib/onboarding-memory.functions";
import { toMinorUnits } from "@/lib/finance";

export const Route = createFileRoute("/app/onboarding")({
  head: () => ({
    meta: [
      { title: "Meet your business — Kaliza" },
      {
        name: "description",
        content: "A short conversation to give your growth agent the right business context.",
      },
    ],
  }),
  component: Onboarding,
});

const questions = [
  {
    key: "name",
    title: "First, what do you call your business?",
    prompt: "I'll use this name when we work on your growth.",
    placeholder: "Business name",
    required: true,
  },
  {
    key: "business_type",
    title: "What kind of business is it?",
    prompt: "For example, restaurant, retail shop, professional service or technology company.",
    placeholder: "Type of business",
  },
  {
    key: "location",
    title: "Where do you operate?",
    prompt: "A city, neighbourhood or service area is enough.",
    placeholder: "City or service area",
  },
  {
    key: "description",
    title: "Tell me what the business does.",
    prompt: "What do you offer, and what makes it useful or different?",
    placeholder: "We help customers by…",
    multiline: true,
  },
  {
    key: "products",
    title: "What do you sell?",
    prompt: "List your main products or services. You can add more detail later.",
    placeholder: "Products and services",
    multiline: true,
  },
  {
    key: "pricing",
    title: "How do you price your offer?",
    prompt: "Share typical prices, packages or a rough range if you know it.",
    placeholder: "Pricing and packages",
    multiline: true,
  },
  {
    key: "target_customers",
    title: "Who do you most want to reach?",
    prompt: "Think about the people or businesses most likely to buy.",
    placeholder: "My ideal customers are…",
    multiline: true,
  },
  {
    key: "goals",
    title: "What would you like to achieve next?",
    prompt: "A practical goal helps me recommend the right growth activities.",
    placeholder: "My main goal is…",
    multiline: true,
  },
  {
    key: "challenges",
    title: "What's making growth difficult right now?",
    prompt: "Tell me the biggest obstacle, even if it is still unclear.",
    placeholder: "The main challenge is…",
    multiline: true,
  },
  {
    key: "brand_preferences",
    title: "How should your brand come across?",
    prompt: "Describe the tone, style or values you want customers to feel.",
    placeholder: "Our brand should feel…",
    multiline: true,
  },
  {
    key: "website",
    title: "Do you have a business website?",
    prompt: "Optional. You can skip this and add it later.",
    placeholder: "https://example.com",
  },
  {
    key: "initial_budget",
    title: "Do you have an advertising budget in mind?",
    prompt: "Optional. This is only a starting estimate, not a payment or commitment.",
    placeholder: "Amount",
  },
] as const;

type Values = Record<string, string>;

function Onboarding() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({});
  const [draftUserId, setDraftUserId] = useState<string | null>(null);
  const [currency, setCurrency] = useState("platform currency");
  const [currencyPrecision, setCurrencyPrecision] = useState<number | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );

  useEffect(() => {
    let cancelled = false;
    async function loadDraft() {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!userId) {
        if (!cancelled) setDraftLoaded(true);
        return;
      }
      const [{ data: draft }, { data: platformConfig }] = await Promise.all([
        supabase
          .from("business_onboarding_drafts")
          .select("profile,current_step")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("platform_config")
          .select("currency,currency_precision")
          .eq("id", true)
          .single(),
      ]);
      if (!cancelled) {
        setDraftUserId(userId);
        if (platformConfig) {
          setCurrency(String(platformConfig.currency));
          setCurrencyPrecision(Number(platformConfig.currency_precision));
        }
        if (draft) {
          setValues((draft.profile ?? {}) as unknown as Values);
          setStep(Math.min(Math.max(0, Number(draft.current_step) || 0), questions.length - 1));
        }
        setDraftLoaded(true);
      }
    }
    void loadDraft();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!draftLoaded || !draftUserId) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setDraftSaveState("saving");
      const { error } = await supabase.from("business_onboarding_drafts").upsert(
        {
          user_id: draftUserId,
          profile: values,
          current_step: step,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (!cancelled) setDraftSaveState(error ? "error" : "saved");
    }, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draftLoaded, draftUserId, step, values]);

  const current = questions[step]!;
  const last = step === questions.length - 1;

  const create = useMutation({
    mutationFn: async () => {
      if (!values["name"]?.trim()) throw new Error("Add your business name to continue.");
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Your session has expired. Sign in again.");
      const { initial_budget, ...profile } = values;
      let budget: number | null = null;
      if (initial_budget?.trim()) {
        const precision = currencyPrecision;
        if (precision === null || !Number.isInteger(precision) || precision < 0 || precision > 4)
          throw new Error("The platform currency settings are unavailable. Try again later.");
        const amount = Number(initial_budget);
        budget = toMinorUnits(amount, precision);
        if (!Number.isSafeInteger(budget))
          throw new Error("Enter a valid advertising budget.");
      }
      const { data, error } = await supabase
        .from("businesses")
        .insert({
          ...profile,
          initial_budget_minor: budget,
          initial_budget_currency: budget === null ? null : currency,
          owner_id: user.user.id,
        })
        .select("id")
        .single();
      if (error) throw new Error("We couldn't save your business. Please try again.");
      const { data: session } = await supabase.auth.getSession();
      if (session.session) {
        try {
          await seedBusinessKnowledge({
            data: { accessToken: session.session.access_token, businessId: data.id, profile },
          });
        } catch (memoryError) {
          console.error("Business onboarding knowledge seeding failed", memoryError);
        }
      }
      await supabase.from("business_onboarding_drafts").delete().eq("user_id", user.user.id);
      return data.id as string;
    },
    onSuccess: async (id) => {
      setActiveBusiness(id);
      await qc.invalidateQueries({ queryKey: businessesQuery.queryKey });
      navigate({ to: "/app/agent" });
    },
  });

  function advance(e?: FormEvent) {
    e?.preventDefault();
    if ("required" in current && current.required && !values[current.key]?.trim()) return;
    if (last) create.mutate();
    else setStep((value) => Math.min(value + 1, questions.length - 1));
  }

  function skip() {
    if (last) create.mutate();
    else setStep((value) => Math.min(value + 1, questions.length - 1));
  }

  if (!draftLoaded) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-2xl items-center justify-center py-8">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Restoring your business setup…
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-2xl flex-col justify-center py-8">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-midnight">
            <Sparkles className="h-4 w-4 text-mint" />
          </span>{" "}
          Let's talk about your business
        </div>
        <span className="num text-xs text-muted-foreground">
          {step + 1} / {questions.length}
        </span>
      </div>
      <div className="mb-8 h-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-mint transition-all duration-300"
          style={{ width: `${((step + 1) / questions.length) * 100}%` }}
        />
      </div>

      <div className="space-y-5">
        <div
          aria-live="polite"
          className="max-h-[min(38dvh,360px)] space-y-4 overflow-y-auto pr-1"
        >
          {questions.slice(0, step).map((question) => (
            <div key={question.key} className="space-y-2">
              <div className="flex items-start gap-3">
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-midnight">
                  <Sparkles className="h-3.5 w-3.5 text-mint" />
                </span>
                <div className="max-w-xl rounded-2xl rounded-tl-sm bg-muted/70 px-4 py-3">
                  <p className="text-sm font-medium">{question.title}</p>
                </div>
              </div>
              <div className="flex justify-end pl-10">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-midnight px-4 py-3 text-sm leading-6 text-cloud">
                  {values[question.key]?.trim() || "I'll fill this in later."}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-3">
          <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-midnight">
            <Sparkles className="h-4 w-4 text-mint" />
          </span>
          <div className="max-w-xl rounded-2xl rounded-tl-sm bg-muted/70 px-5 py-4">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{current.title}</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{current.prompt}</p>
          </div>
        </div>

        <form onSubmit={advance} className="space-y-4 pl-12">
          {"multiline" in current && current.multiline ? (
            <Textarea
              autoFocus
              rows={5}
              placeholder={current.placeholder}
              value={values[current.key] ?? ""}
              onChange={(e) => setValues((old) => ({ ...old, [current.key]: e.target.value }))}
            />
          ) : (
            <Input
              autoFocus
              type={
                current.key === "website"
                  ? "url"
                  : current.key === "initial_budget"
                    ? "number"
                    : "text"
              }
              required={"required" in current && current.required === true}
              min={current.key === "initial_budget" ? 0 : undefined}
              step={
                current.key === "initial_budget" && currencyPrecision !== null
                  ? 10 ** -currencyPrecision
                  : undefined
              }
              placeholder={
                current.key === "initial_budget" ? `Amount in ${currency}` : current.placeholder
              }
              value={values[current.key] ?? ""}
              onChange={(e) => setValues((old) => ({ ...old, [current.key]: e.target.value }))}
            />
          )}
          {create.error && (
            <p role="alert" className="text-sm text-destructive">
              {create.error.message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                step === 0 ? navigate({ to: "/app" }) : setStep((value) => value - 1)
              }
              disabled={create.isPending}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {!("required" in current && current.required === true) && (
                <Button type="button" variant="ghost" onClick={skip} disabled={create.isPending}>
                  <SkipForward className="h-4 w-4" /> Skip
                </Button>
              )}
              {values["name"]?.trim() && !last && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => create.mutate()}
                  disabled={create.isPending}
                >
                  Start with what I have
                </Button>
              )}
              <Button
                type="submit"
                disabled={
                  create.isPending ||
                  ("required" in current &&
                    current.required === true &&
                    !values[current.key]?.trim())
                }
              >
                {create.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : last ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                {create.isPending ? "Saving…" : last ? "Finish setup" : "Continue"}
              </Button>
            </div>
          </div>
        </form>
        <p className="pl-12 text-xs text-muted-foreground">
          Skip anything or start with what you have. Kaliza can learn the rest with you as you work.
          {draftSaveState === "saving" && " Saving your progress…"}
          {draftSaveState === "saved" && " Progress saved."}
          {draftSaveState === "error" && " Progress could not be saved yet; keep this page open and try again."}
        </p>
      </div>
    </div>
  );
}
