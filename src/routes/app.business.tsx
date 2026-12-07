import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Brain,
  BriefcaseBusiness,
  MapPin,
  Check,
  Edit3,
  FileText,
  Package,
  RefreshCw,
  Save,
  Target,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader, StatusBadge } from "@/components/app/kit";
import { useActiveBusiness, businessesQuery, type Business } from "@/lib/business";
import { supabase } from "@/lib/supabase";
import { retryBusinessArtifact } from "@/lib/artifacts.functions";
import { reviewBusinessKnowledge } from "@/lib/business-memory.functions";

export const Route = createFileRoute("/app/business")({
  head: () => ({
    meta: [
      { title: "Business — Kaliza" },
      {
        name: "description",
        content: "Your business profile and the context Kaliza uses to plan growth.",
      },
    ],
  }),
  component: BusinessPage,
});

const fields = [
  {
    key: "description",
    label: "What the business does",
    hint: "Describe your offer in your own words.",
    multiline: true,
  },
  {
    key: "products",
    label: "Products and services",
    hint: "What do you sell or provide?",
    multiline: true,
  },
  {
    key: "pricing",
    label: "Pricing",
    hint: "Prices, packages, margins or typical order value.",
    multiline: true,
  },
  {
    key: "target_customers",
    label: "Target customers",
    hint: "Who buys from you, and where are they?",
    multiline: true,
  },
  {
    key: "goals",
    label: "Growth goals",
    hint: "What would meaningful progress look like?",
    multiline: true,
  },
  {
    key: "challenges",
    label: "Current challenges",
    hint: "What is getting in the way of growth?",
    multiline: true,
  },
  {
    key: "brand_preferences",
    label: "Brand voice and preferences",
    hint: "How should your business sound and look?",
    multiline: true,
  },
] as const;

type Editable = Pick<
  Business,
  | "name"
  | "business_type"
  | "location"
  | "website"
  | "description"
  | "products"
  | "pricing"
  | "target_customers"
  | "goals"
  | "challenges"
  | "brand_preferences"
>;

function BusinessPage() {
  const { active } = useActiveBusiness();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Editable | null>(null);
  const [saved, setSaved] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    if (active) {
      setValues({
        name: active.name,
        business_type: active.business_type,
        location: active.location,
        website: active.website,
        description: active.description,
        products: active.products,
        pricing: active.pricing,
        target_customers: active.target_customers,
        goals: active.goals,
        challenges: active.challenges,
        brand_preferences: active.brand_preferences,
      });
    }
  }, [active]);

  const knowledge = useQuery({
    queryKey: ["business-knowledge", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_knowledge")
        .select(
          "id,category,knowledge_key,value,confidence,fact_status,source_type,source_id,version,created_at,updated_at",
        )
        .eq("business_id", active!.id)
        .order("updated_at", { ascending: false })
        .limit(60);
      if (error) throw new Error("Business knowledge could not be loaded.");
      return data ?? [];
    },
  });
  const reviewKnowledge = useMutation({
    mutationFn: async (input: {
      knowledgeId: string;
      status: "confirmed" | "assumption" | "needs_confirmation" | "rejected" | "stale";
    }) => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session || !active) throw new Error("Sign in and select a business.");
      return reviewBusinessKnowledge({
        data: {
          accessToken: session.session.access_token,
          businessId: active.id,
          knowledgeId: input.knowledgeId,
          status: input.status,
        },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["business-knowledge", active?.id] }),
  });

  const artifactConfig = useQuery({
    queryKey: ["business-artifact-config"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_config")
        .select("business_artifact_max_size_bytes")
        .eq("id", true)
        .single();
      if (error) throw new Error("Document upload policy could not be loaded.");
      return data;
    },
  });
  const artifacts = useQuery({
    queryKey: ["business-artifacts", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_artifacts")
        .select(
          "id,file_name,mime_type,byte_size,processing_status,last_error,extracted_text,created_at",
        )
        .eq("business_id", active!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw new Error("Business documents could not be loaded.");
      return data ?? [];
    },
    refetchInterval: 20000,
  });
  const uploadArtifact = useMutation({
    mutationFn: async () => {
      if (!active || !selectedFile) throw new Error("Choose a document first.");
      const maxFileSize = Number(artifactConfig.data?.business_artifact_max_size_bytes ?? 0);
      if (!maxFileSize) throw new Error("Document upload policy is unavailable.");
      if (selectedFile.size > maxFileSize)
        throw new Error(
          "This document exceeds the configured " +
            (maxFileSize / 1048576).toFixed(0) +
            " MB limit.",
        );
      const extension = selectedFile.name.toLowerCase().split(".").pop() ?? "";
      const inferredMime: Record<string, string> = {
        pdf: "application/pdf",
        txt: "text/plain",
        md: "text/markdown",
        csv: "text/csv",
        json: "application/json",
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        webp: "image/webp",
      };
      const mimeType = selectedFile.type || inferredMime[extension] || "";
      const allowed = [
        "application/pdf",
        "text/plain",
        "text/markdown",
        "text/csv",
        "application/json",
        "image/png",
        "image/jpeg",
        "image/webp",
      ];
      if (!allowed.includes(mimeType))
        throw new Error("Upload a PDF, text, Markdown, CSV, JSON or common image file.");
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Sign in again.");
      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
      const storagePath =
        active.id + "/" + userData.user.id + "/" + crypto.randomUUID() + "_" + safeName;
      const { error: uploadError } = await supabase.storage
        .from("business-artifacts")
        .upload(storagePath, selectedFile, { contentType: mimeType, upsert: false });
      if (uploadError) throw new Error("The document could not be uploaded.");
      const { error: recordError } = await supabase.from("business_artifacts").insert({
        business_id: active.id,
        uploaded_by: userData.user.id,
        storage_path: storagePath,
        file_name: selectedFile.name,
        mime_type: mimeType,
        byte_size: selectedFile.size,
      });
      if (recordError) {
        await supabase.storage.from("business-artifacts").remove([storagePath]);
        throw new Error("The uploaded file could not be registered.");
      }
    },
    onSuccess: async () => {
      setSelectedFile(null);
      await qc.invalidateQueries({ queryKey: ["business-artifacts", active?.id] });
    },
  });
  const retryArtifact = useMutation({
    mutationFn: async (artifactId: string) => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return retryBusinessArtifact({
        data: { accessToken: session.session.access_token, artifactId },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["business-artifacts", active?.id] }),
  });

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

  if (!active)
    return (
      <>
        <PageHeader
          title="Business"
          description="The knowledge Kaliza uses to understand and grow your business."
        />
        <EmptyState
          icon={Package}
          title="No business yet"
          description="Create your business profile to give Kaliza a starting point."
          action={
            <Button asChild>
              <Link to="/app/onboarding">Create business</Link>
            </Button>
          }
        />
      </>
    );

  const current = values ?? {
    name: active.name,
    business_type: active.business_type,
    location: active.location,
    website: active.website,
    description: active.description,
    products: active.products,
    pricing: active.pricing,
    target_customers: active.target_customers,
    goals: active.goals,
    challenges: active.challenges,
    brand_preferences: active.brand_preferences,
  };
  const complete = [
    active.description,
    active.products,
    active.pricing,
    active.target_customers,
    active.goals,
    active.challenges,
    active.brand_preferences,
  ].filter((v) => !!v?.trim()).length;
  const progress = Math.round((complete / fields.length) * 100);

  function set<K extends keyof Editable>(key: K, value: Editable[K]) {
    setValues((old) => (old ? { ...old, [key]: value } : old));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={BriefcaseBusiness}
        tagline="Your business, our priority!"
        title="Business"
        description="Manage your business profile, products and business knowledge."
        actions={
          editing ? (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setValues(null);
                }}
              >
                <X className="h-4 w-4" /> Cancel
              </Button>
              <Button onClick={() => save.mutate()} disabled={save.isPending}>
                <Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save changes"}
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setValues(current);
                setEditing(true);
              }}
            >
              <Edit3 className="h-4 w-4" /> Edit business
            </Button>
          )
        }
      >
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-card bg-primary font-display text-xl font-bold text-primary-foreground shadow-card sm:h-20 sm:w-20 sm:text-2xl">
            {active.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="truncate">{active.name}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
              {active.business_type && <span className="inline-flex items-center gap-1.5"><Package className="h-4 w-4" />{active.business_type}</span>}
              {active.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{active.location}</span>}
              <StatusBadge status="active">Active business</StatusBadge>
            </div>
          </div>
        </div>
      </PageHeader>
      {save.error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {save.error.message}
        </p>
      )}
      {saved && (
        <p role="status" className="flex items-center gap-2 text-sm text-success">
          <Check className="h-4 w-4" /> Business profile updated.
        </p>
      )}

      <section className="grid items-center gap-6 rounded-2xl border border-border bg-card p-5 shadow-card md:grid-cols-[auto_minmax(0,1fr)_220px]">
        <div className="relative mx-auto grid h-24 w-24 place-items-center rounded-full" style={{ background: `conic-gradient(var(--color-primary) ${progress * 3.6}deg, var(--color-muted) 0deg)` }}>
          <span className="num grid h-[78px] w-[78px] place-items-center rounded-full bg-card font-display text-xl font-bold">{progress}%</span>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Business understanding
          </p>
          <h2 className="mt-2 text-lg font-bold tracking-tight">
            {complete} of {fields.length} knowledge sections complete
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Keep your offer, customers and goals accurate. These details are used as context for
            this business only, never mixed with another business you manage.
          </p>
        </div>
        <div className="self-center">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Profile coverage</span>
            <span className="num text-2xl font-semibold">{progress}%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-mint transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {complete} of {fields.length} knowledge areas filled
          </p>
        </div>
      </section>

      {editing ? (
        <div className="space-y-7">
          <section className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="business-name">Business name</Label>
              <Input
                id="business-name"
                maxLength={120}
                value={current.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="business-type">Business type</Label>
              <Input
                id="business-type"
                value={current.business_type ?? ""}
                onChange={(e) => set("business_type", e.target.value || null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="business-location">Location</Label>
              <Input
                id="business-location"
                value={current.location ?? ""}
                onChange={(e) => set("location", e.target.value || null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="business-website">Website</Label>
              <Input
                id="business-website"
                type="url"
                value={current.website ?? ""}
                onChange={(e) => set("website", e.target.value || null)}
              />
            </div>
          </section>
          <div className="grid gap-7 lg:grid-cols-2">
            {fields.map((field) => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={field.key}>{field.label}</Label>
                <p className="text-xs text-muted-foreground">{field.hint}</p>
                <Textarea
                  id={field.key}
                  rows={4}
                  value={current[field.key] ?? ""}
                  onChange={(e) => set(field.key, e.target.value || null)}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={() => save.mutate()} disabled={save.isPending || !current.name.trim()}>
              <Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save business knowledge"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {fields.map((field) => {
            const value = active[field.key];
            return (
              <section key={field.key} className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground [&>svg]:text-primary">
                  {field.key === "products" || field.key === "pricing" ? (
                    <Package className="h-4 w-4" />
                  ) : field.key === "target_customers" ? (
                    <Users className="h-4 w-4" />
                  ) : field.key === "goals" || field.key === "challenges" ? (
                    <Target className="h-4 w-4" />
                  ) : null}
                  {field.label}
                </div>
                {value ? (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{value}</p>
                ) : (
                  <p className="mt-3 text-sm italic text-muted-foreground">
                    Not added yet. Edit your profile to add this context.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
      <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card">
        <div>
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">What Kaliza knows about this business</h2>
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Business knowledge is isolated from your other businesses. Review extracted facts,
            confirm what is accurate and reject anything outdated or incorrect. Each change is
            recorded.
          </p>
        </div>
        {knowledge.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading business knowledge…</p>
        ) : knowledge.isError ? (
          <p className="text-sm text-destructive">Business knowledge could not be loaded.</p>
        ) : knowledge.data?.length ? (
          <div className="divide-y divide-border/70 border-y border-border/70">
            {knowledge.data.map((item) => (
              <article key={item.id} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {item.category.replaceAll("_", " ")} · {item.knowledge_key}
                  </p>
                  <StatusBadge
                    status={
                      item.fact_status === "confirmed"
                        ? "active"
                        : item.fact_status === "stale"
                          ? "failed"
                          : "pending"
                    }
                  >
                    {item.fact_status.replaceAll("_", " ")}
                  </StatusBadge>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                  {typeof item.value === "string"
                    ? item.value
                    : JSON.stringify(item.value, null, 2).slice(0, 1600)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Confidence {Math.round(Number(item.confidence) * 100)}% · Version {item.version} ·
                  Source {item.source_type}
                </p>
                <div className="flex flex-wrap gap-2">
                  {item.fact_status !== "confirmed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        reviewKnowledge.mutate({ knowledgeId: item.id, status: "confirmed" })
                      }
                      disabled={reviewKnowledge.isPending}
                    >
                      Confirm fact
                    </Button>
                  )}
                  {item.fact_status !== "stale" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        reviewKnowledge.mutate({ knowledgeId: item.id, status: "stale" })
                      }
                      disabled={reviewKnowledge.isPending}
                    >
                      Mark stale / outdated
                    </Button>
                  )}
                  {item.fact_status === "conflicted" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        reviewKnowledge.mutate({
                          knowledgeId: item.id,
                          status: "needs_confirmation",
                        })
                      }
                      disabled={reviewKnowledge.isPending}
                    >
                      Restore for review
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Brain}
            title="Business knowledge will build over time"
            description="As you work with Kaliza and upload documents, useful business facts and lessons will appear here for review."
          />
        )}
        {reviewKnowledge.error && (
          <p role="alert" className="text-sm text-destructive">
            {reviewKnowledge.error.message}
          </p>
        )}
      </section>

      <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="flex items-start gap-3">
          <FileText className="mt-1 h-5 w-5 text-muted-foreground" />
          <div>
            <h2 className="text-xl font-semibold">Business documents and knowledge</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              Upload business documents, price lists, menus, product catalogues or brand guides.
              Kaliza extracts useful information, stores the original file privately and indexes the
              knowledge for this business only.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Label htmlFor="business-artifact">Add a business document</Label>
            <Input
              id="business-artifact"
              type="file"
              accept=".pdf,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,text/markdown,text/csv,application/json,image/png,image/jpeg,image/webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="mt-2 max-w-xl"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {selectedFile
                ? selectedFile.name + " · " + (selectedFile.size / 1024 / 1024).toFixed(2) + " MB"
                : "PDF, TXT, Markdown, CSV, JSON or PNG/JPEG/WebP · max " +
                  (Number(artifactConfig.data?.business_artifact_max_size_bytes ?? 0) / 1048576 ||
                    "—") +
                  " MB"}
            </p>
          </div>
          <Button
            onClick={() => uploadArtifact.mutate()}
            disabled={
              !selectedFile ||
              uploadArtifact.isPending ||
              artifactConfig.isLoading ||
              artifactConfig.isError
            }
            className="shrink-0"
          >
            <Upload className="h-4 w-4" />
            {uploadArtifact.isPending ? "Uploading…" : "Upload document"}
          </Button>
        </div>
        {uploadArtifact.error && (
          <p role="alert" className="text-sm text-destructive">
            {uploadArtifact.error.message}
          </p>
        )}
        {artifacts.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading documents…</p>
        ) : artifacts.isError ? (
          <p className="text-sm text-destructive">Documents could not be loaded.</p>
        ) : artifacts.data?.length ? (
          <div className="divide-y divide-border/70 border-y border-border/70">
            {artifacts.data.map((artifact) => (
              <article
                key={artifact.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <FileText className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="break-all text-sm font-medium">{artifact.file_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {(Number(artifact.byte_size) / 1024).toFixed(0)} KB ·{" "}
                      {new Date(artifact.created_at).toLocaleString()}
                    </p>
                    {artifact.last_error && (
                      <p className="mt-2 text-xs text-destructive">{artifact.last_error}</p>
                    )}
                    {artifact.extracted_text && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-medium text-foreground">
                          View extracted knowledge
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                          {artifact.extracted_text.slice(0, 2500)}
                        </p>
                      </details>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge
                    status={
                      artifact.processing_status === "ready"
                        ? "active"
                        : artifact.processing_status === "pending" ||
                            artifact.processing_status === "processing"
                          ? "pending"
                          : "failed"
                    }
                  >
                    {artifact.processing_status}
                  </StatusBadge>
                  {artifact.processing_status === "failed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => retryArtifact.mutate(artifact.id)}
                      disabled={retryArtifact.isPending}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            title="No business documents yet"
            description="Upload a document to give Kaliza more detailed knowledge of this business."
          />
        )}
      </section>
    </div>
  );
}
