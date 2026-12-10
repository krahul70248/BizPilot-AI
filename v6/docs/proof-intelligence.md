# Proof of intelligence: retail staging

Fictional test business, Bihar, FY 2025-26. Reused two actual existing SQLite worker databases; no real business data, no production writes. Live guest screen was used separately with aggregate baseline figures and returned matching revenue, gross profit and pre-tax operating result. Guest data is browser-local.

Independent repeatable replay: 2,900 baseline + 2,332 optimized checks (5,232). All journal postings balanced; all final SKU quantities, customer/supplier balances, monthly balances and 60 deterministic advisor answers reproduced. Five missing-data questions per scenario correctly refused. Live generative Gemini was not tested.

New endpoint GET /api/books/intelligence returns monthly operating balances, product and category evidence, and 20 explicit review questions per workspace. New UI renders review details, recommendations, verification and risks (browser execution pending). The old five-units slow-stock rule was replaced by period units below closing stock, explicitly a proxy, not aging.

## Key trade-off

Both runs sold 31,281 units before 12 returns. Profit before tax rose from INR 30,089.23 to INR 41,240.24. Closing inventory fell from INR 274,128.23 to INR 50,749.76, but 41 optimized SKUs now meet or fall below the configured threshold versus zero in baseline. Stockout incident and lost-sales history are not recorded. Do not infer that thinner stock is safe under real lead times.

The 20 questions are deterministic reviews, not 20 executed actions. Individual causality cannot be isolated from the bundled policy changes. No after-tax profit, invoice aging, loan, bank reconciliation or full operational integration. Local authorization and existing standalone mock Auth0 tests are not an independent security audit.

## Reproduce

Build then use existing retail-simulation.mjs to create isolated directories, then run node tests/proof-intelligence.mjs <directory> for each. The script reopens actual saved DB and independently replays journal. It writes proof-intelligence.json.
