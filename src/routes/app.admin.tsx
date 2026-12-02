import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AlertTriangle, Building2, Check, LoaderCircle, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { formatMoney } from "@/lib/finance";

type Config = { currency: string; marketing_fee_rate: number; min_deposit_minor: number; min_active_balance_minor: number };

export const Route = createFileRoute("/app/admin")({
  head: () => ({ meta: [{ title: "Admin control centre — Kaliza" }, { name: "description", content: "Platform operations and configurable financial policy." }] }),
  component: AdminPage,
});

function AdminPage() {
  const qc = useQueryClient();
  const access = useQuery({
    queryKey: ["admin-access"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return false;
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", auth.user.id);
      if (error) throw error;
      return (data ?? []).some((item) => item.role === "admin");
    },
  });
  const config = useQuery({
    queryKey: ["admin-platform-config"],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_config")
        .select("currency, marketing_fee_rate, min_deposit_minor, min_active_balance_minor").eq("id", true).single();
      if (error) throw error;
      return data as Config;
    },
  });
  const metrics = useQuery({
    queryKey: ["admin-overview"],
    enabled: access.data === true,
    queryFn: async () => {
      const [businesses, deposits] = await Promise.all([
        supabase.from("businesses").select("id", { count: "exact", head: true }),
        supabase.from("deposits").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      if (businesses.error || deposits.error) throw new Error("Platform overview could not be loaded.");
      return { businesses: businesses.count ?? 0, pendingDeposits: deposits.count ?? 0 };
    },
  });
  const [feePercent, setFeePercent] = useState("");
  const [minimumDeposit, setMinimumDeposit] = useState("");
  const [minimumBalance, setMinimumBalance] = useState("10");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!config.data) return;
    setFeePercent(String(Number(config.data.marketing_fee_rate) * 100));
    setMinimumDeposit(String(Number(config.data!.min_deposit_minor) / 100));
    setMinimumBalance(String(Number(config.data!.min_active_balance_minor) / 100));
  }, [config.data]);

  const save = useMutation({
    mutationFn: async () => {
      const fee = Number(feePercent);
      const deposit = Number(minimumDeposit);
      const balance = Number(minimumBalance);
      if (!Number.isFinite(fee) || fee < 0 || fee >= 100) throw new Error("Marketing fee must be between 0 and 100 percent.");
      if (!Number.isFinite(deposit) || deposit <= 0) throw new Error("Minimum deposit must be greater than zero.");
      if (!Number.isFinite(balance) || balance < 0) throw new Error("Minimum active balance cannot be negative.");
      const { error } = await supabase.from("platform_config").update({
        marketing_fee_rate: fee / 100,
        min_deposit_minor: Math.round(deposit * 100),
        min_active_balance_minor: Math.round(balance * 100),
        updated_at: new Date().toISOString(),
      }).eq("id", true);
      if (error) throw new Error("Configuration could not be saved. Confirm that your account has admin access.");
    },
    onSuccess: async () => {
      setNotice("Financial configuration saved.");
      setErrorText(null);
      await qc.invalidateQueries({ queryKey: ["admin-platform-config"] });
    },
    onError: (error) => { setNotice(null); setErrorText(error instanceof Error ? error.message : "Save failed."); },
  });

  if (access.isLoading) return <p className="py-12 text-sm text-muted-foreground">Checking administrator access…</p>;
  if (access.isError) return <p role="alert" className="py-12 text-sm text-destructive">Administrator access could not be verified.</p>;
  if (!access.data) return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <ShieldCheck className="mx-auto h-9 w-9 text-muted-foreground" />
      <h1 className="mt-4 text-2xl font-semibold">Administrator access required</h1>
      <p className="mt-2 text-sm text-muted-foreground">This area is restricted to accounts with the admin role. Access is checked against Supabase, not the browser interface.</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-9">
      <header>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"><ShieldCheck className="h-4 w-4" /> Platform administration</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Control centre</h1>
        <p className="mt-2 text-sm text-muted-foreground">Operational visibility and financial policies. Sensitive values are enforced by Supabase RLS and server-side services.</p>
      </header>

      <section className="grid gap-5 sm:grid-cols-2">
        <div className="border-b border-border/70 pb-5 sm:border-b-0 sm:border-r sm:pr-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"><Building2 className="h-4 w-4" /> Businesses</div>
          <p className="num mt-3 text-4xl font-semibold">{metrics.data?.businesses ?? "—"}</p>
          <p className="mt-1 text-xs text-muted-foreground">Business profiles in the platform</p>
        </div>
        <div className="pb-5 sm:pl-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"><AlertTriangle className="h-4 w-4" /> Pending deposits</div>
          <p className="num mt-3 text-4xl font-semibold">{metrics.data?.pendingDeposits ?? "—"}</p>
          <p className="mt-1 text-xs text-muted-foreground">Awaiting server-side payment verification</p>
        </div>
      </section>

      <section className="border-t border-border/70 pt-7">
        <div className="mb-6"><h2 className="text-xl font-semibold">Financial configuration</h2><p className="mt-1 text-sm text-muted-foreground">Changes apply to future deposits. Existing ledger entries retain their original fee calculation.</p></div>
        {config.isLoading ? <p className="text-sm text-muted-foreground">Loading platform configuration…</p> : config.isError ? <p role="alert" className="text-sm text-destructive">Platform configuration could not be loaded.</p> : (
          <>
            <div className="grid gap-5 md:grid-cols-3">
              <div className="space-y-2"><Label htmlFor="fee">Marketing fee (%)</Label><Input id="fee" type="number" min="0" max="99.99" step="0.01" value={feePercent} onChange={(e) => setFeePercent(e.target.value)} /><p className="text-xs text-muted-foreground">Deducted from gross ad deposits.</p></div>
              <div className="space-y-2"><Label htmlFor="deposit">Minimum deposit ({config.data!.currency})</Label><Input id="deposit" type="number" min="0.01" step="0.01" value={minimumDeposit} onChange={(e) => setMinimumDeposit(e.target.value)} /><p className="text-xs text-muted-foreground">Smallest deposit accepted by the platform.</p></div>
              <div className="space-y-2"><Label htmlFor="balance">Minimum active balance ({config.data!.currency})</Label><Input id="balance" type="number" min="0" step="0.01" value={minimumBalance} onChange={(e) => setMinimumBalance(e.target.value)} /><p className="text-xs text-muted-foreground">Below this threshold, eligible marketing must pause.</p></div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-muted-foreground">Current minimum deposit: {formatMoney(config.data!.min_deposit_minor, config.data!.currency)} · Active balance threshold: {formatMoney(config.data!.min_active_balance_minor, config.data!.currency)}</p>
              <Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save financial policy</Button>
            </div>
          </>
        )}
        {errorText && <p role="alert" className="mt-4 text-sm text-destructive">{errorText}</p>}
        {notice && <p role="status" className="mt-4 flex items-center gap-2 text-sm text-success"><Check className="h-4 w-4" /> {notice}</p>}
      </section>
      <p className="rounded-xl border border-border/70 px-4 py-3 text-xs leading-5 text-muted-foreground">This control centre currently exposes the financial settings that exist in the live schema. Subscription plans, AI credit policy, provider health, withdrawals, campaign controls, memory administration and audit logs are not yet wired into this repository and are not represented as operational here.</p>
    </div>
  );
}
