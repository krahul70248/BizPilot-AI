# BizPilot AI — CTO engineering review (2026-12-16)

## 1. Existing project assessment
Exact main commit `8398623f6354ef3b3524b0aa39269e9385f14e39`, 165 Git blobs independently matched. V6 release 28.3.0 is the current focus; original Python and historical v3-v5 are retained. Worker and D1-style persistence, per-business records, standalone authentication, encrypted provider credentials, explicit approvals, optional integrations and local synthetic test architecture already exist. Do not equate a sandbox test with real payments or audited accounts.

## 2–4. Global research, relevant solutions and problems
JavaScript floating-point Number representations do not guarantee decimal ties; exact integer arithmetic is useful at financial boundaries. Razorpay payment-link API amounts are currency subunits. OWASP ASVS/NIST SSDF guide secure verification; OpenTelemetry is relevant for bounded observability; WCAG 2.2 guides inclusive review. Mature billing needs exact amount reconciliation and explicit currency, reliable idempotency, tenant isolation and carefully controlled external side effects. Existing database and integration architecture is appropriate for this targeted patch. No external implementation copied.

## 5–6. Confirmed defects and verification
Four reproducible tests failed on baseline; all pass on this patch:
1. INR 1.005 cash receipt was stored as 1.00 instead of the intended nearest paise (1.01).
2. Invoices and draft tax could calculate incorrect minor units at decimal multiplication ties.
3. A balanced 0.10 + 0.20 cash out and 0.30 cash in appeared slightly negative across finance views and could cause false risk signals.
4. Direct test/live-mode payment-link amount calculation used imprecise ties; synthetic provider fixture validates exactly 101 paise for 1.005.

## 7–8. High-value recommendations and implemented features
Implemented a single exact decimal-product, half-up minor-unit conversion using BigInt; reject unsafe results, support scientific notation from JSON numbers, and keep stored records and public response units compatible. Accumulate recorded INR cash and existing minor-unit invoices as safe integers before converting to display units. Reuse that policy in enterprise, adaptive, impact, global, launch and commerce paths. Include the new regression suite in the existing CI test command. No old financial records modified. No accounting/tax compliance claim: tax calculation remains a draft estimate subject to professional review.

## 9–11. Architecture, security and performance
Preserve the existing business-scoped storage, auth, approval, merchant authorization, mock integration and idempotency gates. The patch doesn't initiate or verify real funds and introduces no network or dependency. Exact arithmetic prevents erroneous provider amounts and misleading cash flags. No measured performance improvement claimed; 500 synthetic accounts completed all local concurrency waves and existing isolation checks after changes. Integer sum of 5,000 capped cash entries and 500 capped invoices fits safe integer range. Residual risk: frontend/guest and legacy analytics use floating-point for estimates; arbitrary input decimals beyond JSON Number precision are not fully preserved. True general ledger needs an explicit policy and independently reconciled source transactions.

## 12. Testing evidence
- Baseline V6 entire npm test command: passed.
- Patched V6 npm test (build, artifact validator, backend, database, analytics, reliability, auth, provider contracts, load, guest, owner journey, assistant, business scenarios, cash watch, 4 new money regressions, 500 synthetic users, payment/accounting contracts, business impact, premium overview): exit 0.
- 100 business scenario checks across ten synthetic profiles and nine industries; 500 distinct synthetic users across five waves; 500 each tenant isolation, cohort accuracy, below-cost loss, scenario accuracy and invalid-write preservation; SQLite integrity ok. This is in-process, not 500 real production sessions.
- Historical root Python: 9/9 and frontend analytics script passed. V3, V4, V5 npm test each exit 0.
- Provider tests use fake credentials and mocked responses; no real financial data, OAuth exchange, settlement or external transaction.
- Browser responsive, hosted D1, production provider endpoints and independent security audit remain unverified here.

## 13. Benchmark against mature engineering
| Dimension | Current evidence | Gap / evidence gate |
|---|---|---|
| Architecture | scoped records, local SQLite adapter and revision guards | independent D1 concurrency/restore and sustained operation |
| Financial integrity | integer minor-unit boundaries, four regressions | fully auditable double-entry ledger, reversals, reconciliation |
| Security and privacy | synthetic auth, payment scope, secret redaction tests | independent threat model and live configuration review |
| Reliability and performance | successful local 500-user suite | hosted peak demand, cold start, RPO/RTO, provider fault injection |
| Maintainability and testing | full historical and V6 regressions | reduce duplicate financial implementation, CI provenance |
| UX and accessibility | existing app; VM UI checks | browser, device, accessibility and business-user studies |
| Deployment | validate built worker artifact | monitored release, rollback and payment acceptance approval |

## 14. Roadmap
| Recommendation | Reason/benefit | Complexity | Reference |
|---|---|---|---|
| Canonical currency-aware ledger and reversible corrections | avoid duplicate/fractional entries and preserve reconciliation | high | Razorpay subunit contract, existing D1 revision design |
| Provider webhook reconciliation, replay and incident workflows | distinguish test, recorded and confirmed settlement | high | provider docs, OWASP ASVS |
| Privacy-aware metrics, SLOs, tested backup/restore | measure reliability without exposing customer details | medium/high | OpenTelemetry, NIST SSDF |
| Deterministic AI evidence and uncertainty evaluation | avoid invented business advice or metrics | medium | NIST SSDF, existing mocked tests |
| Real mobile/accessibility/independent owner evaluation | reduce onboarding and interaction friction | medium/high | WCAG 2.2 |
| Release provenance and independent security assessment | maintain supply-chain trust | medium/high | SLSA |

Sources: [MDN Number](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number), [safe integers](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER), [Razorpay payment-link amount units](https://razorpay.com/docs/api/payments/payment-links/cancel-standard/), [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [NIST SSDF](https://csrc.nist.gov/pubs/sp/800/218/final), [OpenTelemetry](https://opentelemetry.io/docs/concepts/signals/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [SLSA](https://slsa.dev/spec/v1.2/).

Review only; no merge, migration, live payment or production release.
