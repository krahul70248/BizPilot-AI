# BizPilot AI 3.0

Retail decision intelligence designed for small business owners. Analyze transaction data, forecast demand, test decisions before spending, and ask a grounded Gemini assistant. The demo uses synthetic transactions; it does not require an external ERP.

## What's new in 3.0

| Module | Capability |
| --- | --- |
| Scenario lab | Compare price, assumed demand changes and inventory against a baseline; estimate revenue, gross profit and cash needed |
| Invoice scanner | Gemini multimodal extraction, editable review, explicit consent, and user-entered cost/current stock before importing |
| Voice assistant | Hindi/English speech recognition and read-aloud via browser APIs, with text fallback |
| Smart alerts | On-demand stock risk, unusual daily revenue, weekly revenue and gross-profit declines |
| Business profiles | Up to 20 profiles per authenticated identity; storage paths isolated per owner and business |
| Portfolio showcase | Source, architecture, tests, launch instructions and release notes |

## Run locally (Node 22+; no packages)

```bash
npm test
npm run dev
```

Open http://localhost:8787. Optional Gemini: set environment variable GEMINI_API_KEY before starting the process; default model GEMINI_MODEL=gemini-3.5-flash-lite. Do not commit credentials. The development adapter listens on loopback only and uses a fixed mock local identity; never expose it publicly.

## Architecture

```mermaid
flowchart TD
  UI[Dashboard and voice UI] --> API[Worker API]
  UI --> Calc[Forecasts and scenarios]
  API --> Auth[Trusted platform identity]
  Auth --> Store[Owner and business scoped R2]
  API --> G[Gemini text and vision]
```

Hosted authentication and access are provided by the platform. The Worker rejects missing identity on business routes, validates profile ownership on every request, and uses hashed stable user IDs to partition object storage. Browser consent is required for Gemini input. Invoice images are not stored. Raw order IDs are excluded from the AI aggregate prompt. No automated purchases or payments are performed.

## Data and limitations

CSV: date,product,units,price,cost,stock,order_id. ISO dates; INR prices and costs per unit; latest stock value per product. Maximum 50,000 rows, 300 products, 730 calendar days. Forecasts and what-if results are estimates. Scenario demand changes are manually supplied assumptions. Smart alerts are calculated in the active dashboard, not scheduled notifications. Voice depends on browser support and permission. Gemini availability and image extraction accuracy depend on Google; review every extracted row. The deployment remains private; profiles are isolated, but additional users need access granted by the owner. The old shared demo dataset is not automatically migrated into personal profiles.

## Testing

`npm test` validates build, forecasting, scenario calculations, CSV handling, view rendering, alerts, authentication, tenant and business isolation, data persistence, budget and Gemini request/response contracts (mock provider). A separate live provider test used a synthetic two-item invoice and correctly extracted both line items. No real customer data used in tests.

## Showcase (synthetic demo, local browser preview)

![Dashboard](docs/dashboard.jpg)

![Scenario lab](docs/scenario.jpg)

[Smart alerts screenshot](docs/alerts.jpg) · [Invoice scanner screenshot](docs/invoice.jpg) · [16-second screenshot walkthrough](docs/walkthrough.mp4)
