# BizPilot Retail & Wholesale: comparative staging exercise

Fictional Bihar retailer and wholesaler; FY 2025-26. Execute against the actual worker with a temporary SQLite D1-compatible adapter. External services disabled. No production changes.

## Reproduce

```bash
npm run build
node tests/retail-simulation.mjs --evidence=/tmp/retail-baseline
node tests/retail-simulation.mjs --optimized --evidence=/tmp/retail-optimized
node tests/retail-http.mjs /tmp/retail-baseline
node tests/retail-http.mjs /tmp/retail-optimized
BIZPILOT_LOCAL_DATA_DIR=/tmp/retail-baseline node scripts/local.mjs --port 8877
```

Open localhost:8877, select the fictional business, then Financial books. The local server is localhost-only and uses a development identity. Never run it as public hosting. The evidence directories contain fictional test DB snapshots and transaction-level JSON. Use fresh output directories. Playwright browser test: `node tests/retail-browser.mjs /tmp/retail-baseline` after installing Chromium and Playwright. Browser launch was blocked by missing Chromium in this execution environment.

## Results

| Metric (INR) | Baseline | Optimized |
|---|---:|---:|
| Net revenue | 678269.00 | 679655.00 |
| COGS | 498157.59 | 494984.60 |
| Gross profit | 180111.41 | 184670.40 |
| Expenses | 150001.00 | 143401.00 |
| Profit before tax | 30089.23 | 41240.24 |
| Cash excluding reserve | 160221.36 | 399844.06 |
| Inventory | 274128.23 | 50749.76 |
| Receivable | 8420.78 | 2298.24 |
| Payable | 12681.14 | 11651.82 |

Same demand (31,281 units before 12 returns). Changes to costs, price, replenishment and collections are assumed scenario inputs, not actual market results. 1,442 and 1,150 successful operations. 1,502 and 1,210 checked API calls. Reopened persisted DB and confirmed reports and journal by HTTP. Each scenario exercises 30 deterministic advisor queries. No live Gemini. No independent audit or payment settlement.

The new financial books UI reads the actual journal, offers journal entry forms, filter, export and browser print. It does not unify legacy modules. Visual verification outstanding. No statutory ledger or live rollout: taxes, depreciation, invoice-level allocations and aging are still missing.
