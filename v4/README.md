# BizPilot AI 4.0 — Business Operating Platform

A functional full-stack investor-demo MVP for small, medium and enterprise-oriented business workflows. The interface brings operational analytics and financial records into a simple dashboard with a floating AI copilot. Business-profile settings adapt briefing priorities for retail, restaurant, e-commerce, manufacturing, services, wholesale, freelance, startup and other businesses.

![Actual local preview: dashboard and floating copilot](docs/v4-copilot.jpg)

## Core workflows

| Feature | What it does |
| --- | --- |
| Action center | Stock risk, order budget, cash movements and sector-specific general advice |
| Gemini copilot | Business question answering based on consented aggregate metrics |
| Scenario lab | What-if analysis of price, demand and replenishment assumptions |
| Invoice scanner | Gemini image extraction with editable review and human approval |
| Voice assistant | Hindi/English browser speech APIs with text fallback |
| Alert center | In-dashboard stock, sales and gross profit alerts |
| Profile workspaces | Nine industry choices, three business sizes and isolated records |
| Cash ledger | Manually record cash receipts and expenses, export CSV, rolling cash movement estimate |
| Marketing studio | Template-based campaign drafts; no automatic posts |
| Razorpay test payment links | Server-created hosted checkout links and server-verified provider status |

## Run locally

Requires Node.js 22+ and Bash (Git Bash on Windows).

```bash
npm test
npm run dev
```

Open http://localhost:8787. The local development server listens only on loopback and uses a mock identity. Do not deploy that adapter as a public server.

Server environment variables: GEMINI_API_KEY, optional GEMINI_MODEL (defaults to gemini-3.5-flash-lite), RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. The payment integration accepts test credentials only, and is disabled until they are configured. Do not commit credentials.

## Architecture

```mermaid
flowchart TD
  UI[Responsive business workspace] --> A[Worker API]
  UI --> C[Analytics and scenarios]
  A --> I[Trusted identity and business authorization]
  I --> S[Owner and business scoped R2]
  A --> G[Gemini text and vision]
  A --> P[Razorpay test hosted links]
```

## Payment safety

![Payment configuration screen](docs/v4-payments.jpg)

The server creates a hosted test payment link for the authorized business, stores provider identifiers and checks status against the provider's ID, reference, currency, amount and amount paid. The browser never receives merchant secrets or handles card data. No real payment has been collected. No automatic cash ledger posting. Integration contracts are tested with a mocked Razorpay provider. See [Razorpay documentation](https://razorpay.com/docs/payments/payment-links/).

## Engineering status and limits

The private hosted deployment uses platform authentication, same-origin mutation checks, owner/business-scoped storage, input validation and server-only secrets. All automated tests pass locally, and browser QA exercised the redesigned layout, floating copilot, cash ledger and workspace personalization. The original v3 and Python/FastAPI editions remain in the repository. This is not a certified enterprise ERP or production payments system. Before real commercial use: merchant onboarding/KYC, transactional database with idempotency, per-merchant credentials, role-based organization access, reconciliation and webhooks, rate limiting, monitoring, backup and recovery, accessibility and load testing, independent security review. Industry presets do not replace bespoke sector-specific ERP integrations. Voice depends on browser support and permissions. Estimates are not guarantees. Marketing drafts are template-based.

Demo data is synthetic; no real customer data was used during testing. Cash movement is based on entered transactions, not a bank balance. The live dashboard remains private.

## 4.0.1 — Actual daily operations

Record sales and service revenue without CSV, append to private saved records, and restore saved data on startup. Gemini and budget analysis no longer overwrite stored data. Inventory predictions are for stocked products. Concurrent multi-user editing is not supported.
