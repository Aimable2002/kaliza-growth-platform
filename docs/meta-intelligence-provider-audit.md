# Meta Audience Intelligence — Provider Capability Audit

**Audit date:** 2026-12-04  
**Repository reviewed:** `Aimable2002/kaliza-growth-platform`  
**Provider boundary:** Superclerk for Meta Ads; no direct Meta API integration  
**Status:** API connection configured; no campaigns or campaign history exist yet; audience-breakdown capability still requires a read-only probe

## Executive finding

Kaliza already uses Superclerk's `meta_ads_get_insights` tool to retrieve Meta campaign performance. The current synchronization is campaign-level and does not yet collect audience or geographic breakdown rows for cross-business intelligence.

Superclerk's current public documentation describes both:
- A typed `meta_ads_get_insights` tool for bounded Meta Ads performance reports.
- A native Meta Marketing API proxy through the same connection.

Meta's Insights API supports breakdown dimensions including age, gender, country and region, subject to field compatibility, account permissions, attribution configuration and Meta's breakdown restrictions.

Therefore, the likely gap is not a missing advertising provider. It is that Kaliza's current sync asks for campaign-level metrics only and does not yet ingest the additional provider-supported breakdowns needed for cross-business analysis.

## What the current code does

### Superclerk adapter

File: `src/lib/superclerk.server.ts`

- Calls Superclerk at `https://api.superclerk.com/v1`.
- Uses the configured `SUPERCLERK_API_KEY`.
- Resolves the ready Meta Ads connection through Superclerk.
- Uses the typed `meta_ads_get_insights` tool as an allowlisted read operation.
- Handles asynchronous Superclerk runs and provider errors.
- Does not call Meta Graph API directly.

### Current campaign sync

File: `src/lib/campaigns.functions.ts`, `syncMetaCampaignInsightsForBusiness`

Current insights request:
- `level: campaign`
- Fields: `campaign_id`, `campaign_name`, `impressions`, `reach`, `clicks`, `spend`, `actions`, `frequency`, `date_start`, `date_stop`
- Date preset: `last_30d`
- Daily time increment
- Paginates up to five pages, with a page size of 100

The sync maps returned provider campaign IDs to Kaliza's existing business-owned campaign records. It then:
- Reconciles provider spend into the existing advertising ledger.
- Upserts daily campaign metrics into `public.campaign_performance`.
- Retains the provider row in `raw_metrics`.

### Existing data model limitation

Migration `db/migrations/0003_operations_engine.sql` defines `public.campaign_performance` with a unique constraint on `(campaign_id, date)`.

That is suitable for the current one-row-per-campaign-per-day report. It is not suitable for multiple age, gender, country or region rows for the same campaign and date. Do not overload this table or change its uniqueness semantics in a way that breaks existing campaign reporting and wallet reconciliation.

If live provider verification confirms audience/geographic breakdown support, store those additional source observations in a separate, business-scoped breakdown/observation structure designed for multiple dimension rows. That store should be an ingestion substrate for Kaliza intelligence, not another customer-facing Meta analytics dashboard.

## Provider capabilities verified from public documentation

Superclerk's Meta Ads integration documentation describes:
- Typed `meta_ads_get_insights` reporting.
- A native proxy for the connected authorization's Meta Marketing API.
- A read-only insights report flow and bounded report results.

Superclerk's proxy documentation describes a GET proxy through a selected connection, with provider credentials injected by Superclerk. The provider path omits the Graph API version because Superclerk pins it. Every proxy request requires an idempotency key, including GET.

Meta's current Insights API documentation lists `age`, `gender`, `country` and `region` as available breakdown dimensions. Meta also restricts some combinations and some off-Meta action metrics when particular breakdowns are used. A successful campaign-level query does not prove that every breakdown/metric combination will work.

## What is not verified yet

Public provider documentation does not prove that the currently connected Kaliza Superclerk account:
- Has the required live Meta authorization and scopes for every desired breakdown.
- Can return each breakdown for the current account, campaign objective and date range.
- Returns all desired dimensions in the exact typed-tool input/output shape currently expected by Kaliza.
- Has sufficient campaign history and volume for privacy-safe cross-business aggregates.

A live read-only capability probe is required before implementing a production ingestion path. Do not make a campaign write, change a budget, or alter any live ad during this probe.

## Required next step

Run a controlled, read-only verification through the existing Superclerk connection:

1. Confirm the connection and selected ad account.
2. Query a bounded date range for the same campaign-level metrics currently used.
3. Query supported breakdowns separately (initial candidates: age, gender, country and region), using only provider-documented request shapes.
4. Record the provider response, errors, empty-result behavior, pagination, metric compatibility and data freshness.
5. Verify that returned rows can be linked to the correct Kaliza campaign and business without exposing source business identity to other tenants.
6. Record the confirmed capability matrix and only then implement the missing ingestion/storage layer.

Do not request or store individual ad-interaction identities. The intended intelligence uses provider-reported aggregate dimensions and performance, not lists of people.

## Architecture boundary

- Superclerk remains the Meta provider.
- Kaliza does not recreate Meta Ads reporting or optimization.
- Kaliza may persist provider-sourced observations needed for its own cross-business analysis, preserving source metric definitions, time range, account/campaign ownership, retrieval time and provenance.
- Raw provider observations remain business-scoped.
- Shared intelligence is generated only from eligible, consented, privacy-reviewed aggregates.
- Paid business data remains private by default; free-plan contribution requires clear, scoped and legally reviewed terms.
- Recommendations must distinguish direct category evidence from cross-category hypotheses and must not claim causation or guaranteed sales.


## Kaliza intelligence pipeline status (2026-12-04)

Migrations 0032–0034 now add an opt-in, privacy-preserving cohort layer over existing campaign performance rows:

- Each business starts excluded. Its owner must explicitly opt in before its campaign-rate observations can contribute.
- Only category/objective-level distributions are published: click-through rate, click-to-result rate and average frequency.
- Publication requires the administrator-configured minimum number of consenting businesses and minimum daily evidence per contributing business.
- Shared rows contain no business IDs, campaign IDs/names, customer identities or absolute spend.
- Consent revocation refreshes the aggregate immediately; patterns below the minimum cohort threshold are unpublished.
- Benchmarks expire according to an administrator-configured TTL.
- Opportunities may compare a business's own objective-level metrics with the anonymized cohort's lower quartile only after the business meets the same minimum evidence-day threshold.

This does **not** verify or ingest age, gender, country or region breakdowns. The live read-only Superclerk probe remains a separate required step. The owner has confirmed that the Superclerk and Meta Ads API connections are established. There are no campaigns yet, so campaign-level performance data and historical audience breakdowns are not available. Keep campaign-derived benchmarks empty until real observations exist. The intelligence publishing switch remains off by default; do not enable it until the live Superclerk health check and the provider capability matrix are confirmed.
