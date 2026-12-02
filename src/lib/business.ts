import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { summariseLedger, type LedgerType } from "./finance";

export interface Business {
  id: string;
  name: string;
  business_type: string | null;
  description: string | null;
  location: string | null;
  website: string | null;
  products: string | null;
  pricing: string | null;
  target_customers: string | null;
  goals: string | null;
  challenges: string | null;
  brand_preferences: string | null;
  marketing_status: string;
}

export const businessesQuery = queryOptions({
  queryKey: ["businesses"],
  queryFn: async () => {
    const { data, error } = await supabase.from("businesses").select("*").order("created_at");
    if (error) throw new Error("Could not load your businesses");
    return (data ?? []) as Business[];
  },
});

export const walletQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["wallet", businessId],
    queryFn: async () => {
      const [{ data: ledger, error }, { data: deposits }] = await Promise.all([
        supabase
          .from("ledger_entries")
          .select("entry_type, amount_minor")
          .eq("business_id", businessId),
        supabase
          .from("deposits")
          .select("id, created_at, currency, gross_minor, fee_rate, fee_minor, net_minor, status")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false }),
      ]);
      if (error) throw new Error("Could not load wallet");
      return {
        summary: summariseLedger(
          (ledger ?? []) as { entry_type: LedgerType; amount_minor: number }[],
        ),
        deposits: deposits ?? [],
      };
    },
  });

const KEY = "kaliza.activeBusiness";
const listeners = new Set<(id: string | null) => void>();

export function setActiveBusiness(id: string) {
  localStorage.setItem(KEY, id);
  listeners.forEach((l) => l(id));
}

/** Active business for all business-specific screens; falls back to the first one. */
export function useActiveBusiness() {
  const { data: list = [], isLoading, error } = useQuery(businessesQuery);
  const [stored, setStored] = useState<string | null>(null);
  useEffect(() => {
    setStored(localStorage.getItem(KEY));
    listeners.add(setStored);
    return () => {
      listeners.delete(setStored);
    };
  }, []);
  const active = list.find((b) => b.id === stored) ?? list[0] ?? null;
  return { businesses: list, active, isLoading, error };
}
