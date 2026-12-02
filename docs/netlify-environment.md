# Netlify environment variables

This file describes the variables currently read by server-side code. It does not reveal or verify the values configured in a Netlify site.

## Required for current server-side Supabase and agent code

| Variable | Required now? | Purpose |
|---|---|---|
| `KALIZA_SUPABASE_URL` | Yes, for server-side agent/admin operations | Supabase project URL |
| `KALIZA_SUPABASE_PUBLISHABLE_KEY` | Yes, for agent token verification | Public/publishable Supabase key |
| `KALIZA_SUPABASE_SERVICE_ROLE_KEY` | Yes, for business-scoped server persistence | Supabase service-role secret; never expose to browser code |
| `OPENROUTER_API_KEY` | Yes, only when agent inference is enabled | OpenRouter server API key |
| `KALIZA_APP_URL` | Optional | Canonical app URL sent as the OpenRouter HTTP referer |

## Feature flags

Set these explicitly to false until server-side credit reservation, usage settlement, retail pricing, daily allowance grants and failed-task reversals have been implemented and verified:

- `KALIZA_AGENT_ENABLED=false`
- `KALIZA_AGENT_BILLING_ENFORCED=false`

Do not enable paid inference just because the OpenRouter key exists.

## Signup and browser Supabase configuration

Registration now uses the normal Supabase public `auth.signUp()` flow. It no longer calls the admin API and therefore does not require `KALIZA_SUPABASE_SERVICE_ROLE_KEY` just to create an account.

The browser Supabase URL and publishable key are currently defined in `src/lib/supabase-config.ts`, not read from Netlify environment variables. They are public client configuration, not secrets. Supabase email-confirmation settings determine whether a new user receives an email and must confirm before the app creates a signed-in session.

## Not yet required

Superclerk, Bird and Flutterwave credentials are not listed because their production server-side workflows have not yet been implemented in this repository. Do not add guessed variable names or secrets until the integration code defines them.

## Netlify UI

Open **Netlify → Site configuration → Environment variables** (or **Project configuration → Environment variables**, depending on the current UI). Add the names above as server/runtime environment variables and trigger a new deploy after changes. Keep the service-role and OpenRouter keys secret and scoped to the correct deploy contexts.

This repository cannot read your Netlify site's configured secret values. Verify presence in the Netlify UI; never paste secret values into chat or commit them to Git.
