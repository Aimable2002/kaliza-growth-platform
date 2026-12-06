import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Bot,
  History,
  LoaderCircle,
  MessageSquarePlus,
  SendHorizontal,
  Sparkles,
  Lightbulb,
  Building2,
  SlidersHorizontal,
  Download,
  X,
  ChevronDown,
  CheckCircle2,
  CircleDot,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { KalizaRobot } from "@/components/brand/KalizaRobot";
import { setActiveBusiness, useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";
import { manageAgentConversation, runBusinessAgent } from "@/lib/agent.functions";

type Message = { role: "user" | "assistant"; content: string };
const starters = [
  "How can I get more customers this month?",
  "Help me improve the way I market my best-selling product.",
  "What should I focus on first to grow this business?",
];

function getBusinessImage(business: unknown): string | null {
  if (!business || typeof business !== "object") return null;
  const record = business as Record<string, unknown>;
  for (const key of [
    "logo_url",
    "business_logo_url",
    "brand_logo_url",
    "business_image_url",
    "image_url",
    "cover_image_url",
    "cover_url",
    "photo_url",
    "profile_image_url",
    "avatar_url",
  ]) {
    const value = record[key];
    if (typeof value === "string" && /^https?:\\/\\//i.test(value)) return value;
  }
  return null;
}

function BusinessAvatar({
  name,
  imageUrl,
  className = "",
}: {
  name: string;
  imageUrl: string | null;
  className?: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-100 font-display font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-200 ${className}`}
    >
      {imageUrl ? (
        <img src={imageUrl} alt={`${name} business`} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "B"}</span>
      )}
    </span>
  );
}

function renderMessageContent(content: string) {
  const nodes: ReactNode[] = [];
  const pattern = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
  let cursor = 0,
    index = 0;
  for (const match of content.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > cursor)
      nodes.push(
        <p key={"text-" + index++} className="whitespace-pre-wrap">
          {content.slice(cursor, start)}
        </p>,
      );
    nodes.push(
      <img
        key={"image-" + index++}
        src={match[2]}
        alt={match[1] || "Generated creative"}
        loading="lazy"
        className="mt-3 max-h-[520px] w-full rounded-xl border border-border/70 object-contain"
      />,
    );
    cursor = start + match[0].length;
  }
  if (cursor < content.length || nodes.length === 0)
    nodes.push(
      <p key={"text-" + index} className="whitespace-pre-wrap">
        {content.slice(cursor)}
      </p>,
    );
  return nodes;
}

export const Route = createFileRoute("/app/agent")({
  head: () => ({
    meta: [
      { title: "Agent — Kaliza" },
      {
        name: "description",
        content: "Your business-growth manager, grounded in your business context.",
      },
      { property: "og:title", content: "Agent — Kaliza" },
      {
        property: "og:description",
        content: "Your business-growth manager, grounded in your business context.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AgentPage,
});

function AgentPage() {
  const { user } = useRouteContext({ from: "/app" });
  const firstName = user.name.trim().split(/\s+/)[0] || user.email.split("@")[0] || "there";
  const { active, businesses } = useActiveBusiness();
  const qc = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [hasResolvedInitialConversation, setHasResolvedInitialConversation] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameTitle, setRenameTitle] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activePanel, setActivePanel] = useState<
    "suggestions" | "business" | "conversation" | "task" | "history" | null
  >(null);
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!activePanel || window.matchMedia("(min-width: 1536px)").matches) return;
    const previousFocus = document.activeElement;
    const panel = panelRef.current;
    panel?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActivePanel(null);
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const controls = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
        ),
      );
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) return;
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === panel)
      ) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [activePanel]);
  const onboardingKickoffRef = useRef<string | null>(null);

  const conversations = useQuery({
    queryKey: ["agent-conversations", active?.id],
    enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_conversations")
        .select("id, title, updated_at")
        .eq("business_id", active?.id ?? "")
        .order("updated_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  const pendingTask = useQuery({
    queryKey: ["agent-task", pendingTaskId],
    enabled: !!pendingTaskId,
    refetchInterval: 1500,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_tasks")
        .select("id,status,result_text,error_code")
        .eq("id", pendingTaskId ?? "")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const storedMessages = useQuery({
    queryKey: ["agent-messages", conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_messages")
        .select("role, content")
        .eq("conversation_id", conversationId ?? "")
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Message[];
    },
  });

  useEffect(() => {
    if (conversationId && storedMessages.data) setMessages(storedMessages.data);
    if (!conversationId) setMessages([]);
  }, [conversationId, storedMessages.data]);
  useEffect(() => {
    if (!active || !conversations.isSuccess || hasResolvedInitialConversation) return;
    setConversationId(conversations.data[0]?.id ?? null);
    setHasResolvedInitialConversation(true);
  }, [active?.id, conversations.data, conversations.isSuccess, hasResolvedInitialConversation]);

  useEffect(() => {
    const task = pendingTask.data;
    if (!task || !pendingTaskId) return;
    if (task.status === "completed" || task.status === "needs_attention") {
      setPendingTaskId(null);
      void qc.invalidateQueries({ queryKey: ["agent-messages", conversationId] });
      if (task.status === "needs_attention")
        setNotice(
          "Kaliza completed the response, but an operation needs administrator reconciliation.",
        );
    } else if (task.status === "failed") {
      setPendingTaskId(null);
      setNotice(
        "Kaliza could not complete this request. Any reserved credits were handled by the configured failure policy.",
      );
    }
  }, [pendingTask.data, pendingTaskId, conversationId, qc]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, notice]);

  useEffect(() => {
    setConversationId(null);
    setHasResolvedInitialConversation(false);
    setPendingTaskId(null);
    setMessages([]);
    setNotice(null);
  }, [active?.id]);

  const manageConversation = useMutation({
    mutationFn: async (input: { action: "rename" | "delete"; title?: string }) => {
      if (!active || !conversationId) throw new Error("Choose a conversation first.");
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return manageAgentConversation({
        data: {
          accessToken: session.session.access_token,
          businessId: active.id,
          conversationId,
          action: input.action,
          title: input.title,
        },
      });
    },
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["agent-conversations", active?.id] });
      if (result.action === "deleted") {
        setConversationId(null);
        setMessages([]);
        setHasResolvedInitialConversation(true);
        setActivePanel(null);
        setConfirmDelete(false);
        setNotice("Conversation deleted.");
      } else {
        setIsRenaming(false);
        setRenameTitle("");
        setNotice("Conversation renamed.");
      }
    },
    onError: (error) =>
      setNotice(error instanceof Error ? error.message : "Conversation update failed."),
  });

  const send = useMutation({
    mutationFn: async (text: string) => {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token || !active) throw new Error("Your session or selected business is unavailable.");
      return runBusinessAgent({
        data: {
          accessToken: token,
          requestId: crypto.randomUUID(),
          businessId: active.id,
          conversationId,
          messages: [{ role: "user", content: text }],
        },
      });
    },
    onMutate: async (text) => {
      setNotice(null);
      setMessages((current) => [...current, { role: "user", content: text }]);
    },
    onSuccess: async (result) => {
      if (!result.ok) {
        if ("conversationId" in result && result.conversationId) {
          setConversationId(result.conversationId);
          await qc.invalidateQueries({ queryKey: ["agent-conversations", active?.id] });
          await qc.invalidateQueries({ queryKey: ["agent-messages", result.conversationId] });
        }
        setNotice(result.message);
        return;
      }
      setConversationId(result.conversationId);
      if ("reply" in result && typeof result.reply === "string") {
        setMessages((current) => [...current, { role: "assistant", content: result.reply }]);
      } else if ("taskId" in result && typeof result.taskId === "string") {
        setPendingTaskId(result.taskId);
      }
      if ("needsAttention" in result && result.needsAttention)
        setNotice(
          "The response is available, but an operation needs billing or provider reconciliation. The task has been flagged for review.",
        );
      await qc.invalidateQueries({ queryKey: ["agent-conversations", active?.id] });
    },
    onError: (error) =>
      setNotice(error instanceof Error ? error.message : "The message could not be sent."),
  });

  useEffect(() => {
    if (!active || new URLSearchParams(window.location.search).get("onboarding") !== "1") return;
    if (onboardingKickoffRef.current === active.id) return;
    onboardingKickoffRef.current = active.id;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    send.mutate(
      "I'm setting up this business with you. Please guide me through onboarding as my growth manager. Look at the business information you already have, then ask me the single most useful next question. Adapt every next question to my answers, avoid repeating anything I have already told you, and save stable facts I confirm to this business's knowledge. Keep it conversational; I can skip anything and we can continue later.",
    );
  }, [active?.id, send.mutate]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || send.isPending || !active) return;
    setDraft("");
    send.mutate(text);
  }

  function newConversation() {
    setActivePanel(null);
    setConversationId(null);
    setHasResolvedInitialConversation(true);
    setPendingTaskId(null);
    setMessages([]);
    setNotice(null);
  }

  function exportConversation() {
    const text = messages
      .map((message) => `${message.role.toUpperCase()}\n${message.content}`)
      .join("\n\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kaliza-conversation-${new Date().toISOString().slice(0, 10)}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const togglePanel = (panel: typeof activePanel) =>
    setActivePanel((current) => (current === panel ? null : panel));
  const activeBusinessImage = active ? getBusinessImage(active) : null;

  return (
    <div
      className={`agent-workspace grid h-full min-h-0 min-w-0 gap-3 overflow-hidden ${activePanel ? "2xl:grid-cols-[190px_minmax(0,1fr)_260px]" : "2xl:grid-cols-[190px_minmax(0,1fr)]"}`}
    >
      <aside className="hidden min-h-0 space-y-5 overflow-y-auto overscroll-contain 2xl:block">
        <Button variant="outline" className="w-full justify-start gap-2" onClick={newConversation}>
          <MessageSquarePlus className="h-4 w-4" /> New conversation
        </Button>
        <div>
          <p className="mb-3 flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <History className="h-3.5 w-3.5" /> Recent conversations
          </p>
          <div className="space-y-1">
            {conversations.data?.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setNotice(null);
                  setConversationId(item.id);
                }}
                className={`w-full rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted ${conversationId === item.id ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
              >
                <span className="block truncate font-medium">{item.title}</span>
                <span className="mt-1 block text-[11px] opacity-65">
                  {new Date(item.updated_at).toLocaleDateString()}
                </span>
              </button>
            ))}
            {!conversations.isLoading && !conversations.data?.length && (
              <p className="px-2 text-xs leading-5 text-muted-foreground">
                Your business conversations will appear here.
              </p>
            )}
          </div>
        </div>
      </aside>

      <section className="agent-conversation flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-[1.5rem] border border-border/70 bg-card">
        <header className="agent-header grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/70 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => togglePanel("business")}
              aria-expanded={activePanel === "business"}
              className="flex min-w-0 items-center gap-3 rounded-xl text-left transition hover:bg-violet-50/70 dark:hover:bg-violet-950/30"
            >
              {active ? (
                <BusinessAvatar name={active.name} imageUrl={activeBusinessImage} className="h-11 w-11" />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><Building2 className="h-5 w-5" /></span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight">{active?.name ?? "Select a business"}</span>
                <span className="block truncate text-xs text-muted-foreground">{active?.business_type || "Business workspace"} · Growth manager</span>
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </div>
          <div className="agent-tools flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="2xl:hidden"
              aria-label="Recent conversations"
              onClick={() => togglePanel("history")}
              aria-expanded={activePanel === "history"}
            >
              <History className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="2xl:hidden"
              aria-label="New conversation"
              onClick={newConversation}
            >
              <MessageSquarePlus className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => togglePanel("suggestions")}
              aria-label="Suggested actions"
              aria-expanded={activePanel === "suggestions"}
            >
              <Lightbulb className="h-4 w-4" />{" "}
              <span className="hidden md:inline">Suggested actions</span>
            </Button>
            {pendingTaskId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => togglePanel("task")}
                aria-expanded={activePanel === "task"}
              >
                <CircleDot className="mr-2 h-4 w-4" /> Task progress
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Conversation options"
              onClick={() => togglePanel("conversation")}
              aria-expanded={activePanel === "conversation"}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <div className="agent-chat-scroll min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8">
          {!active ? (
            <div className="mx-auto max-w-md py-16 text-center">
              <Bot className="mx-auto h-8 w-8 text-muted-foreground" />
              <h1 className="mt-4 text-xl font-semibold">Your business comes first</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Create or select a business to give Kaliza the right context.
              </p>
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-4 sm:py-8">
              <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:text-left">
                <span className="grid h-24 w-24 shrink-0 place-items-center">
                  <KalizaRobot className="h-24 w-24 drop-shadow-card" />
                </span>
                <div className="min-w-0">
                  <p className="text-xl font-bold tracking-normal">
                    Hello {firstName}! <span aria-hidden="true">👋</span>
                  </p>
                  <h1 className="mt-1 text-2xl font-semibold tracking-normal sm:text-3xl">
                    I'm Kaliza, your AI growth manager.
                  </h1>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                    How can I help you grow your business today? I use your selected business
                    profile as context and keep conversations separate for each business.
                  </p>
                </div>
              </div>
              <div className="mx-auto max-w-2xl">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  A good place to start
                </p>
                <div className="mt-3 grid w-full gap-2">
                  {starters.map((starter) => (
                    <button
                      key={starter}
                      onClick={() => {
                        setDraft(starter);
                        composerRef.current?.focus();
                      }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border/70 px-4 py-3 text-left text-sm transition-colors hover:border-accent-foreground/30 hover:bg-muted/60"
                    >
                      <span>{starter}</span>
                      <span className="text-muted-foreground transition-transform group-hover:translate-x-0.5">
                        →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((message, index) => (
                <div
                  key={`${index}-${message.role}`}
                  className={
                    message.role === "user" ? "flex justify-end" : "flex justify-start gap-3"
                  }
                >
                  {message.role === "assistant" && (
                    <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center">
                      <KalizaRobot compact className="h-10 w-10" />
                    </span>
                  )}
                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-midnight px-4 py-3 text-sm leading-6 text-cloud"
                        : "max-w-[90%] whitespace-pre-wrap pt-1 text-sm leading-7 text-foreground"
                    }
                  >
                    {renderMessageContent(message.content)}
                  </div>
                </div>
              ))}
              {(send.isPending || !!pendingTaskId) && (
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <LoaderCircle className="h-4 w-4 animate-spin" /> Kaliza is working on your
                  request…
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="mx-auto max-w-3xl rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm text-muted-foreground"
            >
              {notice}
            </div>
          )}
        </div>

        <form
          onSubmit={submit}
          className="agent-composer shrink-0 border-t border-border/70 bg-background/70 p-3 sm:p-4"
        >
          <div className="mx-auto max-w-3xl rounded-2xl border border-input bg-card p-2 shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring/30">
            <Textarea
              ref={composerRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={2}
              maxLength={12000}
              placeholder={active ? "Tell Kaliza what you're thinking…" : "Select a business first"}
              disabled={!active || send.isPending || !!pendingTaskId}
              className="min-h-12 resize-none border-0 bg-transparent px-3 py-2 shadow-none focus-visible:ring-0"
              aria-label="Message Kaliza"
            />
            <div className="flex items-center justify-between gap-3 px-2 pb-1">
              <span className="min-w-0 text-[10px] leading-4 text-muted-foreground">
                Kaliza will never claim an action it hasn't confirmed.
              </span>
              <Button
                type="submit"
                size="icon"
                aria-label="Send message"
                disabled={!active || !draft.trim() || send.isPending || !!pendingTaskId}
              >
                {send.isPending ? <LoaderCircle className="animate-spin" /> : <SendHorizontal />}
              </Button>
            </div>
          </div>
        </form>
      </section>

      {activePanel && (
        <>
          <button
            type="button"
            aria-label="Close panel"
            className="fixed inset-0 z-30 bg-muted/25 backdrop-blur-[2px] 2xl:hidden"
            onClick={() => setActivePanel(null)}
          />
          <aside
            ref={panelRef}
            role="dialog"
            aria-label="Agent panel"
            tabIndex={-1}
            className="agent-panel max-2xl:fixed max-2xl:inset-x-3 max-2xl:bottom-[calc(5rem+env(safe-area-inset-bottom))] max-2xl:z-50 max-2xl:max-h-[70dvh] max-2xl:overflow-y-auto rounded-2xl border border-border/70 bg-card p-4 shadow-card dark:border-border/20 2xl:sticky 2xl:top-24 2xl:max-h-[calc(100dvh-8rem)] 2xl:overflow-y-auto"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="font-semibold tracking-normal">
                {activePanel === "history"
                  ? "Recent conversations"
                  : activePanel === "suggestions"
                    ? "Suggested actions"
                    : activePanel === "business"
                      ? "Switch business"
                      : activePanel === "conversation"
                        ? "Conversation options"
                        : "Task progress"}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Close panel"
                onClick={() => setActivePanel(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {activePanel === "history" && (
              <div className="space-y-2">
                <Button className="w-full justify-start gap-2" onClick={newConversation}>
                  <MessageSquarePlus className="h-4 w-4" /> New conversation
                </Button>
                {conversations.data?.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setNotice(null);
                      setConversationId(item.id);
                      setActivePanel(null);
                    }}
                    className={`w-full rounded-xl px-3 py-3 text-left text-sm transition-colors hover:bg-muted ${conversationId === item.id ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
                  >
                    <span className="block truncate font-semibold">{item.title}</span>
                    <span className="mt-1 block text-[11px] opacity-65">
                      {new Date(item.updated_at).toLocaleString()}
                    </span>
                  </button>
                ))}
                {!conversations.isLoading && !conversations.data?.length && (
                  <p className="px-2 py-3 text-sm text-muted-foreground">
                    Your conversations will appear here.
                  </p>
                )}
              </div>
            )}
            {activePanel === "suggestions" && (
              <div className="space-y-2">
                {[
                  {
                    title: "Create a Meta campaign",
                    prompt:
                      "Help me plan a Meta campaign for my business. Start by checking what you know and ask for any missing details.",
                    detail: "Plan a campaign using my business context",
                  },
                  {
                    title: "Update my business profile",
                    prompt:
                      "Review my business knowledge and help me fill the most important missing information.",
                    detail: "Improve the context Kaliza uses",
                  },
                  {
                    title: "Explore growth opportunities",
                    prompt:
                      "Identify practical growth opportunities for my business based on the information you have.",
                    detail: "Find new ways to reach customers",
                  },
                  {
                    title: "Review campaign performance",
                    prompt:
                      "Review my verified Meta campaign performance and explain what I should do next.",
                    detail: "Use confirmed campaign data only",
                  },
                ].map((item) => (
                  <button
                    key={item.title}
                    onClick={() => {
                      setDraft(item.prompt);
                      setActivePanel(null);
                    }}
                    className="flex w-full items-start gap-3 rounded-xl border border-border/70 p-3 text-left transition hover:border-border hover:bg-accent/70 dark:hover:bg-card/30"
                  >
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-primary dark:bg-card dark:text-primary">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{item.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {activePanel === "business" && (
              <div className="space-y-2">
                {businesses.map((business) => (
                  <button
                    key={business.id}
                    onClick={() => {
                      setActiveBusiness(business.id);
                      setActivePanel(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${business.id === active?.id ? "border-border bg-accent dark:bg-card/40" : "border-border/70 hover:bg-muted/60"}`}
                  >
                    <BusinessAvatar name={business.name} imageUrl={getBusinessImage(business)} className="h-10 w-10" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{business.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {business.business_type || "Business"}
                      </span>
                    </span>
                    {business.id === active?.id && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    )}
                  </button>
                ))}
                <Link
                  to="/app/onboarding"
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-3 text-sm font-semibold text-primary transition hover:bg-accent dark:border-border/30 dark:text-primary dark:hover:bg-card/30"
                >
                  <Plus className="h-4 w-4" /> Add a business
                </Link>
                {!businesses.length && (
                  <p className="text-sm text-muted-foreground">No businesses are available yet.</p>
                )}
              </div>
            )}
            {activePanel === "task" && (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl bg-accent p-3 dark:bg-card/30">
                  <LoaderCircle className="h-5 w-5 animate-spin text-primary dark:text-primary" />
                  <div>
                    <p className="text-sm font-semibold">Kaliza is working</p>
                    <p className="text-xs text-muted-foreground">
                      Current task status:{" "}
                      {pendingTask.data?.status?.replaceAll("_", " ") || "checking status"}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  Kaliza will update this panel when the task completes or needs your attention. No
                  completion percentage is shown unless the task service provides one.
                </p>
              </div>
            )}
            {activePanel === "conversation" && (
              <div className="space-y-2">
                <button
                  onClick={newConversation}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-muted"
                >
                  <MessageSquarePlus className="h-4 w-4 text-primary" /> New conversation
                </button>
                {conversationId && (
                  <>
                    {isRenaming ? (
                      <form
                        className="space-y-2 rounded-xl border border-border/70 p-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          manageConversation.mutate({ action: "rename", title: renameTitle });
                        }}
                      >
                        <label
                          htmlFor="conversation-title"
                          className="text-xs font-semibold text-muted-foreground"
                        >
                          Conversation title
                        </label>
                        <input
                          id="conversation-title"
                          value={renameTitle}
                          onChange={(event) => setRenameTitle(event.target.value)}
                          maxLength={120}
                          required
                          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsRenaming(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={!renameTitle.trim() || manageConversation.isPending}
                          >
                            Save title
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <button
                        onClick={() => {
                          setRenameTitle(
                            conversations.data?.find((item) => item.id === conversationId)?.title ??
                              "",
                          );
                          setIsRenaming(true);
                          setConfirmDelete(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-muted"
                      >
                        <SlidersHorizontal className="h-4 w-4 text-primary" /> Rename conversation
                      </button>
                    )}
                    <button
                      onClick={exportConversation}
                      disabled={!messages.length}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Download className="h-4 w-4 text-primary" /> Export conversation
                    </button>
                    {confirmDelete ? (
                      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                        <p className="text-sm font-semibold">Delete this conversation?</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          Its saved messages will also be deleted. This cannot be undone.
                        </p>
                        <div className="mt-3 flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDelete(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={manageConversation.isPending}
                            onClick={() => manageConversation.mutate({ action: "delete" })}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setConfirmDelete(true);
                          setIsRenaming(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-destructive hover:bg-destructive/5"
                      >
                        <X className="h-4 w-4" /> Delete conversation
                      </button>
                    )}
                  </>
                )}
                <p className="px-3 pt-2 text-xs leading-5 text-muted-foreground">
                  Actions update the selected business's saved conversation. Export downloads the
                  messages currently loaded in this conversation.
                </p>
              </div>
            )}
          </aside>
        </>
      )}
    </div>
  );
}
