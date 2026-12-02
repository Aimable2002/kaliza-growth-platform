# Kaliza agent service deployment notes

## Current behavior

The agent UI is business-scoped. The server verifies the signed-in user, verifies ownership of the selected business, builds context only from that business profile, and stores conversations/messages against that business. Inference is routed through OpenRouter Auto Router (openrouter/auto); the OpenRouter credential is read only on the server.

The agent is intentionally disabled by default. Do not enable paid inference until the platform's server-side credit reservation, usage settlement, failed-task reversal, and configurable retail pricing are implemented and tested.

## Database

Apply db/migrations/0002_business_agent_memory.sql through the project's Supabase database workflow. It creates business-scoped conversation and message tables. Authenticated clients have read-only access governed by RLS; writes are performed by the server service role.

## Server environment

Required when the complete billing path is ready:

- KALIZA_SUPABASE_URL
- KALIZA_SUPABASE_PUBLISHABLE_KEY
- KALIZA_SUPABASE_SERVICE_ROLE_KEY
- OPENROUTER_API_KEY
- KALIZA_APP_URL (optional, used as the OpenRouter application origin)

Enable flags:

- KALIZA_AGENT_ENABLED=true
- KALIZA_AGENT_BILLING_ENFORCED=true

**Do not set the billing flag merely to make the chat work.** The current repository does not yet implement the complete credit reservation/settlement system, daily free-credit grant, subscription allowance, retail markup calculation, or failed-task reversal. Keep the agent disabled until those safeguards are in place.

## Important remaining integrations

The agent service does not launch campaigns. Meta execution remains a separate Superclerk integration and must verify provider responses before showing an action as successful. Flutterwave payment verification, Bird notifications, Superclerk Meta operations, durable usage accounting, and the admin configuration centre require their own server-side implementation and credentials. No provider connection is inferred from the presence of an environment variable alone.
