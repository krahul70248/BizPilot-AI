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

## 18.0 — direct provider retrieval
In Integrations & database, select Zoho Books or QuickBooks Online, provide your own authorized short-lived access token and organization/realm ID, and select the correct region or environment. Fetch retrieves the first page (up to 100 invoice records), retaining only IDs, dates, amounts, balances and currency. The snapshot is isolated from actual sales; sandbox and live are labelled. Tokens are not persisted by application code, and no refresh token is collected. Full OAuth callback, delegated app registration, automatic background synchronization, and live vendor validation are not implemented.

TallyPrime: enable its HTTP listener on your own computer, keep it on localhost, and load the correct company. Create a Tally-specific token from Integrations. Run `python scripts/tally-bridge.py --company "Your company" --from-date YYYY-MM-DD --to-date YYYY-MM-DD --currency INR` to read locally, then add `--send` to review and submit. Use a period of at most 32 days. The script prompts for the token without echoing it. The bridge is read-only and its received snapshots are explicitly owner-supplied, not remotely verified. Test with your Tally release and company configuration; fixture tests do not establish live compatibility.

Commerce & payments: choose a saved unpaid invoice and enter your own Razorpay merchant key pair for the specific operation. Use test mode first. The checkout link is created on the merchant's account, not BizPilot's. Exact reference, link ID, currency, amount and full provider payment status must match before a live invoice is marked paid. A test result never marks the real invoice paid. Keys are not stored by the application; use only a trusted authorized deployment. No automatic credential refresh or webhook is provided. Cashfree, PhonePe, Stripe and PayPal remain hosted-link/manual reconciliation workflows.

Official API documentation: https://www.zoho.com/books/api/v3/oauth/ ; https://developer.intuit.com/docs/api/accounting/invoice ; https://help.tallysolutions.com/xml-integration/ ; https://razorpay.com/docs/api/payments/payment-links/ .
