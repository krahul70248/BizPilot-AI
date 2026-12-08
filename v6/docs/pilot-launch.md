# Pilot launch checklist — BizPilot AI
Founder & Developer: Rahul Kumar

## Internal security review
- Authentication: platform-authenticated identity, per-owner business paths; reject anonymous business requests.
- Authorization: regression tests exercise cross-owner records, grant redemption and revocation, merchant operation gates.
- Integrity: optimistic D1 revisions and atomic batches; provider operation IDs scoped by owner/business; duplicate protection.
- Abuse: streamed JSON body ceiling, AI reservation budget per identity and globally. Global throttling is not a comprehensive WAF.
- Data exposure: CSP, no-store API responses, no private offline cache, no credentials in source. Hosted secrets stay server-side.
- Limits: this is an internal engineering review, not an independent penetration test or compliance certification. Production identity-header trust must be validated on the deployed edge. Backup/restore and load testing are required.

## Merchant onboarding
Each business owns its merchant account, completes provider KYC, and receives settlement directly.
Current: invoice-specific provider-hosted checkout link, explicit manual reconciliation.
Future: approved OAuth/connected-account flow, server-side token encryption, signed webhook verification, event deduplication, refunds/disputes and reconciliation. Razorpay onboarding APIs require partner registration. Stripe Connect requires configured platform and merchant onboarding. No real merchant account credentials should be pasted into chat.

## BizPilot subscription billing
Separate from merchant proceeds. A BizPilot-owned legal merchant account, approved plan pricing, cancellation and refund policy are required to collect the platform's own recurring fees. Current preference does not entitle or charge any user.

## Pilot acceptance sequence
1. Verify real Gemini using synthetic test in Growth Workspace.
2. Test at least two distinct authenticated pilot users and verify no shared records; perform independent review before real financial data.
3. Verify desktop and mobile layout, keyboard operation and screen readers.
4. Run backup/restore and workload tests.
5. Invite 5–10 consenting business owners, using synthetic or minimally necessary data initially. Collect usability and outcome feedback.
6. Only after approval and completion of gates, enable public onboarding and approved payment methods. Do not publish real private records.

## 9.2 test-mode setup
The platform sandbox adapter uses BIZPILOT_STRIPE_TEST_SECRET (test key only) with INTEGRATION_OWNER_HASH and INTEGRATION_BUSINESS_ID. It creates a fixed monthly-price test checkout and independently verifies checkout and subscription status. It never activates plan entitlements or collects real fees. One checkout per sandbox owner is permitted; reconcile uncertain operations in the provider dashboard rather than retrying. Private feedback records are scoped to each workspace and are not sent to the founder automatically.
