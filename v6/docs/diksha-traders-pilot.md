# Diksha Traders — isolated accounting pilot

Fictional data, April 2025–March 2026; last posting March 28. Prices are simulation assumptions, not market quotes. Network denied; temporary SQLite database removed after test. The worker API and production-compatible database adapter were exercised, not real payment APIs or the browser.

## Reconciled annual results

| Metric | Recorded result |
|---|---:|
| Net revenue | ₹678,269.00 |
| COGS | ₹498,157.59 |
| Gross profit | ₹180,111.41 |
| Operating expenses | ₹150,001.00 |
| Stock loss and purchase return variance | ₹21.18 |
| Profit before tax | ₹30,089.23 |
| Cash/bank excluding reserve | ₹160,221.36 |
| Working capital cash reserve | ₹50,000.00 |
| Inventory | ₹274,128.23 |
| Receivables | ₹8,420.78 |
| Payables | ₹12,681.14 |
| Assets | ₹542,770.37 |
| Owner equity | ₹530,089.23 |
| Working capital | ₹480,089.23 |

Net after-tax profit is unavailable (tax and depreciation not modeled). Inventory turnover based on average opening/closing inventory: 1.9.

Posted 1442 operations; 1443 journal entries including opening; 1502 checked API calls; 600 sales. Concurrent sale test returned 201 and 409. Reopened SQLite and compared report. Advisor statuses: 20 recorded, 5 estimates, 5 insufficient data.

## Monthly records

| Month | Revenue | Profit before tax |
|---|---:|---:|
| 2025-04 | ₹60,271.00 | ₹5,363.00 |
| 2025-05 | ₹57,429.00 | ₹4,740.00 |
| 2025-06 | ₹49,053.00 | ₹1,952.00 |
| 2025-07 | ₹51,841.00 | ₹2,954.00 |
| 2025-08 | ₹59,846.00 | ₹5,337.00 |
| 2025-09 | ₹64,472.00 | ₹5,463.16 |
| 2025-10 | ₹67,040.00 | ₹5,451.37 |
| 2025-11 | ₹41,143.00 | ₹-7,427.30 |
| 2025-12 | ₹51,347.00 | ₹637.37 |
| 2026-01 | ₹51,465.00 | ₹490.61 |
| 2026-02 | ₹59,952.00 | ₹2,309.13 |
| 2026-03 | ₹64,410.00 | ₹2,818.89 |

## Reproduce

From v6 run `npm run test:books`. Integer paise. Opening POST requires explicit confirmation. Use a separate workspace and never duplicate transactions with legacy tools. API: GET books/status, POST books/open, POST books/post, GET books/records, GET books/report, GET books/advisor?question=1.

## Limitations and rollout gate

This is an opt-in API pilot, not a production accounting-system replacement. No automatic integration with existing dashboards, invoices, or operational records. No tax, invoice-level aging/allocations, depreciation, loan accounting, bank reconciliation, correction journal, accounting close, or full UI. The 30 advisor questions are deterministic facts and labelled estimates, not a Gemini test. Real payments, third-party sync, browser login/mobile, independent audit and Google indexing were not tested in this run. Do not use as a statutory ledger. Production rollout requires UI integration, accounting review, return/credit allocation design and performance testing.
