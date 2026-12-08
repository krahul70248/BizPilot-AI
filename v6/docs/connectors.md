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

## 19.0 — registered OAuth and payment verification
Register a server-side OAuth application with Zoho Books (India) and Intuit. Register the exact callback URL `https://bizpilot-ai-rahul.rahul-kumar-5568.chatgpt.site/api/oauth/callback`. Set deployment secrets `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET`, and `OAUTH_VAULT_KEY` (32 random bytes encoded as 64 hexadecimal characters). Set `QBO_MODE` to sandbox or live according to the registered credentials. Never commit these values. Keep the encryption key backed up securely; rotating it without migration requires reauthorization. OAuth controls stay disabled until their required configuration exists. Zoho uses invoice read access; Intuit requests its accounting scope, and BizPilot only queries invoices. Local disconnect deletes local authorization; revoke the application's access in the provider account separately.

After consent, use Sync now, or keep the authorized workspace visible for a 15-minute refresh. Background sync requires a verified deployment runtime cron trigger invoking the Worker scheduled handler, plus `OAUTH_CRON_ENABLED=true`; this deployment has not activated that trigger. The scheduler processes at most 100 connected entries per execution. Sync retrieves up to 100 invoice records per snapshot, not a full ledger replication. Tally remains the separate local bridge.

Commerce & payments now supports provider-side verification of an existing merchant checkout for Stripe, Cashfree, PhonePe and PayPal. Create the checkout in your merchant account with the exact unique invoice reference printed by BizPilot (Stripe client_reference_id; Cashfree link_id; PhonePe merchantOrderId; PayPal purchase-unit custom_id). For Stripe and PayPal enter the provider session/order ID too. Submit merchant credentials for this operation only. The INR invoice must match full provider-confirmed payment, currency and reference; sandbox records never settle a live invoice. PayPal requires a completed full capture; no capture is initiated by BizPilot. Provider-specific currency and regional eligibility apply. These four adapters retrieve and reconcile existing checkouts; they do not create checkout sessions. Razorpay continues to support direct checkout creation and verification.

References: https://www.zoho.com/books/api/v3/oauth/ ; https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/oauth-2.0 ; https://docs.stripe.com/api/checkout/sessions/retrieve ; https://github.com/cashfree/cashfree-pg-sdk-python/blob/master/docs/PaymentLink.md ; https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/order-status ; https://developer.paypal.com/api/orders/v2 .
