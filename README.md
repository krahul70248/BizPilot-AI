# BizPilot AI

**A workspace for small businesses to record sales, follow cash flow and test pricing decisions.**

[Open BizPilot](https://bizpilot-ai.krahul70248.workers.dev/) · [Local setup](#run-locally) · [Owner workflow](v6/docs/actual-workflow.md) · [Technical guide](v6/README.md)

Would a 5% discount pay for itself if it brought in 15% more sales? BizPilot lets a business owner test that question before changing prices. The same workspace tracks inventory, orders and expenses so the owner can compare a plan with actual results.

[![BizPilot Scenario Lab showing the baseline, changed price and resulting operating contribution](docs/screenshots/scenario.jpg)](docs/screenshots/scenario.jpg)

*Scenario Lab in the local v6 application. All numbers are illustrative.*

## Reproduce the example

Open **Scenario lab**, enter the figures below, then choose **Run scenario**. Use one currency for the entire comparison.

| Measure | Baseline | With discount |
| --- | ---: | ---: |
| Units sold | 100 | 115 |
| Selling price per unit | 500 | 475 |
| Direct cost per unit | 320 | 320 |
| Fixed expenses | 8,000 | 8,000 |
| Revenue | 50,000 | 54,625 |
| Contribution after fixed expenses | **10,000** | **9,825** |

Revenue increases by 4,625, yet the owner keeps 175 less after the entered costs. At a margin of 155 per unit, selling 117 units would exceed the baseline contribution. This calculation assumes sufficient capacity and unchanged unit costs. It excludes taxes and financing costs.

## From daily records to decisions

| Workflow | What the owner can inspect |
| --- | --- |
| Inventory and sales | Record stock receipts and adjustments. Stock-tracked sales reduce inventory when the order is recorded. |
| Sales analytics | Compare recorded revenue and cost of goods. Days without entries remain gaps. |
| Cash and expenses | Track incoming and outgoing money separately from booked sales. |
| Scenario lab | Vary price and sales volume without placing an order. |
| Business assistant | Ask about the workspace. The optional Gemini route checks consent before sharing aggregates. |

[![Fresh local business overview with a prompt to record the first order and no fabricated revenue](docs/screenshots/overview.jpg)](docs/screenshots/overview.jpg)

*Fresh workspace after skipping setup. The dashboard asks for a first sale before showing performance figures.*

## Architecture

The current implementation lives in [v6](v6/). The root Python code and earlier version directories preserve previous implementations. Start in v6 to reproduce the screens above.

```mermaid
flowchart TD
  UI["Browser workspace"] --> A["Cloudflare Worker entry"]
  A <-->|"Login and callback"| ID["Auth0"]
  A -->|"Session and workspace context"| API["BizPilot API"]
  API --> Ops["Orders, stock and cash"]
  API --> Analysis["Analytics and business rules"]
  Ops --> DB["D1 business records"]
  A --> Sessions["D1 auth state and sessions"]
  API -.->|"Optional consented request"| AI["Gemini"]
```

- [Frontend](v6/frontend/app.js) renders workspace views and runs interactive scenarios. [Guest mode](v6/frontend/guest.js) is distinct from a signed-in workspace.
- [Standalone entry](v6/standalone/auth.mjs) handles authorization code login with PKCE, verified identity and server-held sessions. [Auth tables](v6/standalone/schema.sql) store state, session hashes and rate counters.
- [Worker router](v6/worker/api.js) dispatches operational requests. [Database code](v6/worker/database.js) and the [business schema](v6/drizzle/0000_business_records.sql) separate business records, integration operations and security events.
- [Local adapter](v6/scripts/local.mjs) supplies a development identity, SQLite and local files. Bind it only to loopback. It does not demonstrate a live identity exchange.

### Operational API

| Method | Route | Role |
| --- | --- | --- |
| GET | `/api/real/snapshot` | Read a scoped operating snapshot |
| POST | `/api/real/stock` | Record an inventory change |
| POST | `/api/real/order` | Record a sale and apply stock rules |
| POST | `/api/assistant` | Request optional AI assistance with explicit aggregate-sharing consent |

See [real.js](v6/worker/real.js) for validation and [owner journey tests](v6/tests/owner-journey.mjs) for reproducible examples.

## Run locally

Use Node.js 24 and Bash. On Windows, WSL is a convenient option. From the repository root, run the following commands.

```sh
cd v6
npm test
npm run dev
```

Open [127.0.0.1:8787](http://127.0.0.1:8787/). Choose **Continue without sample data** to start empty. The local adapter writes to `.local-data/`. Use fictional business information.

The [test command](v6/package.json) builds the Worker, validates the artifact and exercises database, accounting, business scenarios, tenant isolation and mocked integrations. The complete v6 command passed locally on Node 24. Live settlement, merchant activation and independent security reviews require separate evidence.

## Deployment and configuration

[wrangler.toml](wrangler.toml) builds v6 and selects the standalone Worker with a D1 binding named `DB`. Follow the [standalone deployment guide](v6/standalone/README.md) for the database schema, identity provider and allowed callbacks.

| Configuration | When needed |
| --- | --- |
| `PUBLIC_ORIGIN`, `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET` | Independent hosted login |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional assistant configuration |
| Provider-specific credentials | Only for the [connectors](v6/docs/connectors.md) being activated |

Keep credentials in the deployment secret store. Never attach customer records, invoices or provider tokens to an issue.

## Development

Use a small synthetic fixture, include the baseline and expected result, and add a regression test in [v6/tests](v6/tests/). For integration changes, document how retries and partial failures affect stored records.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Production acceptance](v6/docs/production-acceptance.md) · [Release history](v6/RELEASE_NOTES.md)

## Project history

[Previous README in full](https://github.com/krahul70248/BizPilot-AI/blob/37d0414c046b494a8d246483dc378e0dab0101cd/README.md) · [All revisions](https://github.com/krahul70248/BizPilot-AI/commits/main/README.md) · [Rahul Kumar](https://github.com/krahul70248)
