# Kaliza environment configuration

## Local development

1. Copy `.environment.example` to `.environment`.
2. Fill in credentials issued for the Kaliza Supabase project and enabled providers.
3. Run the project scripts.

Vite loads `.environment` from the repository root. The real file is ignored by Git. Never commit it or put server secrets in browser-prefixed variables.

## Production (Netlify)

Netlify does not upload local files. Add the required variables to **Site configuration → Environment variables** for production and each deploy context. Configure the variables from `.environment.example` according to the workflows being enabled.

## Variable scope

Browser-visible configuration:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Server-only Supabase:

- `KALIZA_SUPABASE_URL`
- `KALIZA_SUPABASE_PUBLISHABLE_KEY`
- `KALIZA_SUPABASE_SERVICE_ROLE_KEY`

AI and worker:

- `OPENROUTER_API_KEY`
- `KALIZA_APP_URL`
- `KALIZA_WORKER_SECRET`

Flutterwave:

- `FLUTTERWAVE_CLIENT_ID`
- `FLUTTERWAVE_CLIENT_SECRET`
- `FLUTTERWAVE_SECRET_KEY` — v3 recurring plans/subscriptions only
- `FLUTTERWAVE_BASE_URL`
- `FLUTTERWAVE_V3_BASE_URL`
- `FLUTTERWAVE_WEBHOOK_SECRET`

Superclerk / Meta:

- `SUPERCLERK_API_KEY`
- `SUPERCLERK_META_CONNECTION_ID`
- `SUPERCLERK_META_AD_ACCOUNT_ID`
- `SUPERCLERK_META_PAGE_ID`

Bird:

- `BIRD_API_KEY` — regional workspace API key (`bk_{region}_...`)
- `BIRD_BASE_URL` — matching regional host, e.g. `https://eu1.platform.bird.com`
- `BIRD_SMS_ORIGINATOR` — sender ID/number approved for the destination country

Bird must also have the destination country enabled in SMS → Destinations and a sender approved for that destination. Bird returns `202 Accepted`; Kaliza records the SMS as queued, not delivered.

## Feature gates

Keep all gates false until migrations, credentials, provider connections and live workflow tests are verified:

- `KALIZA_AGENT_ENABLED`
- `KALIZA_AGENT_BILLING_ENFORCED`
- `KALIZA_PAYMENTS_ENABLED`
- `KALIZA_META_EXECUTION_ENABLED`
- `KALIZA_NOTIFICATIONS_ENABLED`

## Security

Never commit `.environment`, `.env`, or real credentials. Never put service-role, OpenRouter, Flutterwave, Superclerk, Bird or worker secrets in `VITE_*` variables. Use provider sandbox credentials until payment, webhook, campaign and notification workflows have passed end-to-end tests.
