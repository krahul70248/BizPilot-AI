# Business owner audit — 10 December 2026 (IST)

## Scope
Latest v6 source, web UI read-only live report filters, isolated Node/SQLite owner journey, provider fixtures, auth and database regression. No production business record edited, no external provider calls in owner fixture, no real payments or messages. Live signup would send email, so provider registration was not performed. Baseline was 4d0dcca.

## Synthetic business
DEMO Pragati Office & Print, Patna; A4 paper count 20 + receipt 10 - sale 5 = 25, pens 50 - 10 = 40, printing service 20 units, binding material 0.3 kg fully sold in 0.1 + 0.2 kg, toner 1 with threshold 3, pseudonymous customer DEMO-CUST-001, synthetic ₹1,500 invoice and cash receipt, ₹1,100 supplier expense, synthetic employee Operations invitation/revocation. Calculated recorded sales ₹1,780, gross profit ₹542, net cash ₹400. Persisted database closed and reopened; test data removed only from disposable test directory.

## Reproduced and fixed
1. Fractional stock 0.3 minus 0.1 resulted in 0.19999999999999998 and blocked legitimate 0.2 sale (409). Decimal arithmetic for stock journals/receipts and deductions; exact zero and oversell prevention tested.
2. Operations member report was estimating stock risks from sales forecasts, not measured inventory (reported 2 rather than 1 measured risk and missed unsold toner). Use recorded stock and threshold shortfall, explicitly describe basis; role report and revoke verified.
3. Cash API converted boolean true to ₹1, accepted 200. Strict numeric amount validation now rejects malformed values; verified ledger remains unchanged.

4. Browser owner workflow timed out waiting for CRM submission after a background enterprise refresh could replace the form. Background reads now preserve dirty enterprise forms; successful explicit mutations still refresh their view. Added deterministic delayed-read browser regression; local suite and GitHub Chromium rerun both passed.

## Results
PASS: 44 owner API operations against actual built Worker and SQLite, tenant isolation, invalid inputs, duplicate order rejection, multi-line basket, service order, CRM stage update, manual invoice reconciliation, cash, persisted reopen and revoked invitation.
PASS: npm test (backend/database/analytics/reliability/actual records/providers/OAuth/standalone auth/load/guest/owner journey). 107 auth gates, 32 authenticated GET routes, 75 cross-origin/malformed mutations and 200 scenario/record calculation cases.
PASS: payment and accounting contract fixtures; five payment providers, read-only mocked accounting, token privacy and test/live separation. No actual bank settlement.
PASS: impact suite covering nine industries, action evidence, conversion percentage and local plan.
PASS: locally simulated 100 tenants and 1,000,000 synthetic transactions, SQLite integrity and backup restoration.
PASS: live 7/30/90 day report filters and honest empty states; production data not changed.
PASS: first GitHub Chromium run checked 27 views across six widths, 12 logo/theme checks, stock-to-sale and action-to-impact workflows, profile, cash validity and ledger download. FIXED: CRM submission timed out in the first run; after preserving form drafts, the successful rerun 48384937947 verified all 162 viewport/navigation checks, 12 theme/logo checks, stock and action workflows, profile, invalid expense, cash CSV download, delayed read/CRM stage, invoice and refresh persistence. All six GitHub workflows at source commit 22c5166 passed.
BLOCKED: live merchant settlement, Zoho/QuickBooks OAuth, Tally physical installation, independent external security review, real provider credentials and actual email signup. No real payment or actual message authorized.
BLOCKED: Google Search Console shows discovered, currently not indexed; sitemap discovered; indexing is controlled by Google.
NOT TESTED: comprehensive physical-device performance, every individual button and invalid form input, signed-in real external test accounts, production backup restoration, full GST invoice compliance, actual customer usability.
NOT TESTED: destructive record deletion; journal corrections use a measured adjustment, no unrestricted deletion requested or implemented.
NOT VERIFIED: latest fixes deployed to production. Source committed on GitHub. Browser run is now verified. Deploy a reproducible release and verify production before wider launch.
## Priority recommendations
Critical — independent security review, verified deployment and recovery plan; do not claim certification.
High — bank/provider reconciliation and merchant onboarding; live accounting registration; account-level audit/export and compliant invoice workflow; use reversal/correction entries rather than deleting records. Start with controlled real merchant pilot only after explicit approval.
Medium — role report readability, simplified navigation, mobile accessibility and comprehensive UI end-to-end tests, search/filter/pagination where real record volumes demand them.
Low — extra AI modules only once demonstrated customer outcomes justify them.
## Readiness
Controlled demo/pilot candidate, not independently certified for unrestricted production operation. No production customer records were modified. See tests/owner-journey.mjs for reproducible evidence.
