# Production acceptance and independent audit scope

This checklist is a release gate, not a certificate. It applies to the actual deployed build and its database and identity configuration, not only the historical repository code.

## Merchant-owned payment acceptance
- Obtain the participating merchant's authorization and provider-confirmed live eligibility.
- Confirm a business-scoped merchant connection and least-privilege credentials via the provider; never send secrets through chat or commit them.
- Use an actual invoice and an explicitly authorized small real payment. The payer completes the transaction personally. Do not use real customer data for testing.
- Verify provider-side transaction ID, amount, currency, merchant identity, and final payment state against the invoice; reject duplicate, wrong-tenant and mismatched amounts.
- Confirm the actual payout/settlement in the merchant provider dashboard and bank reconciliation; payment success alone is not settlement.
- Record redacted evidence, time, version, and pass/fail; do not publish financial identifiers. No live settlement is verified as of 2026-12-09.

## Independent application security assessment
Have an independent assessor agree the scope, permitted test windows and test accounts. Use OWASP ASVS 5.0 as the assessment baseline: https://owasp.org/projects/asvs/.
- Inventory deployed build hash, routes, dependencies, cloud bindings and identity settings; establish repository-to-deployment traceability.
- Examine login and OAuth callback state, session rotation/expiry, logout and password recovery, authorization and cross-tenant isolation.
- Examine API input/schema validation, CSRF, SSRF, XSS, SQL injection, file handling and rate limits.
- Examine payment replay, reconciliation integrity, provider credentials, webhook authentication and idempotency.
- Examine AI consent, sensitive data minimization, prompt injection boundaries, secrets, logs and retention.
- Test backup/restore in an isolated environment, availability and operational incident handling.
- Provide a confidential dated report with scope, findings, severity, reproduction and remediation; independently retest fixes.
- No independent assessment or certification has been issued.

## Search visibility
Search Console property and submitted sitemap are established. The public homepage was eligible for crawling during the prior live inspection, but the indexed URL report remained negative on 2026-12-09. Monitor URL Inspection and sitemap status; only mark indexing complete when Google reports the URL is indexed. Do not expose private workspace pages for search.

## Release decision
Five CI workflows succeeded on documentation commit 0861b317e9ec3c5b9837255f080457bbe946af6d. Historical local v4 regression suite also passed on 2026-12-09; this does not certify hosted v28. Keep hosted and repository release identifiers distinct. Require actual merchant evidence, independent assessment, recovery drill and legal/privacy review before claiming enterprise production readiness.

## Latest internal release verification (2026-12-11)

- Local SQLite scale and recovery: 100 tenant datasets, 1,000,000 synthetic transaction rows, backup integrity check passed, all 100 tenants restored and unrelated tenant isolation verified. This does not establish production throughput or cloud disaster recovery.
- Offline payment contracts: five provider fixtures, amount mismatch rejection, tenant isolation, duplicate link rejection and test/live separation. No money moved.
- Offline accounting connectors: Zoho Books and QuickBooks read-only contract fixtures, redirect rejection, snapshot preservation, Tally consent and revocation. No real provider accounts queried.
- Business impact tests: nine synthetic industries, observed conversion calculations, authorization and terminal decision states.
- Payment, accounting and business-impact contracts are now part of the ordinary test suite.
- Google Search Console reported the homepage as discovered but not indexed; its Security issues report showed no issues detected. This is not an independent security audit or a guarantee of search visibility.

For actual pilot participation, use the voluntary invitation on the homepage. Begin with non-sensitive or synthetic business data. Record explicit consent and actual feedback before claiming adoption or customer outcomes. Merchant settlement requires merchant onboarding and authorized real payment evidence; certification requires a qualified independent assessor.
