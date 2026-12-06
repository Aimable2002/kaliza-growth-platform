import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Film, Image as ImageIcon, LoaderCircle } from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";
import { editBusinessImage } from "@/lib/creatives.server";

export const Route = createFileRoute("/app/creatives")({
  head: () => ({
    meta: [
      { title: "Creative library — Kaliza" },
      { name: "description", content: "Images and videos generated for this business." },
    ],
  }),
  component: CreativeLibraryPage,
});

function CreativeLibraryPage() {
  const { active } = useActiveBusiness();
  const queryClient = useQueryClient();
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState("");
  const [editRequestId, setEditRequestId] = useState<string | null>(null);
  const editMutation = useMutation({
    mutationFn: async (input: { sourceCreativeId: string; prompt: string; requestId: string }) => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session || !active)
        throw new Error("Your session has expired or no business is selected.");
      return editBusinessImage({
        data: {
          accessToken: session.access_token,
          businessId: active.id,
          sourceCreativeId: input.sourceCreativeId,
          prompt: input.prompt,
          requestId: input.requestId,
        },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["business-creatives", active?.id] });
      setEditingAssetId(null);
      setEditPrompt("");
      setEditRequestId(null);
    },
  });
  const library = useQuery({
    queryKey: ["business-creatives", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const [assets, jobs] = await Promise.all([
        supabase
          .from("business_creatives")
          .select(
            "id,media_type,status,prompt,provider_model,public_url,content_type,file_size_bytes,created_at",
          )
          .eq("business_id", active!.id)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("video_generation_jobs")
          .select("id,prompt,provider_model,status,error_message,created_at,public_url")
          .eq("business_id", active!.id)
          .in("status", ["submitting", "pending", "processing", "needs_attention", "failed"])
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      if (assets.error || jobs.error) throw new Error("Creative library could not be loaded.");
      return { assets: assets.data ?? [], jobs: jobs.data ?? [] };
    },
    refetchInterval: 15000,
  });
  if (!active)
    return (
      <EmptyState
        icon={ImageIcon}
        title="Select a business"
        description="Generated media is stored separately for each business."
      />
    );
  return (
    <div className="creative-library-page space-y-8">
      <PageHeader
        title="Creative library"
        description="Images and videos generated for this business through OpenRouter. Video jobs update as the provider finishes processing."
      />
      {library.isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Loading creative assets…
        </p>
      ) : library.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Creative library could not be loaded.
        </p>
      ) : (
        <>
          {library.data?.jobs.length ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Video jobs in progress or needing review</h2>
              <div className="divide-y divide-border/70 border-y border-border/70">
                {library.data.jobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{job.prompt}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {job.provider_model} · {new Date(job.created_at).toLocaleString()}
                      </p>
                      {job.error_message && (
                        <p className="mt-1 text-xs text-destructive">{job.error_message}</p>
                      )}
                    </div>
                    <StatusBadge
                      status={
                        (job.status === "needs_attention" || job.status === "failed")
                          ? "failed"
                          : job.status === "completed"
                            ? "active"
                            : "pending"
                      }
                    >
                      {job.status}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Generated assets</h2>
            {library.data?.assets.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {library.data.assets.map((asset) => (
                  <article key={asset.id} className="min-w-0 space-y-3">
                    <div className="overflow-hidden rounded-xl border border-border/70 bg-muted">
                      {asset.media_type === "image" ? (
                        <img
                          src={asset.public_url}
                          alt={asset.prompt}
                          loading="lazy"
                          className="aspect-[4/5] w-full object-cover"
                        />
                      ) : (
                        <video
                          src={asset.public_url}
                          controls
                          preload="metadata"
                          className="aspect-[9/16] w-full bg-black object-contain"
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {asset.media_type === "image" ? (
                          <ImageIcon className="h-4 w-4 shrink-0" />
                        ) : (
                          <Film className="h-4 w-4 shrink-0" />
                        )}
                        <p className="truncate text-sm font-medium">
                          {asset.media_type === "image" ? "Generated image" : "Generated video"}
                        </p>
                      </div>
                      <StatusBadge
                        status={
                          asset.status === "ready"
                            ? "active"
                            : asset.status === "needs_attention"
                              ? "failed"
                              : "pending"
                        }
                      >
                        {asset.status}
                      </StatusBadge>
                    </div>
                    <p className="line-clamp-3 text-xs leading-5 text-muted-foreground">
                      {asset.prompt}
                    </p>
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span>{new Date(asset.created_at).toLocaleDateString()}</span>
                      <a
                        href={asset.public_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-foreground underline underline-offset-4"
                      >
                        Open original
                      </a>
                    </div>
                    {asset.media_type === "image" && (
                      <div className="space-y-2">
                        {editingAssetId === asset.id ? (
                          <div className="space-y-2">
                            <Textarea
                              value={editPrompt}
                              onChange={(e) => {
                                setEditPrompt(e.target.value);
                                setEditRequestId(crypto.randomUUID());
                              }}
                              placeholder="Describe the changes to make while preserving the parts you want to keep…"
                              rows={3}
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                disabled={
                                  editMutation.isPending ||
                                  editPrompt.trim().length < 3 ||
                                  !editRequestId
                                }
                                onClick={() =>
                                  editMutation.mutate({
                                    sourceCreativeId: asset.id,
                                    prompt: editPrompt,
                                    requestId: editRequestId!,
                                  })
                                }
                              >
                                {editMutation.isPending ? "Editing…" : "Apply edit"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={editMutation.isPending}
                                onClick={() => {
                                  setEditingAssetId(null);
                                  setEditPrompt("");
                                  setEditRequestId(null);
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                            {editMutation.isError && (
                              <p role="alert" className="text-xs text-destructive">
                                {editMutation.error.message}
                              </p>
                            )}
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingAssetId(asset.id);
                              setEditPrompt("");
                              setEditRequestId(crypto.randomUUID());
                            }}
                          >
                            Edit with AI
                          </Button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ImageIcon}
                title="No generated assets yet"
                description="Ask Kaliza to create a marketing image or short video. Assets are saved to this business's library."
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
