# Roadmap — Kaliza implementation and release status

Repository: `Aimable2002/kaliza-growth-platform`  
Branch: `main`  
Latest work: agent-task lifecycle hardening, private platform configuration access, low-balance campaign pause/resume safety, and production CI verification.

## Implemented in code

- [x] Repository and database audit: all public tables have RLS enabled; all have policies; sensitive security-definer RPCs are not executable by anon/authenticated roles. Live provider verification is tracked separately below.
- [x] Agent background-task lifecycle: queued status migration, failure finalization, attention state for uncertain provider outcomes, and stale rate-limit lease cleanup keyed by the original request ID.
- [x] Agent implementation: OpenRouter-backed business agent, business-scoped conversation history, credit reservation/settlement, tool execution and task status.
- [x] Business memory implementation: business_id-scoped retrieval, facts, conversations and artifacts; provenance and review states are persisted.
- [x] Design system and responsive app shell: Kaliza brand tokens, typography, custom workspace hierarchy, business switcher, desktop sidebar and mobile bottom navigation.
- [x] Main product workflows: Home, Campaigns, Business knowledge, Wallet, Billing, Settings, Notifications and Admin control centre are implemented.
- [x] Initial intelligence workspace screens: Business Intelligence, Opportunities and Strategy Center; screens use tenant-scoped stored knowledge and existing campaign observations, and distinguish measured evidence from hypotheses.
- [x] Privacy-preserving cross-business intelligence foundation: explicit per-business opt-in, immediate revocation, aggregate-only cohort distributions, minimum contributor and observation thresholds, expiring benchmarks, and service-role-only refresh.
- [x] Admin controls for intelligence publishing, cohort thresholds, lookback window, benchmark expiry, and manual refresh; publishing remains gated by Superclerk server configuration.
- [x] Business Intelligence UI shows opt-in status and only published category-level benchmarks; raw campaign rows, business identity, and absolute spend are not exposed through shared results.
- [x] Live Supabase migrations 0032–0034 applied and verified; source changes, business classification changes, campaign objective changes and consent revocation refresh the aggregate cohort engine.
- [x] Controlled transaction regression test confirms aggregate metrics publish at the configured cohort threshold, only the signed-in owner can read their own consent row, published benchmarks remain aggregate-only, and revoking consent retracts under-threshold patterns immediately.
- [x] Opportunities compare each business's own campaign rates with eligible anonymized cohort distributions, only after the configured per-business evidence-day threshold is met; results are framed as investigation prompts, not causal conclusions.
- [x] Campaign safety: campaign budget reservation, pause/resume, spend reconciliation, withdrawal freeze, minimum-balance enforcement, and automatic resume restricted to campaigns paused by the low-balance policy. Withdrawal retries preserve terminal states and uncertain pauses preserve the campaign's prior state.
- [x] Finance and credits: gross/fee/net advertising deposit ledger, Flutterwave payment verification flow, AI daily allowance, subscription and purchased credits, reservation and settlement.
- [x] Admin configuration and audit: dynamic platform configuration, billing plans/packages, user roles, withdrawal and payment reconciliation, audit events.
- [x] Platform configuration privacy: customer roles can read only safe operational columns; provider rates and internal commercial settings are read through an admin-authorized server function.
- [x] Column-level write security: customer sessions can edit business profile fields but cannot change marketing state, artifact processing outcomes, withdrawal states or notification contents.
- [x] Column-level read security: provider costs, raw payment payloads, internal generation job IDs and administrator withdrawal notes are not exposed through customer database queries.
- [x] Withdrawal database lifecycle tested: request replay, single ledger freeze, required admin note and payout reference, terminal-state protection, exact ledger release/payment and no automatic campaign restart.
- [x] Scalable wallet totals: Postgres aggregate RPC replaces API-limited full-ledger reads for wallet display, low-balance alerts, campaign pause/resume and reconciliation.
- [x] Core schema objects from migration 0001 are present and verified; recorded Supabase migrations 0002–0031 are applied.
- [x] GitHub CI on the latest implementation commit: formatting, type check, lint, unit tests and production build all passed.

## Still required before production enablement

- [ ] Perform real-device mobile, keyboard-navigation, screen-reader and page-by-page accessibility review.
- [x] Conversation-style progressive onboarding: one prompt at a time, answer transcript, skip and early start with partial business details.
- [x] Private server-persisted onboarding drafts with automatic restore, autosave and cleanup after business creation; optional starting budgets use configured currency precision and retain the currency code.
- [x] Replace the fixed onboarding questionnaire with an agent-led adaptive interview: create a business from essential details, then let the business agent ask one context-aware question at a time and save confirmed answers to that business's knowledge.
- [x] Run two-business RLS integration checks for conversations, business knowledge, uploaded artifacts and wallet access; preserve the reproducible rollback-safe test in `db/tests/tenant_isolation.sql`.
- [ ] Verify live OpenRouter text, image, video and embedding requests with the deployed server credentials.
- [x] Superclerk/Meta API connection is configured. No campaigns have been created yet.
- [ ] Validate selected ad-account metadata and permissions, then test campaign creation, pause/resume, insights and delayed-spend reconciliation with a controlled non-production campaign after launch.
- [ ] Verify which audience/geographic breakdowns the connected Superclerk account exposes. No audience-breakdown ingestion or live capability is claimed until a read-only provider probe confirms the exact fields and request compatibility.
- [ ] Verify Flutterwave checkout, signed webhook, duplicate delivery, top-up settlement, subscription renewal and cancellation.
- [ ] Verify Bird OTP delivery, SMS notifications and preference handling.
- [ ] Verify Netlify scheduled maintenance and background task functions against the live deployment.
- [ ] Enable feature gates only after each provider workflow has passed its live verification.
- [ ] Enable Supabase leaked-password protection; the current Supabase security advisor reports it as the remaining warning.

## Current connected-project state

- Supabase project is active and its database/schema operations are healthy; migrations 0032–0037 are applied.
- Superclerk/Meta API connection is configured, but there are no campaigns or historical campaign observations yet. Campaign analytics and campaign-derived success patterns correctly remain empty.
- The cross-business benchmark publisher is disabled by default. It requires explicit business opt-in, an administrator enablement and a successful Superclerk health check. With no campaigns, there are currently no eligible campaign benchmarks to publish.
- Platform feature switches are currently off for the agent, payments, Meta execution and notifications.
- Integration health records currently show Supabase healthy; Superclerk, Flutterwave and Bird disabled; OpenRouter not yet verified.
- The business-local learning engine is available before campaigns through recorded growth experiments; it does not depend on cross-business publishing. No live campaign action was executed during this build; deployment remains controlled by the existing hosting pipeline.

## Deferred

- Crypto deposits remain deferred as requested.
- Google Ads and all non-Meta ad platforms remain out of scope.
- Website creation/hosting and organic social publishing remain out of scope.

## Current reference-layout review

- [x] Reviewed all ten supplied references and corrected Home, Agent and Campaigns composition, navigation, spacing and mascot presentation without adding unsupported controls.
- [x] Verified signed-in layouts at 360, 390, 768, 1280 and 1536px: no horizontal overflow; Agent composer reachable; suggestions, history, business panel, Escape, campaign tabs, builder open/close and protection expansion work. Navigation regression test passed; no browser page errors. No paid inference or Meta campaign execution was tested in this presentation-only review.
