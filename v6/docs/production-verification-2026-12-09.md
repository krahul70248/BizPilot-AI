# Production verification — 9 December 2026

## Release evidence
- Cloudflare release `48acf8e7`: empty-sales assistant guard and non-floating sign-out position.
- Live regression: with no recorded sales, checking Gemini and asking a business question previously returned "Use 1–50,000 rows"; after release `8c95328a`, the assistant returned relevant local guidance without the error. No private business records were modified.
- A live click on the floating assistant had overlapped fixed sign-out and ended the session. The latest release moves sign-out into the footer. The signed-dashboard HTML regression passes in CI. After a new successful Google login, live DOM verification confirmed the sign-out button is inside the footer, position static, and its bounding rectangle does not intersect the floating assistant. The assistant opened, answered an empty-stock question using local guidance, and retained the signed-in session.
- The public Help & Contact page remained available after deployment.

## Automated verification
[GitHub Actions v6 run](https://github.com/krahul70248/BizPilot-AI/actions/runs/48362958431) on commit `e7bd2caef2c63e43d87eedd33395fb53ad471608` passed, along with four other repository workflows. The two new regression tests passed: empty-workspace local assistant and logout placement. The existing suite exercised isolated synthetic sales, inventory, cash, basket, reporting, consent, OAuth and provider adapters. Reliability sweep covered 107 authentication gates, 32 signed-in GET routes and 75 cross-origin/malformed mutation checks. Payment and OAuth provider responses in that suite are mocked, not live provider results.

## Local scale and recovery
Re-ran `tests/scale-recovery.mjs` against archived v28.3 packaged worker with a local SQLite adapter; not a production load test.

| Metric | Measured result |
|---|---|
| Distributed synthetic tenants | 100 |
| Synthetic transactions | 1,000,000 |
| Write duration | 5,337 ms |
| p95 local snapshot read | 17 ms |
| Backup duration | 131 ms |
| Backup size | 125,820,928 bytes |
| Restored tenants | 100 |
| SQLite integrity check | ok |
| Tenant isolation during restore | verified |

## External release gates (not verified)
- Live merchant settlement: requires a verified business-owned merchant account, approved real payment, provider confirmation, reconciliation and payout evidence. No charge or payout was initiated.
- Stripe Connect, Zoho Books and QuickBooks require registered provider application credentials. Tally needs a real local installation and authorized bridge. The live Stripe availability check explicitly returned “Platform credentials not configured. Use your merchant dashboard instead.” The production accounting integrations screen showed app registration/setup required, and no successful sync.
- Gemini: empty workspace deliberately uses local guidance; the real provider response with non-empty consented data was not established in this run.
- Independent security audit: internal automated checks are not a third-party audit or certification. Production backup restoration, monitored production load, and complete source-to-deployment parity remain unverified.
- No guarantee of zero glitches or one-second performance across devices.
