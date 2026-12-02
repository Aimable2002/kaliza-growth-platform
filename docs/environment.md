# Kaliza environment configuration

## Local development

1. Copy `.environment.example` to `.environment`.
2. Fill in credentials issued for the Kaliza project. Do not use credentials from another Supabase project.
3. Run the normal development/build scripts.

The Vite configuration reads `.environment` for local development and build-time browser variables. Server-only variables remain server-side; never prefix secrets with `VITE_`.

## Production (Netlify)

Netlify does not automatically upload local files. Add the same variable names to **Site configuration → Environment variables** for the production site and each deploy context. Do not upload or commit `.environment`.

## Required credentials

| Variable | Scope | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | Browser | Kaliza Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser | Supabase publishable key |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser | Supabase publishable key |
| `KALIZA_SUPABASE_URL` | Server | Supabase project URL |
| `KALIZA_SUPABASE_PUBLISHABLE_KEY` | Server | Verify user access tokens |
| `KALIZA_SUPABASE_SERVICE_ROLE_KEY` | Server secret | Privileged database operations |
| `OPENROUTER_API_KEY` | Server secret | AI inference |
| `FLUTTERWAVE_SECRET_KEY` | Server secret | Flutterwave v4 charges and verification |
| `FLUTTERWAVE_BASE_URL` | Server | Flutterwave v4 sandbox or production API host |
| `FLUTTERWAVE_V3_BASE_URL` | Server | Flutterwave v3 host used only for recurring payment plans/subscriptions |
| `FLUTTERWAVE_WEBHOOK_SECRET` | Server secret | Verify webhook signatures |

| `SUPERCLERK_API_KEY` | Server secret | Meta advertising operations |
| `SUPERCLERK_META_CONNECTION_ID` | Server | Kaliza's central Meta connection |
| `SUPERCLERK_META_AD_ACCOUNT_ID` | Server | Kaliza's central Meta ad account |
| `SUPERCLERK_META_PAGE_ID` | Server | Kaliza's central Facebook Page |
| `BIRD_API_KEY` | Server secret | Transactional SMS |
| `BIRD_WORKSPACE_ID` | Server | Bird workspace |
| `BIRD_SMS_CHANNEL_ID` | Server | Approved SMS sender/channel |
| `BIRD_SMS_ORIGINATOR` | Server | Registered sender identity |
| `KALIZA_APP_URL` | Server | Canonical application URL and provider request origin |
| `KALIZA_WORKER_SECRET` | Server secret | Protect scheduled-to-background worker invocation |

## Feature gates

Keep these false until the corresponding provider setup, database migrations and live end-to-end tests are complete:

- `KALIZA_AGENT_ENABLED`
- `KALIZA_AGENT_BILLING_ENFORCED`
- `KALIZA_PAYMENTS_ENABLED`
- `KALIZA_META_EXECUTION_ENABLED`
- `KALIZA_NOTIFICATIONS_ENABLED`

## Safety

- Never put service-role, OpenRouter, Flutterwave, Superclerk or Bird secrets in browser variables.
- Never commit `.environment`, `.env`, `.env.local`, or real credential values.
- Use provider sandbox/test credentials until payment, webhook, campaign and notification tests pass.
- Do not enable paid inference until the database migrations and atomic credit reservation functions have been applied and verified.
- Provider API credentials are not supplied in source control. The project owner must supply their own provider-issued keys.
