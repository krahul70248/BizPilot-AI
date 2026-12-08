# BizPilot AI 6.1 — Adaptive Business Intelligence OS

**Founder & Developer: Rahul Kumar**

Run locally with Node.js 22.13+: `npm test` and `npm run dev`. Open http://localhost:8787. The loopback development adapter uses local SQLite and a fixed synthetic identity. Do not expose it publicly.

## 6.0 — Adaptive Business Intelligence OS

**Founder & Developer: Rahul Kumar.** Software should adapt to the business, not the other way around.

The dashboard reads the selected workspace's business type and presents actual industry KPIs, relevant operations forms, suggested actions and user-pinned modules. No synthetic revenue or inventory is shown on the adaptive dashboard. Sales analytics retains the clearly marked sample mode for demonstration and the earlier forecasting, product profitability and inventory screens where relevant.

| Industry | Daily operational inputs and calculated KPIs |
| --- | --- |
| Retail | Store visitors, transactions, returns, stockouts; conversion |
| Restaurant | Orders, covers, ingredient cost, food waste |
| E-commerce | Sessions, orders, returns, advertising spend; conversion and returns/orders ratio |
| Manufacturing | Produced units, defects, scheduled/runtime hours; defect rate, utilization and unused hours |
| Services | Active projects, billable and available hours, deliveries; utilization |
| Wholesale | Bulk orders, fulfilled orders, supplier deliveries and purchasing cost |
| Freelance | Active clients, billable and available hours, completed projects; utilization |
| Startup | Paying customers, new customers, monthly recurring revenue, acquisition spend; cost per new paying customer |
| Other | Work items, completions, customers served and operating hours |

Records are private and transactionally stored in D1 per owner, business, industry and date. Changing industry does not delete the prior industry records. Replacing a day requires explicit approval. Metrics use recorded activity in the trailing 30-day window and latest snapshots where indicated; incomplete activity is not extrapolated. A blank value means missing or undefined, not zero. Financial summaries use saved sales, cash, invoices and CRM data; they are not bank-connected. Inventory appears on stock-oriented analytics only, and earlier tools remain available through Show all tools. Custom builder pins up to eight shortcuts per industry. AI Business Doctor sends only operational aggregates to Gemini after consent, with no automatic action.

The system is a functional adaptive intelligence pilot, not a full manufacturing MES, restaurant POS or sector-specific ERP; operational data is entered manually. Production payment and WhatsApp activation still require provider credentials. Existing 5.1 security and deployment limitations apply.

Tests: nine profile schemas, calculated utilization and defect rate, duplicate date validation, industry history retention, preference persistence, owner isolation, mocked Gemini Business Doctor, all existing regression tests. Local browser QA verified changing from manufacturing to services, saving daily metrics, 75% actual synthetic-test utilization, pinned shortcuts and founder branding.

For provider setup and security limitations, see [5.1 documentation](../v5/README.md).


## 6.1 — Decision-to-impact loop

**Founder & Developer: Rahul Kumar.** The platform now closes the gap between analysis and human action.

- Data confidence check: recorded calendar days, latest operational record, sales and ledger presence. Missing activity is never interpreted as zero or a business-quality score.
- Reviewable AI action ideas: consented Gemini structured drafts based on current aggregate metrics; no automatic actions.
- Accountable tasks: title, responsible person/team label, due date, status, notes, optional industry metric target and direction.
- Verified-data snapshots: saved KPI baseline and completion outcome, linked by industry. Closing requires human-provided evidence. Target attainment is distinct from causation or ROI.
- Private industry task history, overdue counts and CSV export. The Responsible field is a label, not an employee assignment notification or authorization grant.
- All previous adaptive dashboards and commercial integration safeguards retained.

Tests cover task lifecycle, completion evidence, snapshot comparison, target direction, owner/industry isolation and mocked AI proposal generation. Live provider credentials, independent security review and real-customer pilot results remain launch gates.
