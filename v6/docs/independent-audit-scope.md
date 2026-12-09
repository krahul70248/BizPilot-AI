# Independent security assessment and launch acceptance scope

Status: proposed scope, not a completed audit or certification.

## Assessment boundaries
- Use an isolated, owner-authorized staging deployment with synthetic business records and test identities.
- No production customer data, live payment charges, denial-of-service, destructive tests, or third-party infrastructure testing without separate written authorization.
- Auditor receives temporary least-privilege access; never shared production secrets or unrestricted administrator credentials.
- Baseline: OWASP ASVS 5.0, target Level 2 where applicable; record applicability and evidence for each assessed control.

## Required coverage
- Auth0 OAuth/OIDC, email verification, PKCE, state, nonce, session expiry, logout and recovery.
- Tenant isolation, role enforcement, broken object authorization, API authentication, CSRF, XSS, injection, file uploads and input validation.
- Merchant-owned payment verification, amount/currency/reference matching, replay, idempotency, sandbox/live segregation and settlement reconciliation.
- AI consent, prompt injection, data minimization, secret redaction, external request boundaries, rate limits and quota abuse.
- Cloudflare configuration, D1 access and encrypted backup/restore, logging and incident response.

## Deliverables and release gate
- Independent signed report with scope, dates, methodology, evidence, findings, severity and remediation guidance.
- Retest resolved critical/high findings; document accepted residual risks with owner approval.
- Confirm dedicated public Google OAuth credentials, verified email/password account and separate merchant sandbox/authorized live settlement evidence.
- Do not label the application certified or fully verified until independent assessment and applicable production acceptance gates are met.

Reference: https://asvs.owasp.org/
