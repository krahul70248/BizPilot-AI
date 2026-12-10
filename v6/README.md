# BizPilot AI 19.0 — Authorized Connections

Founder & Developer: Rahul Kumar

[Start here: business owner guide](docs/getting-started-business-owner.md) — onboarding, offline-to-digital workflow, current architecture and staging limitations.


[Authorized connections](docs/connectors.md) · [Internal security review](docs/security-review-19.md)

[Provider integration guide](docs/connectors.md) · [Internal security review](docs/security-review-18.md)

[Connected operations and security notes](docs/connectors.md)
## Actual operations

The default workspace contains no invented sales or inventory. Record opening stock, supplier receipts, adjustments and multi-line orders to see real revenue, gross profit and purchase-together insights. See [actual workflow](docs/actual-workflow.md).

The guided workspace connects detection, diagnosis, recommendations, assumption-based simulation, owner-approved action and observed outcomes. A premium responsive interface supports both themes; the presentation example is explicitly synthetic. What-if estimates use recorded signals and never claim causal impact.

Production gates remain: independent security review, full recovery drill, real merchant verification, new customer pilot and direct accounting integrations.

## Previous release: BizPilot AI 12.0

Industry-adaptive decision intelligence for small, medium and enterprise businesses. Analyze transaction data, forecast demand, test decisions before spending, and ask a grounded Gemini assistant. The demo uses synthetic transactions; it does not require an external ERP.

## 12.0 — Evidence-to-impact intelligence

- Recorded risk and revenue-leak indicators with evidence coverage, explicit owner approval and observed outcome journal.
- Gemini virtual boardroom with four perspectives in one consent-gated response; numeric reviewed history only.
- Expansion scenario with manual currency assumptions, break-even and profit calculations. No market forecast.
- No autonomous transactions or causal impact claims. Provider approvals, independent audit and production recovery remain pending.

## 11.0 — Launch readiness checklist

- Actual-record onboarding checklist with direct workspace shortcuts and explicit outstanding launch gates.
- Non-destructive private operational export structure validation; validates sales rows, never restores or overwrites data.
- Pilot privacy and responsible-use disclosure; not a finalized legal policy. Account deletion, full database recovery, independent security audit and live provider activation remain pending.
- No public access expansion or automatic transactions.

## 10.1 — Payment workflow usability

- Create an unpaid INR invoice directly in Commerce & payments; the new invoice is selected for attachment.
- Clear eligibility, merchant status, error feedback and links to provider-hosted checkout setup; no fake checkout links.
- Legacy Razorpay sandbox screen directs users to the merchant-owned checkout workflow. Provider credentials, merchant approval and real checkout links are still required.
- No real transactions are initiated by invoice creation.

## 10.0 — Commercial readiness

- Record-based risk and opportunity signals and explicitly approved internal tasks; unusual records are review flags, not fraud determinations.
- Gross-profit digital twin from 30-day recorded sales, with independent revenue and cost scenarios.
- Local appointment request management; no AI telephony or external calendar synchronization.
- Selected business operational JSON export, not a complete backup or restore. Existing CSV import works with compatible exports from external tools; direct connectors remain pending.
- External provider approvals, actual live payments, physical devices, independent audit, legal policy review, account erasure and disaster recovery remain open.

## 9.3 — Multi-gateway merchant center

- Five provider options: Razorpay, Cashfree, PhonePe, Stripe and PayPal.
- Business-scoped merchant setup nicknames with explicit ownership declaration and removal. No API tokens collected; status is not an authenticated provider connection.
- Existing invoice-specific hosted-link workflow now accepts Cashfree payment links and PhonePe hosted checkout URLs on restricted HTTPS hosts; other URL formats are rejected until verified.
- Invoice amounts remain INR in this module. Owners must verify recipient, currency and amount at the provider, and manually reconcile; no automatic settlement or provider verification for these hosted links.
- Actual provider OAuth/onboarding, merchant KYC, webhooks and live transaction testing require provider access/approval. No payment is collected by BizPilot.

## 9.2 — Commercial pilot and billing sandbox

- Private, business-scoped pilot feedback with ratings and comments; no automatic external sharing.
- Stripe recurring checkout adapter, test-mode only, fixed proposed plan amounts and server-side verification of checkout and subscription status. Requires `BIZPILOT_STRIPE_TEST_SECRET` and explicitly authorized owner/business. No live billing or entitlement changes.
- Improved small-screen form layout, touch targets and overflow handling.
- Real Gemini synthetic connectivity was verified in the 9.1 deployed workspace. Independent security assessment, physical mobile-device testing, live payment provider approval and pilot recruitment remain open.

## 9.1 — Pilot safety and launch preparation

- Anonymous welcome page with platform sign-in; all business APIs require authenticated identity.
- Anonymous health endpoint does not disclose configured integrations.
- Streaming JSON body size limits and content-type checks.
- Per-identity Gemini budget of 12 calls per rolling hour; global budget of 100 calls per rolling hour. Attempts are reserved atomically in D1 before external calls; provider errors count against the budget.
- Sandbox merchant credentials are restricted to the configured owner and business in the hosted database environment.
- Local desktop browser test confirmed Growth Workspace rule creation and pause.
- Private rollout retained pending independent security review, real provider verification and public audience approval.

See [pilot launch checklist](docs/pilot-launch.md).

## 9.0 — Growth workspace

**Founder & Developer: Rahul Kumar**

A review-first workspace for owners who need practical next steps, not another generic dashboard.

- Review rules: configurable thresholds for overdue invoices, negative 30-day cash movement, below-cost sales and open actions. Evaluated on demand; no unsupervised transactions.
- Growth advisor: consent-gated Gemini recommendations based on actual aggregate records.
- Safe CSV import: preview, append, exact-row duplicate detection; no destructive replacement. Excel users can export CSV. Exact duplicate lines may be legitimate, so use distinct order IDs where appropriate.
- One place to access existing branch profiles, role-limited team reports, investor metrics and merchant-owned hosted payment links.
- Plan preference: proposed Starter, Professional, Business and Enterprise tiers; billing is not activated.

### Deployment readiness

Automated tests cover authentication, tenant/business boundaries, database concurrency, rule changes, import preview and deduplication; external providers are mocked in automated tests. Private hosted deployment is not a public customer launch. Actual Gemini and merchant payment verification, provider-approved connected accounts, recurring SaaS billing, independent penetration testing, browser/device QA and pilot onboarding remain production gates. Pricing is proposed, not a charged subscription. Branch and team capabilities remain as described in previous releases.

## What's new in 3.0

| Module | Capability |
| --- | --- |
| Scenario lab | Compare price, assumed demand changes and inventory against a baseline; estimate revenue, gross profit and cash needed |
| Invoice scanner | Gemini multimodal extraction, editable review, explicit consent, and user-entered cost/current stock before importing |
| Voice assistant | Hindi/English speech recognition and read-aloud via browser APIs, with text fallback |
| Smart alerts | On-demand stock risk, unusual daily revenue, weekly revenue and gross-profit declines |
| Business profiles | Up to 20 profiles per authenticated identity; storage paths isolated per owner and business |
| Portfolio showcase | Source, architecture, tests, launch instructions and release notes |

## Run locally (Node 22+; no packages)

```bash
npm test
npm run dev
```

Open http://localhost:8787. Optional Gemini: set environment variable GEMINI_API_KEY before starting the process; default model GEMINI_MODEL=gemini-3.5-flash-lite. Do not commit credentials. The development adapter listens on loopback only and uses a fixed mock local identity; never expose it publicly.

## Architecture

```mermaid
flowchart TD
  UI[Dashboard and voice UI] --> API[Worker API]
  UI --> Calc[Forecasts and scenarios]
  API --> Auth[Trusted platform identity]
  Auth --> Store[Owner and business scoped R2]
  API --> G[Gemini text and vision]
```

Hosted authentication and access are provided by the platform. The Worker rejects missing identity on business routes, validates profile ownership on every request, and uses hashed stable user IDs to partition object storage. Browser consent is required for Gemini input. Invoice images are not stored. Raw order IDs are excluded from the AI aggregate prompt. No automated purchases or payments are performed.

## Data and limitations

CSV: date,product,units,price,cost,stock,order_id. ISO dates; INR prices and costs per unit; latest stock value per product. Maximum 50,000 rows, 300 products, 730 calendar days. Forecasts and what-if results are estimates. Scenario demand changes are manually supplied assumptions. Smart alerts are calculated in the active dashboard, not scheduled notifications. Voice depends on browser support and permission. Gemini availability and image extraction accuracy depend on Google; review every extracted row. The deployment remains private; profiles are isolated, but additional users need access granted by the owner. The old shared demo dataset is not automatically migrated into personal profiles.

## Testing

`npm test` validates build, forecasting, scenario calculations, CSV handling, view rendering, alerts, authentication, tenant and business isolation, data persistence, budget and Gemini request/response contracts (mock provider). A separate live provider test used a synthetic two-item invoice and correctly extracted both line items. No real customer data used in tests.

## Showcase (synthetic demo, local browser preview)

![Dashboard](docs/dashboard.jpg)

![Scenario lab](docs/scenario.jpg)

[Smart alerts screenshot](docs/alerts.jpg) · [Invoice scanner screenshot](docs/invoice.jpg) · [16-second screenshot walkthrough](docs/walkthrough.mp4)

# Version 4.0 — Business operating platform

The 4.0 release adds a light/dark interface, a floating copilot on every page, personalized briefing for nine industries and three business sizes, a cash ledger and rolling cash-movement estimate, campaign draft generation, and a Razorpay **test-mode** payment-link integration.

![Floating copilot in actual local preview](docs/v4-copilot.jpg)

![Payment setup screen](docs/v4-payments.jpg)

## Payment integration

Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the server environment (test credentials only). Until configured the create-link control is disabled. The server creates the hosted payment link with an INR amount, stores its provider identity under the authorized business, and verifies payment status through a server-to-server lookup matching link ID, reference, currency, amount and amount paid. Test links do not collect real money. No payment card details are stored or processed by BizPilot. The test merchant is shared by this private installation, not a marketplace or multi-merchant routing system.

## Security and readiness

The hosted site remains owner-private; every data API requires the trusted signed-in identity and a valid business ID. Secrets are server-only, same-origin mutation requests enforced, inputs validated, invoice sharing consent explicit. Payment verification is tested with a mocked provider, not a live merchant account. A production launch requires merchant onboarding/KYC and live credentials, transactional storage with idempotency and audit trails, formal role-based organization access, rate limiting, backup policy, webhook reconciliation, load testing and independent security review. The current platform is a functional investor-demo MVP, not a certified enterprise payment system or guarantee that every industry workflow is covered.

Marketing draft generation is template-based and review-only; the copilot and invoice scanner are Gemini-capable. Cash movement is recorded manually, not reconciled with a bank account. The old retail data model remains appropriate for sales/stock-oriented businesses, and workspace profiles customize advice priorities rather than provide full sector-specific ERPs.

## 4.0.1 — Daily actual-business workflow

Record sales or service revenue directly without a CSV. Sales append to the private saved dataset; saved records load on startup. Sample records cannot replace real records through the save control. Gemini and purchase-budget analysis use working data without changing saved records. Inventory predictions remain appropriate for stocked goods only. Concurrent multi-user editing is not supported.

## 4.2 — Practical business operations

- Guided first-run setup: business name, nine industry presets and three size options.
- Morning briefing: opt-in Gemini summary of working sales metrics, with industry and size context.
- Daily action center and dismissible in-app alert notifications; no background notifications.
- Customer intelligence: anonymous customer codes, distinct orders, repeat rate and top item. Optional CSV columns customer_id and service; no personal contact data required.
- Service transactions excluded from stock recommendations. Existing smart pricing scenario lab uses explicit demand assumptions.
- Expense categories and 30-day cash projection using the user-entered current balance and recorded cash flow. Not bank reconciliation.
- Gemini campaign drafting (English or Hindi), with explicit consent and clearly labeled offline template fallback.
- Hindi navigation and selected key workflow labels; some detailed help and text remain English. Persistent light/dark mode and reduced-motion support.
- Existing invoice scanner, voice assistant, payment sandbox and all previous analytics retained.

Testing includes customer-cohort calculations, cash-shortage estimates, pseudonymous-code validation, category storage, and mocked Gemini marketing. Local browser QA verified onboarding, actual sale storage, customer reporting, cash projection and Hindi navigation. Real Razorpay credentials are still necessary for sandbox checkout; no production payments are enabled.

## 5.0 — Enterprise intelligence workspace

**Founder & Developer: Rahul Kumar.** BizPilot combines daily business operations with decision intelligence.

| Workflow | Implementation |
| --- | --- |
| Autopilot | Consent-based Gemini recommendations from saved aggregate sales, cash and loss indicators; no automatic execution |
| Loss detector | Rules flag below-cost sales, duplicate signatures, repeat expenses and declining gross margins; not confirmed fraud |
| Digital twin | Transparent expansion scenarios, break-even revenue and investment payback |
| CRM | Persistent lead pipeline, follow-up dates, status changes and AI aggregate pipeline recommendations |
| WhatsApp | Editable manual follow-up drafts, downloadable; no official Business API, inbound sync or auto-send |
| Enterprise command | Consolidated owner-controlled business/branch profiles; different latest transaction dates labeled |
| Billing | Simple single-line commercial invoices, manual receipt status and matching verified test payment links; not GST tax invoices |
| Teams | 24-hour one-time invitation, role-specific aggregate reporting, revocation; requires separate platform access for intended recipients |
| Audit | Recent enterprise operation activity; not immutable or comprehensive |
| UX | Founder page, premium command center, optional simplified menu, light/dark mode, responsive layout |

### Security and realistic scope

Server authorization requires trusted platform identity. Owner routes remain isolated. Team report API exposes only designated aggregate fields to a redeemed identity, with revocation checked each request. Invitations use random tokens, stored hashes and expiry. CSP restricts scripts to the same origin; secrets are not in the frontend. R2 read-modify-write storage is suitable for this single-owner MVP, not concurrent enterprise transactions: production needs transactional persistence, atomic invitation redemption, idempotency, append-only audit, rate controls, organization-wide RBAC and an independent security review. The deployment remains owner-private. Team invites do not change Site sharing permissions. No actual payment collection, customer messaging, certified tax compliance, external bank data, or enterprise-scale guarantees are provided. The WhatsApp Business API and Razorpay merchant accounts require separately configured credentials and permission.

All 3.x and 4.x workflows remain in the app. Backend regression tests cover enterprise permissions, receipt matching, rejection of duplicate use of test payment links, CRM changes, loss signals, consent and simulated provider responses. Browser QA used synthetic CRM lead and invoice records, expansion simulation, consolidated branch dashboard and founder page.

## 5.1 — Database and gated commercial integrations

Founder & Developer: Rahul Kumar.

### Database

Cloudflare D1 is the authoritative write store. The versioned SQL migration in `drizzle/0000_business_records.sql` is deployed with the Worker. Legacy R2 records are read lazily and retained; the first write promotes a record to D1. Updates are staged and committed in one D1 batch with revision-guard triggers; conflicting writes fail 409 instead of silently overwriting. Multi-record team redemption and record changes are atomic. The local adapter uses real SQLite, Node 22.13+; it is a development-only loopback server. Production business APIs fail closed if D1 is unavailable. Do not roll back to the R2-only Worker after D1 writes; that would read stale data. Maintain backup and tested recovery procedures before customer onboarding.

### Integration configuration (server environment only)

Open **Integrations & database** in the signed-in workspace. Use the displayed owner hash and business ID for `INTEGRATION_OWNER_HASH` and `INTEGRATION_BUSINESS_ID`. Only that workspace is permitted to use the configured merchant or sender account.

| Variable | Purpose |
| --- | --- |
| RAZORPAY_LIVE_KEY_ID | Live merchant key ID, distinct from sandbox |
| RAZORPAY_LIVE_KEY_SECRET | Secret live merchant credential |
| RAZORPAY_LIVE_ENABLED | Set true only after merchant verification and controlled acceptance testing |
| WHATSAPP_PHONE_NUMBER_ID | Meta business sender ID |
| WHATSAPP_API_VERSION | Supported Graph API version from Meta account |
| WHATSAPP_ACCESS_TOKEN | Secret token with messaging permission |
| WHATSAPP_TEMPLATE_NAME | Exact approved template without parameter placeholders |
| WHATSAPP_TEMPLATE_LANGUAGE | Approved template locale, e.g. en_US |
| WHATSAPP_ENABLED | Set true only after recipient opt-in and controlled testing |

Use hosting secret settings, never GitHub, browser storage or public chat. Enabling the flags is not merchant onboarding or Meta approval. No default credentials are distributed. Existing sandbox Razorpay remains separate.

The live payment route creates hosted links with explicit approval, scoped durable operation IDs, provider reference IDs and server-side lookup checking link ID, reference, amount and currency. It does not charge a customer itself. The WhatsApp route sends only a configured approved template after explicit recipient opt-in and approval; provider acceptance is not delivery. Duplicate request IDs never automatically repeat successful or uncertain provider requests; uncertain operations require human reconciliation. The recipient number is not stored in the operation history (only a keyed fingerprint and masked suffix). Provider operation quota is a best-effort per-hour bound, not a full abuse-control service.

### Remaining launch gates

Live merchant and Meta credentials are not available in this deployment. No live payment or message has been sent. Real provider verification, webhook delivery and reconciliation, refunds/disputes, inbound WhatsApp sync, GST/tax invoices, tenant-specific provider onboarding, broader roles and permissions, immutable audit retention, backup/restore drills, load testing and external penetration testing remain launch gates. D1 provides transactional record storage, not a claim of enterprise certification. Existing private owner-access policy remains unchanged.

Tests: Node SQLite migration, concurrent revision conflicts, atomic single-use invite redemption, scoped credentials, mocked payment/WhatsApp requests, duplicate prevention, and all prior tests.

## 6.0 — Adaptive Business Intelligence OS

**Founder & Developer: Rahul Kumar.** Software should adapt to the business, not the other way around.

The dashboard reads the selected workspace's business type and presents actual industry KPIs, relevant operations forms, suggested actions and user-pinned modules. No synthetic revenue or inventory is shown on the adaptive dashboard. Sales analytics retains the clearly marked sample mode for demonstration and the earlier forecasting, product profitability and inventory screens where relevant.

| Industry | Daily operational inputs and calculated KPIs |
| --- | --- |
| Retail | Store visitors, transactions, returns, stockouts; conversion |
| Restaurant | Orders, covers, ingredient cost, food waste |
| E-commerce | Sessions, orders, returns, advertising spend; conversion and returns/orders ratio |
| Manufacturing | Produced units, defects, scheduled/runtime hours; defect rate, utilization and unused hours |
| Services | Active projects, billable and available hours, deliveries; utilization |
| Wholesale | Bulk orders, fulfilled orders, supplier deliveries and purchasing cost |
| Freelance | Active clients, billable and available hours, completed projects; utilization |
| Startup | Paying customers, new customers, monthly recurring revenue, acquisition spend; cost per new paying customer |
| Other | Work items, completions, customers served and operating hours |

Records are private and transactionally stored in D1 per owner, business, industry and date. Changing industry does not delete the prior industry records. Replacing a day requires explicit approval. Metrics use recorded activity in the trailing 30-day window and latest snapshots where indicated; incomplete activity is not extrapolated. A blank value means missing or undefined, not zero. Financial summaries use saved sales, cash, invoices and CRM data; they are not bank-connected. Inventory appears on stock-oriented analytics only, and earlier tools remain available through Show all tools. Custom builder pins up to eight shortcuts per industry. AI Business Doctor sends only operational aggregates to Gemini after consent, with no automatic action.

The system is a functional adaptive intelligence pilot, not a full manufacturing MES, restaurant POS or sector-specific ERP; operational data is entered manually. Production payment and WhatsApp activation still require provider credentials. Existing 5.1 security and deployment limitations apply.

Tests: nine profile schemas, calculated utilization and defect rate, duplicate date validation, industry history retention, preference persistence, owner isolation, mocked Gemini Business Doctor, all existing regression tests. Local browser QA verified changing from manufacturing to services, saving daily metrics, 75% actual synthetic-test utilization, pinned shortcuts and founder branding.

## 6.1 — Decision-to-impact loop

**Founder & Developer: Rahul Kumar.** The platform now closes the gap between analysis and human action.

- Data confidence check: recorded calendar days, latest operational record, sales and ledger presence. Missing activity is never interpreted as zero or a business-quality score.
- Reviewable AI action ideas: consented Gemini structured drafts based on current aggregate metrics; no automatic actions.
- Accountable tasks: title, responsible person/team label, due date, status, notes, optional industry metric target and direction.
- Verified-data snapshots: saved KPI baseline and completion outcome, linked by industry. Closing requires human-provided evidence. Target attainment is distinct from causation or ROI.
- Private industry task history, overdue counts and CSV export. The Responsible field is a label, not an employee assignment notification or authorization grant.
- All previous adaptive dashboards and commercial integration safeguards retained.

Tests cover task lifecycle, completion evidence, snapshot comparison, target direction, owner/industry isolation and mocked AI proposal generation. Live provider credentials, independent security review and real-customer pilot results remain launch gates.

## 6.2 — Industry-aware experience
Nine illustrative catalogs change with industry, actual records are preserved, pricing scenarios accept manual industry-specific assumptions and the briefing uses local time and saved operational metrics. Doctor and briefing use labeled local insights when Gemini fails; no sample transactions are sent by these flows. Hello/namaste receives a friendly reply. Currency accounting remains INR; manual scenarios accept any consistent currency without conversion.

## 7.0 — Global operating hub
The owner-scoped Global business hub adds currency-separated receipts and expenses (nine currencies, integer minor units), atomic mapped CSV imports with external ID deduplication, review-only operational signals, existing digital twin and Action & Impact links, recorded pilot cohort retention, database audit events, and an explicit synthetic Gemini diagnostic. Existing INR tools remain unchanged; balances are not converted or combined. Stripe Checkout is test-only, gated by STRIPE_TEST_SECRET and existing owner/business integration binding. No real charges, no automatic messages, no accounting certification. Tally/Zoho/Shopify CSV exports must be mapped to the neutral schema; direct API connections require separate credentials and implementation. Independent security and recovery verification remain required.

## 8.0 — Intelligent commerce
The Commerce & payments hub includes invoice-linked live-only Razorpay UPI requests (merchant configuration and eligibility required), exact provider-state verification before reconciliation, editable reminder drafts, GST **estimates only**, renewal tracking (not automatic collection), rule-based risk flags, keyword search, and browser-dependent numeric voice entry. PWA manifest and anonymous offline calculator are provided; private business records are never cached. No live provider payment was tested. Dynamic UPI QR, automated reminders/charges, compliant GST issuance, AI fraud detection and offline record synchronization remain separate future work.

## 8.1 — Merchant-owned checkout
Each business can attach its own invoice-specific official Razorpay, Stripe or PayPal hosted checkout URL. The provider account owner handles KYC and settlement. Links are owner/business scoped, no API keys are collected, and manual reconciliation requires a receipt reference and explicit confirmation; it is never labeled provider verified. Automated connected-account onboarding requires approved partner/platform credentials and a separate integration. Site access remains owner-private.

## 20.0 — Independent authentication deployment

A separate Auth0 Universal Login Worker supports Google and email/password signup with verified identity, PKCE, one-time state and revocable sessions. See [standalone hosting](standalone/README.md). The private live pilot retains its managed sign-in. Real provider configuration, public hosting, MFA validation and enterprise RBAC remain launch gates.


### Version 25.0

- Personalized greeting first, founder note with Rahul Kumar attribution and minute rotation.
- Responsive landing and illustrative DevShoes footwear walkthrough.
- Isolated synthetic size-specific stock, revenue, margin and reorder alert tests.
- Independent Google and email sign-in require external identity provider setup.


### Version 26.0

- Successful live Gemini connectivity request using synthetic data.
- Independent sign-in source hardened and regression-tested, including request size limits and throttling.
- Live merchant settlement and independent hosting require external provider setup; no live funds moved.
- Automated security regression tests are not independent certification.


### Version 27.1

- Generate Action Ideas supports empty workspace setup, consent-based Gemini and explicitly labelled private fallback.
- Drafts scoped to current workspace; local suggestions can link recorded metrics to tasks.
- Missing 30-day sales and gross profit now display as unavailable.
- Regression tests for invalid model responses and empty-workspace guidance passed.

### Version 27.1.1

- Local synthetic load suite: 24 isolated tenants, 24,000 rows, 288 reads, concurrent-write conflict checks.
- Explicit pre-commit storage capacity guard; existing records survive rejected oversized imports.
- Production throughput and third-party certification are not claimed.

### Version 27.2

- Atomic chunked storage up to 4.5 MB per logical record; 14,000-row local test, concurrent revision protection, Unicode round trip and no-loss oversized rejection. Not enterprise-scale production throughput. After chunked records are written, rollback requires chunk-aware code or verified migration.
- Fixed favicon and static HEAD responses. Full local test suite passed. External login, merchant settlement and independent audit remain release gates.

### Version 28.0 — approved business autopilot

- Explicit owner approval atomically creates a private linked task, with recorded risk and baseline, including physical low-stock signals. Outcome review compares real saved records and closes the linked task; cancellation closes open tasks. No external payment, purchase or message is executed. Synthetic concurrency, stock outcome, cancellation and tenant isolation tests passed. Independent hosting/authentication, merchant settlement, external audit and real pilot evidence remain launch gates.

### Version 28.1 — Reliability and recovery
Database readiness probe, repeatable local million-record synthetic recovery test across 100 workspaces, and [production readiness runbook](docs/production-readiness.md). Run `npm run test:scale`. Local results do not establish production capacity or customer ROI.


### 28.2 — Public business analysis
No sign-in needed for guest analysis of user-entered amounts; in-memory only. Download reports locally. Private cloud workspace remains authenticated. Independent identity-provider setup is not yet live.


### 28.3 — Personalized guest onboarding
Visitors enter their own business name, industry, size, revenue model, currency and optional description before seeing an industry-aware guest analysis. Records are temporary; cloud workspace remains authenticated.


### Independent Cloudflare deployment
The root `wrangler.toml` builds the v6 standalone Worker, binds the separate D1 database, and keeps private APIs disabled until Auth0 credentials are configured. Guest onboarding is available without ChatGPT. Configure `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET` as runtime variables/secrets, and register the exact `/auth/callback` URL. No provider credentials are stored in Git.
