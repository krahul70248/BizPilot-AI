# BizPilot AI — Adaptive Business Operating Platform

![BizPilot AI logo](v6/frontend/icon.svg)

Original growth-inspired monogram · Production branding release `6c953bf0`.

**Founder & Developer: Rahul Kumar**

[Live independent workspace](https://bizpilot-ai.krahul70248.workers.dev/) · [Help & contact](https://bizpilot-ai.krahul70248.workers.dev/help) · [Repository implementation guide](v6/README.md)

## At a glance

BizPilot AI is an industry-adaptive operating workspace for recording daily business activity, understanding performance and evaluating decisions before taking action. The current versioned implementation is in [`v6/`](v6/).

| Capability | Implementation |
| --- | --- |
| Operations | Sales, multi-line orders, inventory movements, CRM and commercial invoicing |
| Analytics | Recorded revenue, gross profit, stock coverage and purchase patterns; time-window reports |
| Decision support | Explicit forecast and scenario assumptions, cash movement, break-even and purchase planning |
| AI | Optional, consent-based Gemini explanations, business briefings and reviewed invoice extraction |
| Engineering | Cloudflare Workers, transactional D1 storage, Auth0 identity, business-scoped data and automated tests |

### Run the current version locally

Requires Node.js 22.13+ and Git. No production credentials are required for local development and tests.

```bash
git clone https://github.com/krahul70248/BizPilot-AI.git
cd BizPilot-AI/v6
npm test
npm run dev
```

See the [implementation guide](v6/README.md) for local identity, configuration and optional integrations. The hosted workspace is authenticated; merchant settlement, provider onboarding and independent security/recovery assessment remain separate launch gates.

[Verification report](v6/docs/production-verification-2026-12-09.md) · [CI workflows](https://github.com/krahul70248/BizPilot-AI/actions) · [Historical release notes](v6/RELEASE_NOTES.md)

## Support

Founder contact: [LinkedIn](https://www.linkedin.com/in/rahul-kumar-k70249/) · [WhatsApp](https://wa.me/919006857980) · [Instagram](https://www.instagram.com/next_gennews_hub/). Social icons and responsive footer were verified in the live dashboard and Help page on deployment `34525304`.

Contact the founder and developer at [krahul70248@gmail.com](mailto:krahul70248@gmail.com). The [public help page](https://bizpilot-ai.krahul70248.workers.dev/help) explains login recovery, CSV downloads, payment readiness and privacy. The live authenticated dashboard help link was tested on Cloudflare release `043e190d`. Do not share passwords, payment secrets or customer records by email. The production help route is maintained in the hosted authentication wrapper; the versioned frontend links directly to it.

## Workspace experience review

Production release `480ca9d6` (9 December 2026): reviewed all 27 workspace navigation destinations in a signed-in desktop browser; all rendered without page-level horizontal overflow. Refined stale version labels, record prompts, scenario wording, founder note and owner-review language without changing saved records. Verified daily briefing and private action ideas on an empty workspace; Scenario Lab returned baseline 5,000, scenario 5,800 and difference 800 for 100 units at 200 sale price, 120 unit cost, 3,000 fixed costs and 10% volume increase. These inputs were transient simulation assumptions, not actual business transactions. This is a navigation and targeted functional smoke test, not comprehensive end-to-end verification of payment settlement, external integrations, security or all browsers.

## Workspace navigation update

Production release `fc7fa9b7`: Payment setup stays in Commerce & payments, and icon-labeled Sign out is in the footer, separate from the floating assistant. Reverified all 27 navigation destinations, desktop layout, daily briefing and private action ideas. Google Search Console live URL test reports the homepage is available to Google and can be indexed; indexed inspection still reports not on Google. Stripe platform credentials and accounting app registration remain required; live settlement and sync have not been demonstrated.

## Button-level quality review

Production release `981eed87`: inventoried 177 visible module buttons across 27 signed-in pages, with no textless controls lacking labels or page-level horizontal overflow in the tested desktop viewport. Verified the live Gemini synthetic HELLO diagnostic (no business records shared), local marketing draft, CRM follow-up draft (not sent), add/remove order lines, Digital Twin input validation and calculation, analytics 7/30/90-day switches and Hindi greeting. Fixed escaped literal newlines in marketing drafts, removed six prefilled financial planning assumptions and the Razorpay sandbox amount. Automated regression checks cover the new input and formatting behavior. This is a targeted live and automated review, not a claim that all 177 buttons were individually exercised with provider accounts or that every device is glitch-free.

## Latest reliability release

Release `48acf8e7` fixes empty-record AI fallback and separates sign-out from the floating assistant. [Verification report](v6/docs/production-verification-2026-12-09.md) records the five passing CI workflows, new regression checks, a local million-record scale/recovery benchmark, and the external gates still requiring real provider access or independent review.

## Production verification — 9 December 2026

The hosted workspace displays BizPilot AI 28.0. The repository retains versioned implementation history below; the version number alone is not evidence of source-to-deployment parity.

| Gate | Evidence / status |
| --- | --- |
| Google authentication | New project-specific Google OAuth client confirmed in Auth0; Google account selection reached and signed-in dashboard persisted after reload. |
| Email authentication | Previously verified email/password sign-in. |
| Automated repository checks | Five GitHub Actions workflows passed on [6942f25](https://github.com/krahul70248/BizPilot-AI/commit/6942f25e49bce150eba9ce85097fe2815a5ad244). These are not independent security certification. |
| Search visibility | Search Console currently reports the homepage is not indexed. Sitemap submission and live crawl eligibility were previously checked; final indexing is determined by Google. |
| Merchant payment settlement | Pending verified merchant onboarding, authorized live payment, provider reconciliation and payout evidence. Sandbox success is not live settlement. |
| Independent security assessment | Pending external assessment, remediation and retest. Internal reviews and CI are not a substitute. |
| Disaster recovery and legal review | Pending full restore exercise and finalized review. |

Each business owns its own merchant relationship; the platform does not claim to hold or settle customer funds. No test payment was initiated during this status check. Do not commit credentials or customer records. 

## Catalog export fix — 9 December 2026

- New Cloudflare active version `37894af9`: when no recorded inventory exists, download a header-only catalog template rather than showing a disabled button.
- Real recorded inventory continues to export product, quantity and latest recorded sale price; no synthetic rows or customer details.
- Verified the download event in the live signed-in workspace and navigation to all 19 main modules. Seven focused local catalog assertions passed. Source and regression tests are committed.
- Merchant settlement, independent audit, search indexing and full disaster recovery remain open; this is not a claim of complete production certification.

## Previous implementation documentation

# BizPilot AI 19.0 — Adaptive Business Intelligence OS

**Founder & Developer: Rahul Kumar.**

> One platform. Every industry. Intelligence for the way real businesses operate.

BizPilot AI changes operational KPIs, data-entry workflows and business actions based on the selected industry. It combines real recorded metrics with Gemini-assisted decisions, sales analytics, CRM, cash and billing tools in a private workspace.

[Live private demo](https://bizpilot-ai-rahul.rahul-kumar-5568.chatgpt.site) · [19.0 documentation](v6/README.md) · [Release notes](v6/RELEASE_NOTES.md)

## What's new in 19.0
- Registered-app OAuth consent, encrypted token vault, visible-session sync and scheduled runtime entry point; production configuration required.
- Merchant-owned verification adapters for Stripe, Cashfree, PhonePe and PayPal, test/live isolation.
- [Internal security review](v6/docs/security-review-19.md).

## What's new in 18.0
- On-demand Zoho Books and QuickBooks invoice retrieval, Tally local voucher bridge, and per-merchant Razorpay checkout and reconciliation.
- Three-minute founder note rotation with reduced motion and pause.
- [Internal security review](v6/docs/security-review-18.md); external provider onboarding and independent assessment remain pending.

## What's new in 17.0
- Managed sign-in page and daily original business reflections.
- Scoped write-only POS order ingestion, rotating token, accounting CSV export and actual inventory updates.
- [Integration documentation and production limitations](v6/docs/connectors.md).

## What's new in 16.0
- Actual 7/30/90-day reports, signed gross-profit chart, selectable dates and recorded transaction history.
- Order import integrity and duplicate stock-movement protection.

## What's new in 15.0
- Actual-only default workspace, measured stock movements, atomic multi-line orders, recorded sales and gross profit graph, real basket pairs and stock alert popups.
- 15-second visible-page refresh and saved order updates; no invented stock or sales.
- [Actual workflow](v6/docs/actual-workflow.md).

## What's new in 14.0
- Reliability audit, sandbox receivable accounting correction, input and provider URL validation, safer export and bounded requests.
- Automated checks: 83 anonymous route gates, 23 authenticated GET smoke routes, 60 cross-origin/malformed mutation checks and synthetic SQLite restore.
- [Reliability audit and open gates](v6/docs/reliability-audit.md). Private pilot, not production certification.

## What's new in 13.0
- Guided Business Improvement Engine, premium responsive workspace, and clearly synthetic presentation example.
- Record-backed what-if simulation and evidence-required outcome review.
- Regression tests passed; commercial launch gates remain pending.

## What's new in 12.0
- Recorded risk and revenue-leak signals, owner-approved decisions, observed outcome memory, and a consent-gated Gemini virtual boardroom.
- Assumption-based global expansion simulator with manual currency rates and break-even. No causal claims or autonomous external transactions.
- Automated regression and mocked Gemini tests passed; provider approval and independent security/recovery review remain pending.

## What's new in 11.0
- Saved-record launch checklist, guided shortcuts, private JSON export structure review and pilot privacy disclosure.
- No destructive restore or automatic external actions; legal review, independent audit, real merchant authorization and full disaster recovery remain pending.

## What's new in 10.1
- Inline invoice creation and automatic selection for hosted merchant checkout attachment.
- Clear unavailable-gateway and empty-state messages; local browser QA verified synthetic invoice and link attachment, not actual checkout or payment.

## What's new in 10.0
- Actual-record risk and opportunity flags, owner-approved internal actions and gross-profit scenarios.
- Local appointment requests, private operational JSON export and compatible CSV import. No direct external account synchronization or automated telephony.
- Regression tests pass; full disaster recovery, legal policy review and provider approvals remain launch gates.

## What's new in 9.3
- Merchant setup center for Razorpay, Cashfree, PhonePe, Stripe and PayPal; owner-declared, not API-connected.
- Invoice-hosted link validation, scoped configuration and manual reconciliation. Synthetic tests pass; real merchant approvals and automatic verification are still required.

## What's new in 9.2
- Private pilot feedback and test-mode recurring subscription checkout with server-side verification.
- Small-screen form and touch-target improvements. Sandbox tests pass; real provider onboarding and live billing are not activated.

## What's new in 9.1
- Secure sign-in welcome page, anonymous health redaction, bounded JSON parsing, AI usage limits, and sandbox merchant scope.
- Desktop browser QA of growth rule create/pause and full automated regression suite passed.
- [Pilot launch checklist](v6/docs/pilot-launch.md): live Gemini synthetic connectivity verified; real payment-provider verification, independent security review and public pilot remain gates.

## What's new in 9.0
- Growth workspace with actual-record review rules, pause/resume and consent-gated Gemini growth advice.
- Preview-and-append sales CSV import with exact duplicate protection.
- Central access to branch, team, investor and merchant tools; proposed plan preference without billing.
- All automated regression tests passed; live provider verification, public onboarding, connected accounts and independent security review remain launch gates.

## What's new in 8.1
- Merchant-owned hosted checkout links per business and invoice; manual reconciliation remains explicitly unverified.
- No platform or founder merchant account required for linked checkout workflow.

## What's new in 8.0
- India-first commerce hub, invoice-linked UPI requests, verified reconciliation, reminders, GST estimates, renewals and risk flags.
- Offline calculator and PWA manifest; no private records cached. Live merchant credentials still required.

## What's new in 7.0
- Global hub: nine-currency ledger, mapped CSV bridge, operational signals, pilot retention, audit and Gemini diagnostic.
- Stripe sandbox adapter; direct provider connections and production payments require authorized merchant setup.

## What's new in 6.2
- Industry-specific demo catalogs, scenario assumptions, local-time greetings, and daily briefings.
- Doctor and briefing show saved-data local insights when Gemini is unavailable.

## What's new in 6.1
- Decision-to-impact workspace: reviewed AI suggestions, accountable tasks, targets, evidence and recorded KPI outcomes.
- Transparent data coverage and CSV export; prior business tools retained.

## What's new in 6.0
- Industry-aware dashboards for retail, restaurant, e-commerce, manufacturing, services, wholesale, freelance, startup and other businesses.
- Real daily operations, transparent metrics, and retained industry-specific history.
- Business DNA profile switching, custom module shortcuts and simplified navigation.
- Consent-based Gemini Business Doctor, financial overview from saved data, founder page.
- All previous tools retained. Existing D1 transactional storage and security protections preserved.

**Run locally:** `cd v6 && npm test && npm run dev` (Node.js 22.13+).

This is an investor-demo and commercial pilot, not a sector-specific ERP or a certified enterprise platform. Provider activation and production readiness gates remain documented.

---

## Previous releases

# BizPilot AI 5.1 — Enterprise Intelligence Platform

**Founder & Developer: Rahul Kumar.**

Intelligence for every business: a full-stack operating workspace combining daily sales, inventory, Gemini decision support, CRM, cash forecasts, expansion modeling, billing and restricted team reporting.

[Live private demo](https://bizpilot-ai-rahul.rahul-kumar-5568.chatgpt.site) · [5.1 documentation](v5/README.md) · [Release notes](v5/RELEASE_NOTES.md)

## Release highlights
- 5.1: D1 transactional records, atomic invite redemption, live Razorpay and approved WhatsApp Cloud API configuration gates, durable provider operation IDs and security activity.
- AI action plans, rule-based loss review, and multi-workspace command center.
- CRM pipeline and follow-ups, consented AI pipeline advice, manual WhatsApp drafts.
- Expansion digital twin: break-even, contribution and payback estimates.
- Commercial invoice creation and verified sandbox-payment association.
- Role-limited, revocable aggregate report access, activity records, CSP and owner isolation.
- Founder profile, persistent themes and simplified navigation. All previous modules retained.

**Run locally:** `cd v5 && npm test && npm run dev` (Node.js 22.13+ and Bash).

This is an investor-demo MVP, not certified enterprise software. Live Razorpay and official WhatsApp API code is implemented but credentials and real-provider verification remain pending. D1 storage is transactional; independent security review and production readiness remain launch gates. See [security and realistic scope](v5/README.md#security-and-realistic-scope).

---

## Previous releases

# BizPilot AI 4.2 — Business Intelligence & Operations

**Business decision support for small shops, growing companies and enterprise-oriented teams.** A clean dashboard combines transaction analytics, planning, a floating Gemini copilot, cash tracking and sandbox payment links.

[Live private demo](https://bizpilot-ai-rahul.rahul-kumar-5568.chatgpt.site) · [v4 documentation](v4/README.md) · [Release notes](v4/RELEASE_NOTES.md)

![Actual v4 preview: floating copilot](v4/docs/v4-copilot.jpg)

## What's new
- 4.2: guided onboarding, Gemini morning briefing and campaign drafts, in-app alerts, customer intelligence, cash shortage projection, expense categories, Hindi key workflow labels, and persistent theme.
- 4.0.1: directly record actual sales/services, automatically restore saved data, and safely analyze working data without overwriting records.
- Nine industry presets and three business-size profiles.
- Premium light/dark dashboard and persistent floating assistant.
- Cash ledger, scenario lab, reviewed invoice scanning and action briefing.
- Razorpay sandbox payment links with server-to-server status verification.
- Automated regression, isolation and mocked payment tests.

**Run v4 locally:** `cd v4 && npm test && npm run dev` (Node.js 22+ and Bash). The payment module requires merchant test credentials; no real payments are enabled. See [security and production-readiness limitations](v4/README.md#engineering-status-and-limits). This is a functional investor-demo MVP, not a certified enterprise ERP.

---

## Previous versions
# BizPilot AI 3.0 — Retail Decision Intelligence

A practical business analytics workspace for small retailers: turn sales CSVs into forecasts, inventory decisions, scenario estimates and grounded Gemini recommendations.

**Live dashboard (private, owner access):** [BizPilot AI](https://bizpilot-ai-rahul.rahul-kumar-5568.chatgpt.site) · **[Version 3 documentation](v3/README.md)** · **[Release notes](v3/RELEASE_NOTES.md)** · **[Demo walkthrough video](v3/docs/walkthrough.mp4)**

![Actual dashboard screenshot](v3/docs/dashboard.jpg)

## Version 3.0 highlights

- What-if scenario lab for price, demand and stock decisions.
- Gemini invoice scanner with editable extraction review and explicit consent.
- Hindi and English browser voice assistant, plus text fallback.
- Smart inventory, sales and gross-profit alerts based on the active dataset.
- Signed-in account identity and separate business workspaces; no shared business data.
- Automated tests, architecture, documentation and real preview screenshots.

![Scenario lab](v3/docs/scenario.jpg)

### Run v3 locally

Requires Node.js 22+ and Bash (Git Bash on Windows).

```bash
git clone https://github.com/krahul70248/BizPilot-AI.git
cd BizPilot-AI/v3
npm test
npm run dev
```

Open http://localhost:8787. Set `GEMINI_API_KEY` in the process environment for real text/vision; keys are never committed. The local adapter uses a fixed development identity and loopback access only. The hosted version uses platform-authenticated identity with owner-scoped cloud storage.

### Architecture

```mermaid
flowchart TD
  UI[Business dashboard] --> Local[Forecasts, alerts and scenarios]
  UI --> API[Worker API]
  API --> Identity[Trusted platform identity]
  Identity --> Storage[Owner and business scoped storage]
  API --> Gemini[Gemini text and vision]
```

The default hosted deployment remains private. Voice depends on browser and microphone permission. Alerts are in-dashboard, not push notifications. Scenario demand changes are explicit assumptions; extracted invoices require review. Demo data is synthetic.

---

## Version 2 — Python / FastAPI edition

The original implementation remains supported at the repository root. See the following documentation for its setup and architecture.

# BizPilot AI

Retail decision intelligence for small businesses.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi)
![SQLite](https://img.shields.io/badge/SQLite-storage-003B57?logo=sqlite)
![Gemini](https://img.shields.io/badge/Gemini-optional%20assistant-4285F4)

## Why this project?

A retailer might know how much was sold yesterday but still struggle to decide what to buy tomorrow. BizPilot combines transaction analytics, demand forecasts, stock coverage and supplier lead times to turn sales records into a practical purchase plan. The assistant explains those calculations rather than asking an LLM to invent financial figures.

## What it does

- **Sales dashboard:** last 30 days of revenue, gross profit and margin, plus a 14-day revenue forecast.
- **Replenishment:** stock coverage, urgent items, estimated order quantities and purchase costs.
- **Cash-constrained planning:** prioritize the earliest projected stockouts within a given buying budget.
- **Market basket analysis:** support and lift for product associations; potential bundles to test.
- **Gemini assistant:** ask questions in natural language about calculated metrics. Explicit opt-in is required; raw transaction rows and order IDs are not sent to Gemini.
- **Data workspace:** validated CSV import, sample data, SQLite save/load, report and purchase-plan exports.

The application also works in offline mode without a Gemini key. Forecasts are estimates, not guarantees. No purchase orders are sent automatically.

## Architecture

```mermaid
flowchart TD
    A[CSV or sample data] --> B[Browser dashboard]
    B --> C[FastAPI]
    C --> D[(SQLite)]
    D --> E[Analytics engine]
    E --> F[Forecast and budget plans]
    E --> G[Aggregated context]
    G --> H[Gemini API]
    H --> B
    F --> B
```

The browser dashboard supports local calculations, while the Python backend independently computes metrics from saved transactions for its API and Gemini context.

## Run locally

Requirements: Python 3.12, Git, and an optional Gemini API key.

```bash
git clone https://github.com/krahul70248/BizPilot-AI.git
cd BizPilot-AI
python -m venv .venv
```

Activate the environment in Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

On macOS or Linux:

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and optionally configure:

```dotenv
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

Get a key from [Google AI Studio](https://aistudio.google.com/apikey). Select a model your account supports. Never commit the real key.

```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000. Interactive API documentation: http://127.0.0.1:8000/docs.

To try Gemini, open **Business assistant**, enable Gemini sharing, and submit a question. Without a key the offline assistant remains available.

### Docker

```bash
docker build -t bizpilot-ai .
docker run --rm -p 127.0.0.1:8000:8000 --env-file .env -v bizpilot-data:/app/data bizpilot-ai
```

## Input data

Download a sample from Data workspace or import a CSV with these columns:

```csv
date,product,units,price,cost,stock,order_id
2026-12-01,Rice 5 kg,3,340,280,18,A001
2026-12-01,Cooking oil 1 L,2,155,119,30,A001
```

- Prices and costs are per unit in INR.
- Dates use ISO format. Missing calendar days are treated as zero sales.
- Stock means current units on hand; the newest record per product is used.
- Order IDs identify transactions within each date.
- The demo dataset is synthetic. Import up to 50,000 rows spanning at most 730 days.

## Forecasting and decision logic

Daily demand is estimated with ordinary least squares over up to 56 days, plus an average weekday residual to capture weekly seasonality. A chronological holdout measures MAE on up to seven recent days; short histories may not support evaluation.

Reorder units = max(0, ceil(forecast demand during lead time + safety days - stock on hand)).

The budget planner greedily allocates available cash to products with the shortest estimated stock coverage. It is a transparent heuristic, not a globally optimal profit-maximization solver. Gross profit excludes overhead, tax and rent. Bundle associations indicate correlation, not causation.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check server and Gemini configuration |
| GET | `/api/dataset` | Read saved transactions |
| PUT | `/api/dataset` | Validate and replace dataset |
| GET | `/api/analytics` | Business metrics and forecasts |
| GET | `/api/budget?amount=10000` | Budget-limited reorder plan |
| POST | `/api/assistant` | Gemini answer with explicit sharing consent |

## Project layout

```text
backend/
  main.py         FastAPI routes, validation, SQLite
  analytics.py    Forecasting, inventory and budget logic
  gemini.py       Server-side Gemini REST adapter
frontend/
  index.html      Dashboard shell
  style.css       Responsive interface
  app.js          Analysis views and API client
tests/
  test_api.py             API and analytics tests
  analytics.test.cjs      Browser analytics and rendering smoke tests
.github/workflows/test.yml
Dockerfile
requirements.txt
.env.example
```

## Tests

```bash
python -m unittest discover -s tests -v
node tests/analytics.test.cjs
```

The Gemini adapter is mocked during automated tests, so tests do not require a key or paid requests. A real API response depends on configured credentials, model availability and quota.

## Scope and next steps

This is a functional single-business prototype intended for local use. SQLite stores one dataset; saving or querying Gemini replaces that dataset with the currently loaded one. It does not currently support authentication, concurrent tenants, tax accounting, supplier integration or automatic orders. Before a public production deployment, add authentication, tenant isolation, rate limiting, backups and monitoring.

Model improvements could include rolling backtests, intermittent-demand forecasting and cost-sensitive optimization. The static browser-only preview is separate from this full-stack repository.

## Author

Rahul Kumar · [GitHub](https://github.com/krahul70248)
