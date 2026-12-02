# Kaliza operations runbook

## Database rollout

Apply migrations in order:

1. `db/migrations/0001_core.sql`
2. `db/migrations/0002_business_agent_memory.sql`
3. `db/migrations/0003_operations_engine.sql`

Do not enable payments, paid inference or Meta execution until the migration has completed successfully and the RLS / RPC checks below pass.

## Provider configuration

Flutterwave v4 handles one-time advertising deposits and AI top-ups. Flutterwave's recurring payment-plan/subscription endpoints are currently documented under v3, so Kaliza uses the same Flutterwave account's v3 API only for creating and cancelling recurring plans and for their renewal webhooks. The subscription's initial and recurring card payments are verified server-side before credit allocation.

Set local credentials in the ignored `.environment` file copied from `.environment.example`. Set production credentials in Netlify environment variables. The project never stores real secrets in Git.

- Flutterwave: use v4 sandbox first. Configure the `verif-hash` webhook secret and set the webhook URL to the application's Flutterwave webhook handler. A webhook is only a notification; Kaliza re-queries Flutterwave and checks reference, amount, currency and terminal success before allocating funds.
- Superclerk: connect the central Kaliza Meta account in the one Superclerk organization. Set the exact connection ID and ad-account ID. Campaign creation is created PAUSED. Never activate a campaign before its ad sets, creatives, budget reservation and account setup have been checked.
- Bird: configure the workspace, channel and sender approved for the destination countries. A provider 202/accepted response is not a delivery receipt.
- OpenRouter: use Auto Router and require provider usage/cost reporting. Keep the agent disabled until the credit reservation and settlement RPCs have been deployed.

## Feature flags

Keep these disabled until each integration has passed sandbox tests:

- `KALIZA_PAYMENTS_ENABLED`
- `KALIZA_AGENT_ENABLED`
- `KALIZA_META_EXECUTION_ENABLED`
- `KALIZA_NOTIFICATIONS_ENABLED`

The corresponding database platform_config flags are also enforced. Environment flags alone do not authorize admin policy changes.

## Financial invariants

- Advertising fee is deducted from the gross deposit; only net allocation enters the ad wallet.
- Every verified provider payment is posted through `kaliza_complete_payment`, which is idempotent.
- Campaign reservations are separate from actual provider spend.
- A withdrawal freezes marketing and funds immediately; no campaign restarts automatically.
- Never treat a pending payment, a redirect, or a client callback as a completed payment.
- Use compensating ledger entries; never update or delete existing ledger rows.

## Required integration tests before live mode

- Duplicate Flutterwave webhook does not create a second deposit or credit grant.
- Mismatched amount/currency/reference does not credit funds.
- Payment failure does not credit funds.
- Concurrent AI reservations cannot overspend the account.
- Failed AI provider calls release reservations.
- AI settlement returns unused reserved credits to their original bucket.
- Cross-business conversation, memory, campaign, artifact and wallet reads are denied.
- Low balance prevents campaign reservation.
- Withdrawal request pauses eligible campaigns and prevents new marketing actions.
- Manually paused or compliance-disabled campaigns are never automatically resumed.
- Superclerk failure releases campaign reservation and records failure.
- Bird accepted messages are not shown as delivered until a delivery event confirms it.
