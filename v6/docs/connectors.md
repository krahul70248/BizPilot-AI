# Connected operations
Use Integrations & database in the authorized workspace. Create a POS token only when a compatible external system is ready. Copy it once to a secure secret manager; never place it in a browser frontend, repository, chat or public log. Revoke or rotate it when required. Token issuance does not prove external connectivity.

An external server can send POST /api/pos/ingest with Authorization: Bearer TOKEN and Content-Type: application/json. Example body (synthetic only):

```json
{
  "requestId": "8b098b96-83c6-4539-9af0-bcf385519cb1",
  "date": "2026-12-08",
  "confirm": true,
  "lines": [{"product":"Example product","units":1,"price":100,"cost":60,"service":false}]
}
```

Use a fresh actual date and stable unique UUID per order, not per retry. Record a measured opening count first for stock-tracked products. INR only. A successful response includes orderId and status, not the entire dataset. A repeated request ID returns conflict; inspect the source order and BizPilot records before retrying. The token is scoped to exactly one business, can only submit orders, and cannot read financial data. The database stores the token hash, not its plaintext.

Accounting exports provide saved sales, cash and invoices in separate CSV files. They are neutral exports, not automatic Tally/QuickBooks/Zoho Books integrations, tax submissions or reconciled bank statements. Review the destination column mapping.

Payment processing remains merchant-owned. Hosted links are explicitly unverified until manual reconciliation; configured Razorpay live UPI verification requires provider status, reference, currency and amount to agree. No real payment test was performed without an activated merchant. Independent security assessment and real provider certification remain required.
