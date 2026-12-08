# Internal security review — release 18.0
This is a developer-performed source review and automated test report, not independent penetration testing or certification.

| Control | Evidence |
| --- | --- |
| Owner and business isolation | 96 route authentication checks, separate snapshot and payment tests |
| Cross-origin mutation gate | 68 malformed/cross-origin checks; only explicitly scoped bearer ingestion endpoints exempted |
| Provider credential handling | No raw tokens or keys in saved records, fixed provider host allowlist, redirect rejection, 15-second timeout, password fields cleared |
| Provider request abuse | Per-owner hourly limit; idempotent invoice-specific checkout reservation |
| Payment integrity | Exact provider ID/reference/amount/currency/link match; test status never records real payment; simulated full payment and repeat reconciliation |
| Tally/POS bridge | Separate hashed tokens, scoped ingestion, revoke tests, XML DTD rejection and bounded voucher count |
| Data privacy | No customer names/contacts persisted in accounting snapshots; sandbox separately labelled |
| Database | Atomic staged writes, optimistic revision checks, existing synthetic SQLite recovery test |

Remaining risks/gates: no independently verified production penetration test; hosting-layer log/retention assessment; provider-approved OAuth applications; actual merchant onboarding/KYC, live provider sandbox validation with authorized accounts, Tally installation compatibility, real-customer exercise, production recovery drill, and security incident plan. Do not use this pilot to claim regulatory compliance or production certification.
