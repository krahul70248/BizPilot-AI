# BizPilot AI — Business owner's first week

Founder & developer: Rahul Kumar

Public entry point: https://bizpilot-ai.krahul70248.workers.dev/

## Start with your actual records

1. Open the public page. The guest calculator is temporary and is not a private business ledger.
2. Sign in to your own account and create a business profile. Choose the category, size, currency and activity model that match your business. Do not enter real records in a demonstration workspace.
3. Record opening physical stock and its cost. Keep the original stock count and invoices for reconciliation.
4. Record sales and services, stock receipts, cash movements and expenses in the appropriate operational modules. Alternatively, preview a compatible CSV before importing. Confirm counts and totals; retain the original file.
5. On the dashboard, check the period, revenue, cost and gross profit. Gross profit is not cash or after-tax net profit.
6. Review inventory, customer patterns, cash and smart alerts. Low stock recommendations are estimates; check demand, lead times and supplier minimum order quantities before buying.
7. In the improvement engine, review evidence, approve an internal action and record the eventual observed outcome. A forecast is not a promise of improvement. Nothing is purchased or sent automatically by the advisor.
8. Export your records and compare them with the source documents at the end of the week.

## From offline to online

A physical shop need not become an e-commerce store to benefit. Keep serving customers normally, but record transactions digitally. Begin with one product group and reconcile daily; then expand. Online sales require a separate selling channel or an eligible merchant connection. A campaign draft is not a published campaign. A payment link is not a confirmed bank settlement.

## Latest staging financial books

Financial books are being evaluated in an isolated staging branch. They support opening assets/equity, purchases, sales, collections, payments, returns, losses, reports and structured evidence-based advice. They remain distinct from the legacy operations data: do not enter the same transaction into both and assume the dashboard automatically reconciles them. See [retail simulation](retail-business-simulation.md) and [proof of intelligence](proof-intelligence.md).

## Larger teams

Use separate business profiles for separate operations. Existing role-limited aggregate reporting is not complete enterprise RBAC. Pilot with a limited scope and reconcile against the existing accounting system before migrating.

## Technology in the current v6 source

The browser UI is HTML, CSS and JavaScript, not a React app. The build embeds UI assets with JavaScript Worker API modules. Standalone hosting uses Cloudflare Workers, D1 and optional R2; Auth0 handles independent sign-in. Gemini is consent-gated and optional. Deterministic calculations are separate from generated advice. Local tests use isolated SQLite and mocked providers; they do not establish real provider settlement, production security certification or Google indexing.

## Readiness

Current production and staging differ. Merchant activation, independent audit, full production recovery, accounting synchronization, statutory accounting and comprehensive device testing require further verification. See [production readiness](production-readiness.md).
