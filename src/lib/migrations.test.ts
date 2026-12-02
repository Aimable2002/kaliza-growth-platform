import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(process.cwd(), "db/migrations/0003_operations_engine.sql");
const migration = readFileSync(migrationPath, "utf8");

describe("operations migration contract", () => {
  it("has balanced PostgreSQL dollar-quoted function bodies", () => {
    expect((migration.match(/\$\$/g) ?? []).length % 2).toBe(0);
    expect(migration).not.toMatch(/end\s+\$;/);
    expect(migration).not.toContain("\\n");
  });

  it("creates campaign and withdrawal request keys only after their tables exist", () => {
    const campaigns = migration.indexOf("create table if not exists public.campaigns");
    const campaignKey = migration.indexOf("campaigns_request_id_idx");
    const withdrawals = migration.indexOf("create table if not exists public.withdrawal_requests");
    const withdrawalKey = migration.indexOf("withdrawal_requests_request_id_idx");
    expect(campaigns).toBeGreaterThanOrEqual(0);
    expect(withdrawals).toBeGreaterThan(campaigns);
    expect(campaignKey).toBeGreaterThan(campaigns);
    expect(withdrawalKey).toBeGreaterThan(withdrawals);
  });

  it("creates Meta spend reconciliation storage before its RPC function", () => {
    const table = migration.indexOf("create table if not exists public.meta_spend_reconciliations");
    const fn = migration.indexOf("create or replace function public.kaliza_reconcile_meta_spend");
    expect(table).toBeGreaterThanOrEqual(0);
    expect(fn).toBeGreaterThan(table);
  });

  it("defines the campaign reservation RPC used by the application", () => {
    expect(migration).toContain("create or replace function public.kaliza_reserve_campaign_budget");
    expect(migration).toContain("grant execute on function public.kaliza_reserve_campaign_budget");
  });
});
