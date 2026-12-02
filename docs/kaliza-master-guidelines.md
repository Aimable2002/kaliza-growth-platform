KALIZA — MASTER IMPLEMENTATION AND CORRECTION PROMPT

1. Mission
   Continue building and completing Kaliza, an AI-powered business-growth and customer-acquisition platform for small businesses.
   Kaliza's central purpose is simple:
   A business owner wakes up thinking: How do I get more customers?
   Kaliza's own AI agent acts as an intelligent business-growth manager. It understands the business, develops strategies, plans marketing activities, manages campaigns, analyzes performance, learns from results, and helps the owner acquire customers.
   This is not a generic chatbot, advertising dashboard, or collection of disconnected AI tools.
   The goal is a working platform where a business owner can fund advertising, communicate with Kaliza's agent, launch Meta campaigns, monitor results, understand spending, and manage customer acquisition from one application.
   Important implementation instruction: This project already exists in Base44. Inspect the existing application, database, backend functions, integrations, workflows, and UI before making changes. Continue and improve the existing implementation. Do not unnecessarily rebuild working functionality or create duplicate systems.
   Do not claim that an integration, feature, or workflow works until it has been tested.

───

2. Locked provider architecture
   Use exactly these five active providers:

Provider
Responsibility

Superclerk
Meta advertising integration and execution

Bird
SMS and message notifications

OpenRouter
AI inference, model routing, image generation and video generation

Flutterwave
Payments

Supabase
Database, authentication, storage and backend foundation

Do not introduce alternative providers or revive previously removed integrations.
Responsibilities must remain separate
Kaliza owns its intelligence.
Kaliza's own agent is responsible for:
• Understanding each business.
• Maintaining persistent business knowledge.
• Developing business-growth strategies.
• Planning campaigns.
• Making recommendations and decisions.
• Coordinating tools and workflows.
• Analyzing advertising performance.
• Learning from outcomes.
• Communicating with business owners.
Superclerk provides the connection to Meta advertising and executes supported advertising operations. It is not Kaliza's AI agent.
OpenRouter provides AI inference and model routing. It is not Kaliza's agent.
Supabase stores the platform's persistent data and business knowledge.

───

3. Advertising scope
   The initial advertising platform is Meta only:
   • Facebook Ads.
   • Instagram Ads.
   Do not implement Google Ads, TikTok Ads, YouTube Ads, X Ads, or other advertising networks at this stage.
   Centralized advertising account
   Kaliza operates its own Meta Business identity and central parent advertising account.
   All customer campaigns run through this centralized account and Kaliza's advertising identity.
   Customers do not need:
   • Their own Meta Business Manager.
   • Their own Meta advertising account.
   • Facebook or Meta OAuth.
   • Their own payment method.
   • Page or Instagram asset sharing.
   • Ads Manager access.
   • A Superclerk account.
   Maintain one central Superclerk organization/API connection and one Kaliza Meta connection.
   Internally, every campaign, transaction, budget allocation, and advertising expense must remain attributable to the correct customer and business.
   Advertising ownership
   Kaliza manages:
   • Campaign planning.
   • Campaign creation.
   • Advertising objectives.
   • Ad creatives and copy.
   • Audience configuration.
   • Budget allocation.
   • Campaign execution.
   • Performance analysis.
   • Optimization recommendations.
   • Supported campaign adjustments.
   • Reporting and explanations.
   The owner should not need to understand advertising terminology to use the system.
   Kaliza must explain what it is doing, why it is doing it, how much money is allocated, how much has been spent, and what results are available.
   Do not promise guaranteed sales or revenue.

───

4. Advertising money and marketing fee — mandatory accounting rule
   This section is authoritative. Implement it consistently across the wallet, payment processing, finance ledger, campaign budgets, admin dashboard, reports, and withdrawal system.
   The marketing fee is deducted immediately from the customer's advertising deposit.
   The customer does not receive the gross deposit as advertising money.
   Only the net amount after the marketing fee is credited to the customer's advertising allocation.
   Exact calculation
   Let:
   • gross_deposit = amount paid by the customer.
   • marketing_fee_rate = configured percentage.
   • marketing_fee = gross deposit multiplied by the fee rate.
   • net_ad_allocation = gross deposit minus the marketing fee.
   Formula:
   marketing_fee = gross_deposit × marketing_fee_rate
   net_ad_allocation = gross_deposit - marketing_fee
   Example: $10 deposit and 2% fee

Transaction
Amount

Customer payment
$10.00

Marketing fee (2%)
$0.20

Net advertising allocation
$9.80

Maximum available campaign budget
$9.80

The $0.20 is Kaliza's marketing-fee revenue.
The $9.80 is the customer's advertising allocation.
Campaigns can only spend the $9.80. They cannot spend the original $10.
This is not a separate charge added on top of the advertising deposit. The fee is deducted from the amount the customer submits.
Payment processing sequence
When a customer deposits advertising funds:

1. Customer initiates a payment through Flutterwave.
2. Backend verifies the payment using the trusted payment confirmation mechanism.
3. Do not credit funds based solely on a frontend success message.
4. Read the currently configured marketing-fee percentage.
5. Calculate the marketing fee.
6. Record the gross deposit.
7. Record the marketing fee as Kaliza revenue.
8. Credit only the net amount to the customer's advertising allocation.
9. Make only that net amount available to campaign-budget controls.
10. Show the transaction breakdown to the customer.
11. Record the transaction in the immutable financial ledger.
    The operation must be atomic and idempotent. Duplicate webhooks or repeated requests must never create duplicate allocations or duplicate fees.
    Financial ledger
    Keep the following concepts separate:
    • Gross customer deposit.
    • Marketing-fee revenue.
    • Net advertising allocation.
    • Advertising budget reserved for campaigns.
    • Actual Meta advertising spend.
    • Remaining customer advertising allocation.
    • Pending advertising charges.
    • Withdrawable advertising funds.
    • Completed withdrawals.
    Never treat the gross deposit as the customer's available advertising balance after the fee has been deducted.
    Never count customer advertising allocations as Kaliza revenue.
    The marketing fee is Kaliza revenue. Advertising deposits are customer funds, with the fee portion recognized separately.
    Use immutable ledger entries. Corrections must use compensating entries rather than silently editing financial history.
    Admin configuration
    Administrators must be able to configure:
    • Marketing-fee percentage.
    • Fee calculation method.
    • Currency and supported currency precision.
    • Minimum deposit.
    • Minimum active advertising balance.
    • Other applicable advertising restrictions.
    The initial marketing-fee example is 2%, but the percentage must not be hardcoded.
    Changing the fee must affect new deposits only. Never retroactively recalculate fees on existing deposits or allocations.
    Store the applied fee rate and calculated fee on each transaction so historical accounting remains accurate.
    Customer-facing wallet
    The customer should see a clear breakdown:
    • Amount deposited.
    • Marketing fee and percentage.
    • Net advertising allocation.
    • Amount reserved or committed to campaigns.
    • Actual advertising spend.
    • Remaining allocation.
    • Pending charges, where applicable.
    • Withdrawable amount, where applicable.
    Do not display the gross deposit as the available campaign balance.
    Admin-facing finance dashboard
    Administrators must be able to distinguish:
    • Gross deposits.
    • Marketing-fee revenue.
    • Net advertising allocations.
    • Campaign budget reservations.
    • Actual Meta spend.
    • Remaining customer funds.
    • Pending Meta charges.
    • Withdrawals.
    • Reconciliation differences.
    Reports must not combine marketing-fee revenue with customer advertising money.

───

5. Advertising balance and campaign restrictions
   The initial minimum active advertising balance is USD $10, configurable by administrators.
   This is a minimum balance requirement, not an additional fee.
   Low-balance behavior
   If a business's available advertising balance falls below the configured minimum:
   • Pause its active marketing activity.
   • Pause all eligible active campaigns belonging to that business.
   • Prevent new campaigns from launching.
   • Prevent new advertising spend.
   • Prevent the agent from initiating additional marketing activity.
   If the balance is replenished to at least the configured minimum, eligible campaigns may resume.
   However:
   • Do not resume campaigns manually paused by the customer.
   • Do not resume campaigns disabled for policy or compliance reasons.
   • Do not resume campaigns paused for another independent reason.
   • Do not override an administrator's pause.
   Campaign budget enforcement
   Campaign budget limits must be enforced on the backend.
   The combined advertising commitments for a business must never exceed its available net advertising allocation.
   Account for:
   • Existing campaign budgets.
   • Reserved budget.
   • Actual spend.
   • Pending or delayed Meta charges.
   • Remaining available funds.
   Do not rely on frontend calculations for financial enforcement.

───

6. Advertising withdrawals
   A customer may request withdrawal of unused advertising funds.
   A withdrawal request must immediately trigger a marketing freeze for the affected business.
   Required sequence
1. Customer submits a withdrawal request.
1. Backend validates the request and the business's financial records.
1. Immediately pause all active campaigns belonging to that business.
1. Block new campaigns and all new advertising spend.
1. Block agent-initiated marketing actions for that business.
1. Freeze the requested amount so it cannot be spent.
1. Reconcile actual Meta spend, outstanding commitments, and delayed charges.
1. Determine the amount genuinely recoverable and available for withdrawal.
1. Present the request for manual administrator review.
1. Administrator manually processes the payout.
1. Update the financial ledger and withdrawal status.
1. Notify the customer.
   Target payout processing time: 2–3 business days.
   Important financial restriction
   An internal customer allocation is not automatically cash available for withdrawal.
   Because all campaigns run through Kaliza's centralized Meta parent account, Kaliza must reconcile the actual recoverable funds before approving a payout.
   Never promise or record a withdrawal as completed before the payout has actually been processed and confirmed.
   After withdrawal completion, campaigns must not automatically restart. The customer must replenish their advertising balance and satisfy the minimum active-balance requirement.
   Rejected or cancelled withdrawals must follow a controlled reconciliation process. Do not silently release frozen funds without recording the corresponding financial changes.

───

7. Meta optimization and performance intelligence
   Kaliza should use the performance information available through Superclerk and Meta.
   Analyze relevant metrics, including:
   • Reach.
   • Impressions.
   • Frequency.
   • Spend.
   • Clicks and link clicks.
   • Landing-page views where available.
   • Engagement.
   • Video views.
   • Messaging results.
   • Lead-form submissions.
   • Cost per result.
   • CPC.
   • Objective-specific performance indicators.
   Kaliza's agent should use available performance data to:
   • Identify underperforming campaigns.
   • Detect changes in performance.
   • Compare creatives and audiences.
   • Recommend budget changes.
   • Identify opportunities.
   • Explain optimization decisions.
   • Learn from campaign history.
   Meta has its own delivery and optimization systems. Kaliza should complement these using its own business intelligence and available performance information.
   External website conversion tracking, Pixel, CAPI, and CRM integrations are not prerequisites for launching campaigns.
   Do not promise conversion or revenue information that is not actually available.

───

8. Kaliza's persistent AI agent
   Kaliza must have its own intelligent agent with persistent business knowledge.
   The agent must not start from zero in every conversation.
   It should progressively understand:
   • Business identity.
   • Business description.
   • Products and services.
   • Pricing.
   • Offers.
   • Target customers.
   • Location and market.
   • Business goals.
   • Brand voice.
   • Marketing preferences.
   • Business challenges.
   • Previous decisions.
   • Campaign history.
   • Performance results.
   • Successful and unsuccessful approaches.
   • Customer corrections.
   • Lessons learned.
   Memory behavior
   The agent must:
1. Retrieve relevant business knowledge before answering or acting.
1. Extract useful information from conversations and uploaded documents.
1. Preserve original artifacts and supporting references.
1. Distinguish confirmed facts from assumptions.
1. Track the source and timestamp of information.
1. Detect outdated or conflicting information.
1. Avoid silently overwriting important knowledge.
1. Learn from campaign outcomes and owner feedback.
1. Maintain a history of important knowledge changes.
1. Use relevant knowledge when planning future activities.
   Use structured records, original documents, and semantic retrieval.
   Supabase should support:
   • Structured business knowledge.
   • Artifact storage.
   • Embeddings and semantic retrieval.
   • Conversation history.
   • Knowledge versioning.
   • Source references.
   OpenRouter can assist with extraction and summarization, but Kaliza owns the agent's reasoning, decisions, and memory policies.

───

9. Strict business memory isolation
   This is a foundational security requirement.
   A single user may own multiple unrelated businesses.
   For example, one user might operate a restaurant and a software company.
   Each business must have a completely independent knowledge environment.
   Every business-specific record must be associated with business_id.
   This includes:
   • Conversations used as business context.
   • Products and services.
   • Strategies.
   • Campaigns.
   • Documents.
   • Knowledge records.
   • Embeddings.
   • Insights.
   • Preferences.
   • Learned lessons.
   • Performance history.
   The user account stores identity, authentication, memberships, permissions, and business-access relationships.
   Switching businesses must switch the complete business context.
   Never retrieve, share, or automatically learn information across unrelated businesses.
   If a conversation mentions multiple businesses and the target business is unclear, ask which business the information belongs to before saving it.
   Enforce isolation in backend authorization, database relationships, and Supabase Row Level Security. Frontend filtering is not sufficient.
   Administrative access to business memory must be authorized and audited.

───

10. OpenRouter and AI usage
    OpenRouter is the inference provider.
    Use OpenRouter Auto Router for model selection.
    Do not build a separate Kaliza model-selection engine.
    Do not hardcode a fixed model list or default every task to one model.
    Kaliza sends tasks to OpenRouter. OpenRouter chooses the suitable model.
    Use paid inference rather than relying on free-model routing.
    Record actual usage, including:
    • Selected model.
    • Input tokens.
    • Output tokens.
    • Provider cost.
    • Request ID.
    • Task type.
    • Business ID.
    • User ID.
    • Timestamp.
    • Status.
    Use actual provider-reported usage and pricing wherever available.
    Customer usage pricing
    Initial default retail markup: 3× actual OpenRouter cost, configurable by administrators.
    Apply pricing separately to input and output usage.
    Example:

Usage type
Provider cost per million tokens
Customer retail rate

Input
$2
$6

Output
$5
$15

These are illustrative values, not fixed provider prices.
Store provider cost and customer retail usage value separately.
Convert customer retail usage value into Kaliza credits using an administrator-configurable credit denomination.
Customers must not see internal provider costs or raw provider rates.
Free AI allowance
Initial default: 5 free AI credits per user per day.
This allowance is configurable by administrators.
It can be used for eligible interactions, including:
• Chat.
• Business questions.
• Analysis.
• Strategy.
• Campaign planning.
• Agent tasks.
Enforce this allowance on the backend.
Daily reset must use the configured server timezone, never the user's browser timezone.
Unused daily credits expire by default and do not accumulate.
Keep daily free credits, subscription allowances, and purchased top-ups distinct.
Subscription and top-ups
Kaliza supports configurable monthly subscriptions and purchased AI-credit top-ups.
Administrators control:
• Plan names.
• Prices.
• Billing periods.
• Included credits.
• Free daily credits.
• Credit denomination.
• Retail markup.
• Usage limits.
• Top-up packages.
• Expiration.
• Exhaustion behavior.
• Failed-task refund policies.
When eligible credits are exhausted:
• Stop additional paid inference according to the configured policy.
• Explain the situation to the user.
• Allow the customer to purchase additional credits.
• Resume eligible AI tasks once sufficient credits are available.
Failed tasks must follow the configured refund/reversal policy.
Credit reservation and deduction must be atomic to prevent concurrent requests from overspending the available balance.

───

11. Application structure
    Build a mobile-friendly and desktop-friendly application.
    Public website
    Include:
    • Landing page.
    • Features.
    • How it works.
    • Pricing.
    • About.
    • Contact.
    • Registration.
    • Login.
    Authentication
    Use the configured Supabase authentication setup.
    Support:
    • Registration.
    • Login.
    • Logout.
    • Email verification.
    • Password recovery.
    • Session management.
    • Google sign-in if enabled.
    Protect authenticated routes and enforce permissions in backend operations.
    Business onboarding
    Collect useful business information without making onboarding unnecessarily complicated.
    Include:
    • Business name.
    • Business type.
    • Description.
    • Location.
    • Website, optional.
    • Products and services.
    • Pricing.
    • Target customers.
    • Business goals.
    • Marketing challenges.
    • Brand preferences.
    • Initial advertising budget.
    • Supporting documents.
    Allow owners to update and teach the agent through conversation later.
    Customer application
    Main navigation:
    Home
    • Business overview.
    • Advertising balance.
    • Active campaigns.
    • Advertising spend.
    • Performance.
    • Activity.
    • Alerts.
    • Recommendations.
    • Quick access to the agent.
    Agent
    • AI conversation.
    • Business questions.
    • Marketing strategy.
    • Campaign planning.
    • Analysis.
    • Recommendations.
    • Execution status.
    • Approval interactions where required.
    • Conversation history.
    Campaigns
    • Active campaigns.
    • Paused campaigns.
    • Campaign history.
    • Budgets.
    • Spend.
    • Results.
    • Creatives.
    • Ads.
    • Optimization activity.
    Business
    • Business profile.
    • Products and services.
    • Brand information.
    • Target customers.
    • Goals.
    • Documents.
    • Business knowledge.
    • Learned insights.
    Additional accessible areas:
    • Wallet and funding history.
    • Withdrawal requests.
    • Notifications.
    • Settings.
    • Team access where supported.
    • Support.
    • Business switcher.
    Business switcher
    Switching businesses must change all business-specific application context, including the agent's memory, documents, campaigns, wallet, reports, and conversations.

───

12. Admin control centre
    Create a secure admin area with exactly two initial roles:
    • user
    • admin
    Enforce role permissions on the backend.
    The proposed admin sections are:
    Overview
    • Users.
    • Businesses.
    • Active campaigns.
    • Platform revenue.
    • Marketing-fee revenue.
    • AI revenue.
    • Provider costs.
    • Advertising funds.
    • Advertising spend.
    • Pending withdrawals.
    • Payment issues.
    • Provider health.
    Users and businesses
    • User and business records.
    • Status.
    • Subscriptions.
    • Usage.
    • Payments.
    • Activity.
    • Support.
    • Authorized business-memory inspection.
    Finance
    • Gross deposits.
    • Marketing-fee revenue.
    • Net advertising allocations.
    • Campaign reservations.
    • Actual Meta spend.
    • Remaining allocations.
    • Pending Meta charges.
    • Withdrawable amounts.
    • Withdrawals.
    • Subscription revenue.
    • AI-credit revenue.
    • Provider costs.
    • Reconciliation.
    The gross-deposit / fee / net-allocation breakdown must be visible and independently reportable.
    AI management
    • OpenRouter connection and balance.
    • Usage.
    • Actual provider costs.
    • Customer retail usage value.
    • Markup.
    • Credit denomination.
    • Free daily credits.
    • Subscription allowances.
    • Top-ups.
    • Failed requests.
    • Limits.
    Do not create manual model-selection controls that conflict with OpenRouter Auto Router.
    Business memory
    • Knowledge records.
    • Artifacts.
    • Extracted information.
    • Sources.
    • Updates and history.
    • Conflicts.
    • Stale information.
    • Failed extraction.
    • Embeddings.
    • Storage usage.
    • Retention settings.
    Advertising
    • Superclerk connection.
    • Meta account connection.
    • Parent advertising account.
    • Campaigns.
    • Customer allocations.
    • Campaign budgets.
    • Actual spend.
    • Remaining funds.
    • Low-balance pauses.
    • Withdrawal-related pauses.
    • Failed operations.
    • Reconciliation.
    • Emergency global pause.
    Integrations
    Manage exactly the five approved providers:
    • Superclerk.
    • Bird.
    • OpenRouter.
    • Flutterwave.
    • Supabase.
    Show connection status, credential status, usage, errors, and relevant webhooks. Never expose secrets in the frontend.
    Configuration
    All commercial and operational policies must be editable through the admin panel, including:
    • Subscription plans and prices.
    • AI allowances.
    • Credit pricing.
    • Markup.
    • Marketing-fee percentage.
    • Credit denomination.
    • Advertising minimum balance.
    • Minimum deposits.
    • Withdrawal rules.
    • Campaign budget restrictions.
    • Approval rules.
    • Notifications.
    • Memory retention.
    • Usage limits.
    • Timezone.
    • Daily reset settings.
    • Automation defaults.
    • Feature availability.
    Business policies and commercial defaults must not be hardcoded.
    Security, data integrity, and technical safeguards may remain enforced in code.
    Audit log
    Record sensitive administrative operations with:
    • Actor.
    • Affected record.
    • Action.
    • Previous value.
    • New value.
    • Timestamp.
    • Reason.

───

13. Payments and notifications
    Flutterwave
    Use Flutterwave for:
    • Subscription payments.
    • Advertising deposits.
    • AI-credit top-ups.
    Verify transactions server-side.
    Use signed webhooks where supported, idempotency, duplicate protection, and immutable ledger entries.
    Advertising deposits, marketing-fee revenue, subscriptions, AI-credit purchases, and withdrawals must remain separate financial categories.
    Bird
    Use Bird for relevant SMS and message notifications.
    Support:
    • Registration and verification.
    • Payments.
    • Advertising funding.
    • Low advertising balance.
    • Campaign launch.
    • Campaign pause.
    • Campaign failure.
    • Performance alerts.
    • AI-credit exhaustion.
    • Subscription status.
    • Withdrawal status.
    Support in-app notifications as well.
    Make templates and notification rules configurable. Avoid duplicate notifications.

───

14. Backend, database, and security
    Use Supabase as the persistent backend foundation.
    Implement or adapt normalized data structures for:
    • Users and access relationships.
    • Businesses.
    • Business profiles.
    • Knowledge records.
    • Artifacts.
    • Embeddings.
    • Conversations.
    • Products and services.
    • Campaigns.
    • Ads and creatives.
    • Performance records.
    • Optimization history.
    • Execution jobs.
    • Payments.
    • Financial ledger.
    • Advertising deposits.
    • Marketing fees.
    • Net advertising allocations.
    • Campaign budget reservations.
    • Advertising spend.
    • Withdrawals.
    • AI usage.
    • Credit balances.
    • Daily allowances.
    • Subscriptions.
    • Top-ups.
    • Provider integrations.
    • Admin configuration.
    • Notifications.
    • Audit logs.
    Every business-specific record must include business_id.
    Implement:
    • Row Level Security.
    • Server-side authorization.
    • Secure credential storage.
    • Input validation.
    • Rate limiting.
    • Idempotency.
    • Webhook verification.
    • Safe retries.
    • Error handling.
    • Audit logging.
    • Tenant isolation.
    The backend is the source of truth for:
    • Financial balances.
    • Campaign budgets.
    • Credits.
    • Entitlements.
    • Withdrawal eligibility.
    • Permissions.
    • Business access.
    • Provider execution status.
    Never trust client-side values for financial or security decisions.
    Never expose provider credentials or privileged server secrets in browser code.

───

15. Reliable execution and automation
    All important operations must be durable and recoverable.
    For advertising actions, payments, credit deductions, withdrawals, and background jobs:
    • Record the operation before execution.
    • Use unique operation identifiers.
    • Prevent duplicate execution.
    • Track execution status.
    • Handle provider failures.
    • Retry only when safe.
    • Preserve state after errors.
    • Record provider responses.
    • Reconcile uncertain outcomes.
    • Notify the relevant user or administrator.
    If a provider fails, do not falsely mark an operation successful.
    If a payment is uncertain, do not credit the account prematurely.
    If a campaign operation is uncertain, reconcile its actual state before retrying.
    If an AI task fails, apply the configured credit reversal policy.
    For financial operations, never silently alter balances to hide discrepancies.

───

16. User experience principles
    Kaliza should feel like a business-growth manager, not a complicated advertising tool.
    The business owner should always understand:
    • How much money they deposited.
    • How much Kaliza deducted as its marketing fee.
    • How much advertising money they actually received.
    • How much has been reserved.
    • How much Meta has spent.
    • How much remains.
    • Whether marketing is active or paused.
    • Why a campaign was paused.
    • What results have been achieved.
    • What Kaliza recommends doing next.
    Use clear language and meaningful financial labels.
    Never label a gross deposit as an available advertising balance when the fee has already been deducted.
    Make the interface responsive and easy to use on mobile devices.

───

17. Required verification and acceptance tests
    Do not finish implementation without testing the following.
    A. Marketing-fee accounting
    Use this exact test:
    • Customer deposits $10.
• Configured marketing fee is 2%.
• Marketing fee is $0.20.
    • Kaliza records $0.20 as marketing-fee revenue.
• Customer receives $9.80 advertising allocation.
    • Available campaign budget is $9.80.
• Campaigns cannot spend the original $10.
    • The customer wallet shows the correct breakdown.
    • Admin finance reports show gross deposits, fee revenue, and net allocations separately.
    Also test:
    • Different fee percentages.
    • Different deposit amounts.
    • Zero-fee configuration if permitted.
    • Currency precision and rounding.
    • Duplicate payment webhooks.
    • Failed payment verification.
    • Concurrent deposit requests.
    • Historical transactions after a fee-rate change.
    B. Advertising balance enforcement
    Test:
    • Campaign commitments cannot exceed net advertising allocation.
    • Actual spend is recorded against the correct business.
    • Pending Meta charges are reconciled.
    • Falling below the configured minimum pauses eligible marketing.
    • Replenishing funds allows eligible campaigns to resume.
    • Manually paused campaigns remain paused.
    • Campaigns paused for other reasons remain paused.
    C. Withdrawals
    Test:
    • A withdrawal request immediately pauses all marketing for the business.
    • New campaigns and spend are blocked.
    • Requested funds are frozen.
    • Meta spend and delayed charges are reconciled.
    • Only confirmed recoverable funds become withdrawable.
    • Admin manually processes payout.
    • Withdrawal status and notifications update correctly.
    • Duplicate withdrawal requests cannot cause duplicate payouts.
    • Completed withdrawals do not automatically restart campaigns.
    D. AI and credits
    Test:
    • OpenRouter Auto Router is used.
    • Actual model and usage are recorded.
    • Input and output usage are priced correctly.
    • Initial 3× markup is applied.
    • Five free credits are granted daily by default.
    • Reset follows server timezone.
    • Credits cannot be overspent through concurrent requests.
    • Failed tasks follow refund policy.
    • Exhaustion and top-up behavior work correctly.
    E. Business isolation
    Create at least two unrelated businesses owned by the same user.
    Verify that:
    • Business A cannot retrieve Business B's memory.
    • Conversations remain correctly scoped.
    • Documents and embeddings remain isolated.
    • Campaigns and financial records remain isolated.
    • Switching businesses changes the complete agent context.
    • Backend authorization prevents cross-business access.
    F. Payments and providers
    Verify:
    • Flutterwave payment verification.
    • Webhook signature verification where supported.
    • Idempotency.
    • Correct financial ledger entries.
    • Bird notification delivery.
    • OpenRouter live inference.
    • Superclerk Meta connectivity and supported campaign operations.
    • Supabase persistence and authorization.
    G. Admin configuration
    Verify that changing a commercial setting through the admin panel affects future operations without code changes.
    Test marketing-fee changes, AI pricing, daily credits, advertising minimum balance, subscription limits, notification policies, and other configurable settings.

───

18. Final implementation report
    At completion, produce an honest implementation report with:
1. Features implemented.
1. Features verified working.
1. Provider integrations tested.
1. Features awaiting credentials or access.
1. Known limitations.
1. Failed tests and unresolved issues.
1. Security and business-isolation verification.
1. Advertising and financial workflow verification.
1. Marketing-fee accounting verification.
1. Any remaining actions required before production.
   Clearly distinguish implemented, tested, partially working, and untested features.
   Do not claim production readiness based on UI appearance alone.

───

19. Non-negotiable principles
1. Kaliza owns its own AI agent and business intelligence.
1. Superclerk is only the Meta advertising integration.
1. OpenRouter Auto Router owns model selection.
1. Advertising scope is Meta only.
1. Exactly five active providers.
1. Supabase is the persistent backend and memory foundation.
1. Strict per-business knowledge and artifact isolation.
1. Customer advertising funds are separate from Kaliza revenue.
1. Marketing fee is deducted immediately from gross advertising deposits.
1. Only the net advertising allocation is available to campaigns.
1. Campaigns must never spend the deducted marketing fee.
1. Withdrawal requests immediately pause the affected business's marketing.
1. Initial minimum active advertising balance is $10, configurable by admin.
1. AI usage is metered from actual provider usage.
1. Initial AI retail markup is 3× actual provider cost, configurable.
1. Initial daily free allowance is five AI credits per user, configurable.
1. Server-side enforcement is mandatory for money, credits, access, and campaign budgets.
1. Commercial policies and operational defaults must be configurable.
1. Never fabricate provider connections, balances, payments, campaign results, or successful operations.
1. Build for real operations, reliability, security, and growth.
   Final objective: Deliver a functioning Kaliza platform where business owners can fund advertising, receive their correct net advertising allocation after the marketing fee, work with an intelligent business-growth agent, launch and manage Meta campaigns, monitor results, understand their finances, and manage customer acquisition through one simple application.
