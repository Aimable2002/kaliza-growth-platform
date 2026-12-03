# Netlify environment configuration

The repository reads local variables from `.environment` during local development/builds. Netlify does not upload that file; add the same variable names under **Site configuration → Environment variables** for production and each deploy context.

## Supabase

- `VITE_SUPABASE_URL` — public browser project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — public browser publishable key
- `KALIZA_SUPABASE_URL` — server project URL
- `KALIZA_SUPABASE_PUBLISHABLE_KEY` — server-side access-token verification
- `KALIZA_SUPABASE_SERVICE_ROLE_KEY` — server-only privileged database access

## AI and background workers

- `OPENROUTER_API_KEY` — server-only OpenRouter key
- `KALIZA_APP_URL` — canonical deployed application URL
- `KALIZA_WORKER_SECRET` — long random secret protecting the agent and maintenance background functions

## Flutterwave

- `FLUTTERWAVE_CLIENT_ID` — OAuth client ID for v4 API access
- `FLUTTERWAVE_CLIENT_SECRET` — OAuth client secret for v4 API access
- `FLUTTERWAVE_SECRET_KEY` — v3 recurring payment-plan and subscription operations only
- `FLUTTERWAVE_BASE_URL`
- `FLUTTERWAVE_V3_BASE_URL` — recurring plan/subscription operations only
- `FLUTTERWAVE_WEBHOOK_SECRET`

## Superclerk / Meta

- `SUPERCLERK_API_KEY` — the API key identifies the workspace; Kaliza discovers the ready Meta Ads connection and selected assets.

## Bird

- `BIRD_API_KEY` — regional workspace API key (`bk_{region}_...`)
- `BIRD_WORKSPACE_ID` — Bird workspace identifier used for workspace-scoped operations
- `BIRD_BASE_URL` — matching regional host, e.g. `https://eu1.platform.bird.com`
- `BIRD_SMS_ORIGINATOR` — sender ID/number approved for the destination country

Bird must also have the destination country enabled in SMS → Destinations and a sender approved for that destination. Bird returns `202 Accepted`; Kaliza records the SMS as queued, not delivered.

## Feature gates

Keep all values false until database migrations, provider credentials, webhook verification and end-to-end tests are complete:

- `KALIZA_AGENT_ENABLED=false`
- `KALIZA_AGENT_BILLING_ENFORCED=false`
- `KALIZA_PAYMENTS_ENABLED=false`
- `KALIZA_META_EXECUTION_ENABLED=false`
- `KALIZA_NOTIFICATIONS_ENABLED=false`

A feature also requires its corresponding `platform_config` switch to be enabled. Do not enable the AI agent unless atomic credit reservation and settlement are verified.

## Important

- Copy `.environment.example` to `.environment` locally. The actual `.environment` file is ignored by Git.
- Never prefix secrets with `VITE_`; Vite variables are exposed to browser bundles.
- The service-role, OpenRouter, Flutterwave, Superclerk, Bird and worker secrets must remain server-only.
- Netlify configuration cannot be verified from the Git repository. Confirm values and deploy contexts in the Netlify UI; never paste secret values into chat.
- Supabase Auth must allow the production domain and any deploy-preview URLs used for signup testing.
