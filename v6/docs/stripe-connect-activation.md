# Stripe Connect existing-account authorization

BizPilot supports an opt-in OAuth path for merchants with eligible existing Stripe accounts. It is not active without an approved, registered Stripe platform and matching mode credentials. Stripe recommends newer hosted onboarding for new Connect platforms; this adapter is specifically for existing-account OAuth.

Configure encrypted STRIPE_CONNECT_SECRET and STRIPE_CONNECT_CLIENT_ID, STRIPE_CONNECT_MODE=test (or live only after sandbox acceptance), and the existing PUBLIC_ORIGIN. Register the exact callback PUBLIC_ORIGIN/api/gateways/stripe/callback in Stripe's Connect settings. Do not put keys into GitHub or merchant setup forms. Authorization requests read_write because Stripe requires it for Connect platforms; BizPilot uses the account reference for read-only checkout verification, never to charge or capture payments.

The server stores only the provider account ID and connection metadata, binds and consumes OAuth state, rejects cross-owner callbacks and duplicate merchant assignments, checks environment, and supports provider-confirmed revocation. Sandbox payment verification leaves invoices unpaid; live payment verification is not proof of bank settlement.

Tests use mocked provider responses. No platform credentials, real authorizations, charges, settlements, or third-party audits were observed. Other gateways remain merchant dashboard setup until approved provider-specific onboarding integrations are available.

Official reference: https://docs.stripe.com/connect/oauth-reference
