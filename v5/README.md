# BizPilot AI 5.0 — Enterprise Intelligence Platform

Run with Node.js 22+: `npm test` and `npm run dev`. Open http://localhost:8787. Server-only optional environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `RAZORPAY_KEY_ID` (test only), `RAZORPAY_KEY_SECRET`. Local adapter uses a fixed development identity on loopback; never expose it publicly.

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
