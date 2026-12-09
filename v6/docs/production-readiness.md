# Production readiness and recovery (28.1)

The public `GET /api/health` endpoint checks database schema availability, returns HTTP 200 when accessible or 503 when unavailable, and never exposes tenant details or database errors. It is a readiness signal, not proof that every integration is operational. Configure an external uptime monitor against this endpoint and alert operators on sustained failures.

## Repeatable local checks

- `npm test`: functional, access control, malformed input, data isolation and recovery regression checks.
- `npm run test:scale`: synthetic local SQLite exercise with 100 independent tenants and 10,000 records each; verifies revenues, restores a backup, checks database integrity and tenant isolation. This is not a benchmark of live infrastructure or a million rows in one tenant.

## Before enterprise production

- Establish managed encrypted backups, retention and periodic restore drills to an isolated environment; record recovery time and recovery point objectives. The local backup test does not establish production backup coverage.
- Migrate high-volume tenants from bounded JSON records (4.5 MB per logical record) to normalized transactional tables, with pagination, indexes and migration reconciliation. Validate under realistic concurrent workloads at the target hosting provider.
- Configure independent authentication, production provider credentials, webhook verification, merchant onboarding and settlement reconciliation; test with authorized accounts.
- Commission an independent penetration test, resolve findings and set up operational monitoring and incident response. Rotate any API key previously shared in chat.
- Measure business impact against consented real records with a documented baseline and approved actions. Synthetic data demonstrates functionality, not customer ROI.
