# Branded sign-in recovery — 9 December 2026

Cloudflare production version `da379a8f`.

## Observed problem
Auth0 monitoring showed a recent direct-login warning because the application lacked a default login URI. Earlier events included an interrupted/missing login session; later events showed successful Google sign-in and token exchanges. An old callback tab also returned a plain invalid-login response. These are distinct from business-data failures.

## Applied changes
- Saved the BizPilot application Login URI as `https://bizpilot-ai.krahul70248.workers.dev/login` in Auth0. The branded page allows the user to start a fresh authorization flow through its existing same-origin POST form.
- Added a configurable HTTP status to the branded sign-in page helper (existing success/unavailable defaults preserved).
- For invalid, expired and already-consumed callback state, return the branded page with static recovery guidance and HTTP 400, rather than plain text. The original state, expiry, one-time consumption, PKCE and identity checks remain enforced.
- Added a homepage link and clear sign-in retry guidance, without pretending a staffed support channel exists.
- Confirmed the active deployment and navigated to the callback without a code: the branded recovery page displayed email, Google and create-account controls. Existing authenticated dashboard and catalog template remained available after reload.
- No business records or authentication secrets were modified by the test.

## Deployment patch scope

This production auth wrapper is maintained in Cloudflare's editor; the historical repository frontend/backend does not contain the same wrapper. These are the exact behavioral changes to reproduce, not a claim that the complete live bundle is committed.

```js
// Extend the existing page helper signature:
function page(ready, notice = "", providerBase = "", httpStatus = ready ? 200 : 503) {
  // Existing HTML and security headers; use httpStatus rather than the old
  // ready ? 200 : 503 expression in the respond(...) call.
}

// In the existing /auth/callback handler preserve the original conditions.
// Replace only the corresponding response expressions:
return page(true, "Your sign-in session is no longer valid. No business records were changed by this attempt. Choose email or Google to start again.", c.base, 400);
return page(true, "Your sign-in session expired. Please choose a sign-in method to continue.", c.base, 400);
return page(true, "This sign-in link has already been used. Please start a new sign-in.", c.base, 400);
```

The three response examples belong to separate existing conditional branches, not consecutive statements. Auth0 default route guidance: https://auth0.com/docs/authenticate/login/auth0-universal-login/configure-default-login-routes.

This change does not certify all login scenarios, independent security, merchant settlement, disaster recovery or indexing.
