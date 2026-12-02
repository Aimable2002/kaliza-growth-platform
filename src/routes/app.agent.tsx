import { createFileRoute } from "@tanstack/react-router";
import { Bot, Building2, CircleDot, History, ListChecks, Plus, SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { KSymbol } from "@/components/brand/Logo";
import { Panel } from "@/components/app/kit";

export const Route = createFileRoute("/app/agent")({
  head: () => ({
    meta: [
      { title: "Agent — Kaliza" },
      { name: "description", content: "Talk to your Kaliza business-growth agent about strategy, campaigns and results." },
      { property: "og:title", content: "Agent — Kaliza" },
      { property: "og:description", content: "Talk to your Kaliza business-growth agent about strategy, campaigns and results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AgentPage,
});

const starters = ["How can I get more customers this month?", "Plan a campaign for my best-selling product", "Explain how my last campaign performed"];

function AgentPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
      <aside className="hidden space-y-3 lg:block">
        <Button variant="outline" className="w-full justify-start"><Plus /> New conversation</Button>
        <p className="flex items-center gap-2 px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><History className="h-3.5 w-3.5" /> History</p>
        <p className="px-1 text-sm text-muted-foreground">Past conversations will be kept here.</p>
      </aside>

      <section className="flex min-h-[70vh] flex-col rounded-2xl border border-border bg-card shadow-card">
        <div className="flex items-center gap-3 border-b border-border p-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-midnight"><KSymbol tone="dark" className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-bold">Kaliza agent</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CircleDot className="h-3 w-3 text-success" /> Remembers your business between conversations</p>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
          <div>
            <h1 className="text-2xl font-bold">What would you like to grow today?</h1>
            <p className="mt-2 text-sm text-muted-foreground">Ask about strategy, campaigns, spend or results.</p>
          </div>
          <div className="grid w-full max-w-lg gap-2">
            {starters.map((s) => (
              <button key={s} className="rounded-xl border border-border px-4 py-3 text-left text-sm hover:border-mint hover:bg-accent/50">{s}</button>
            ))}
          </div>
        </div>
        <form className="border-t border-border p-3" onSubmit={(e) => e.preventDefault()}>
          <div className="flex items-end gap-2 rounded-xl border border-input bg-background p-2 focus-within:ring-2 focus-within:ring-ring/40">
            <Textarea rows={1} placeholder="Message your agent…" className="min-h-10 resize-none border-0 shadow-none focus-visible:ring-0" aria-label="Message your agent" />
            <Button type="submit" size="icon" aria-label="Send"><SendHorizontal /></Button>
          </div>
          <p className="mt-2 px-1 text-xs text-muted-foreground">The agent will be available once your account is connected.</p>
        </form>
      </section>

      <aside className="space-y-4">
        <Panel title="Business context">
          <p className="flex gap-2 text-sm text-muted-foreground"><Building2 className="h-4 w-4 shrink-0" /> No business profile yet. What Kaliza learns will show here.</p>
        </Panel>
        <Panel title="Execution status">
          <p className="flex gap-2 text-sm text-muted-foreground"><ListChecks className="h-4 w-4 shrink-0" /> Actions your agent takes, and approvals it needs, appear here.</p>
        </Panel>
        <Panel title="Insights">
          <p className="flex gap-2 text-sm text-muted-foreground"><Bot className="h-4 w-4 shrink-0" /> Insights grow as campaigns run.</p>
        </Panel>
      </aside>
    </div>
  );
}
