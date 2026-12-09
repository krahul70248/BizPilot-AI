# Internal verification — 9 December 2026

Scope: available local private-hosting release artifact (SHA-256 `4364628c49192ef688514e2fc6cb1e03d95709be3d9ea0ccc216d0ad76a5e418`), and non-mutating browser checks against the independently hosted Cloudflare workspace. These are separate builds; production source parity and security are not established by the local artifact checks.

## Results

- 347 assertions passed against the local artifact using synthetic in-memory storage.
- 83 enumerated exact API paths (excluding health and dedicated ingestion endpoints) rejected anonymous GET; all 249 cross-origin POST/PUT/DELETE requests against those paths returned 403.
- Public root and login returned 200, no-store and a content security policy disabling object embedding. Anonymous health returned only status.
- Synthetic dataset write/read passed; a second synthetic owner could not read the first owner's rows. Four malformed/invalid requests and an incorrect content type were rejected.
- Production workspace displayed version 28.0, authenticated dashboard and commerce module.
- Cloudflare production dashboard displayed an active deployment at 100% traffic.
- Live Stripe Connect availability check returned **Platform credentials not configured. Use your merchant dashboard instead.** No merchant account is available to authorize at present. No live transaction, merchant credentials, or real settlement were attempted.
- Previous Search Console inspection reports homepage not indexed; a request and submitted sitemap are not proof of inclusion.

## Limits and release decision

The synthetic identity header is only appropriate behind a trusted authentication boundary. It must not be treated as an internet-facing authentication mechanism. Local in-memory checks do not exercise production Auth0 sessions, Cloudflare bindings, database concurrency or all route families. Keep the existing live deployment intact; no application change was necessary for this check. Do not publish the private-hosting artifact as the independent production worker.

Independent audit, live merchant settlement, full disaster recovery, legal/privacy review, Google indexing, and build provenance remain open. See [production acceptance](production-acceptance.md).
