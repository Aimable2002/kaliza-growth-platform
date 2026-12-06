<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- Product spec lives in docs/kaliza-master-guidelines.md; follow it for scope and accounting. Why: user's master brief.
- Backend is the user's own Supabase project (secrets KALIZA_SUPABASE_URL, KALIZA_SUPABASE_PUBLISHABLE_KEY, KALIZA_SUPABASE_SERVICE_ROLE_KEY; SUPABASE_ prefix is reserved), not Lovable Cloud. Why: user requirement.
- Money is integer minor units; fee math lives only in src/lib/finance.ts (tested in src/test/finance.test.ts). Why: avoid float drift, one source of truth.
- Metrics show "—" until real data exists; never hardcode financial figures. Why: brief forbids fake data.
- Brand tokens (midnight, deep-navy, mint, cloud, slate-brand) and the Logo components in src/components/brand are the only source of brand color/marks. Why: consistency.
- App screens live under /app (src/routes/app.*.tsx) sharing src/components/app/kit.tsx. Why: one design system.
- Sign-up runs server-side via admin createUser with email_confirm=true (src/lib/auth.functions.ts). Why: owner wants instant log-in on their own Supabase.
- /app layout is the auth gate (ssr:false + beforeLoad getUser). Why: session is in browser storage.

- Home, Agent and Campaigns use semantic workspace tokens; the Agent constrains scrolling to the message area and Campaigns shows status tabs before its optional builder. Why: keep navigation and primary actions reachable at small viewport sizes.
- Shared mascot images are served from public/mascots through KalizaRobot. Why: provide direct static image access on every workspace screen.
