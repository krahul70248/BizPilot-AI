# Business scenario verification

`npm test` now includes 100 deterministic scenario checks using the built Worker and isolated SQLite.

Ten synthetic profiles span nine available industries: grocery retail, restaurant, online commerce, manufacturing, consulting, wholesale, freelance design, software startup, equipment rental, and book retail. Each profile uses distinct transaction quantities, prices and costs, including fractional stock or service-only orders.

The scenario suite checks empty data, physical stock and service orders, order replay, invalid quantities/overselling, exact import replay, changed-order preview, atomic rejection of mixed invalid imports, reserved order IDs, ordinary import preview/commit/replay, and ledger validation plus tenant isolation.

## Reproduced defect

The append-import preview reported an altered recorded order as a new row. This bypassed the protection in the dataset replacement endpoint. Submitting the altered row could overstate sales or revenue without the corresponding physical inventory movement.

The append-import endpoint now rejects additions with internally recorded or reserved order IDs. Exact replays are still deduplicated. A mixed batch containing a conflict is rejected before any write. The UI documents the reserved prefix.

The baseline scenario failed before the fix; the full suite passed after the fix. This is not a claim of 100 distinct industries, 100 live customers, enterprise certification, or production load testing. The test database is disposable and no actual sales, payments, or provider requests are made.

For larger deployments, prioritize normalized storage and migration reconciliation, actual merchant settlement verification, production backup/restore drills, and independent security and accessibility review.
