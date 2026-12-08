# BizPilot AI 5.1 — Enterprise Intelligence Platform

Run with Node.js 22.13+: `npm test` and `npm run dev`. Open http://localhost:8787. Server-only optional environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `RAZORPAY_KEY_ID` (test only), `RAZORPAY_KEY_SECRET`. Local adapter uses a fixed development identity on loopback; never expose it publicly.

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

For previous features and CSV format, see [4.2 documentation](../v4/README.md).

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
