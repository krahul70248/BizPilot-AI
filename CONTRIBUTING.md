# Contributing to BizPilot AI

Welcome! Contributions that make business operations more reliable, accessible and understandable are especially valuable.

## Local development

Use Node.js 22+ with SQLite support, Git and npm.

```sh
git clone https://github.com/krahul70248/BizPilot-AI.git
cd BizPilot-AI/v6
npm test
npm run dev
```

For browser regression testing, install Playwright and Chromium as described in the repository's [responsive CI workflow](.github/workflows/browser-responsive.yml). See [implementation guide](v6/README.md) for product behavior and limitations.

## What to work on

- Reproduce a bug in CSV import, financial calculations or stock tracking and add a regression test.
- Improve keyboard navigation, accessible labels and mobile layouts.
- Improve documentation or build a reproducible synthetic business fixture.

Open an issue first for large architectural changes. Small fixes can be submitted directly as a pull request with a clear explanation.

## Before submitting a pull request

- Explain the problem, reproduction steps, expected result and test evidence.
- Keep changes focused and regression tests repeatable.
- Use fictional data, local SQLite and mocked provider responses only.
- Do not include secrets, merchant credentials, real customer records or production database exports.
- Never trigger a real payment, customer message or external transaction during testing.
- Respect existing attribution and licensing. Public visibility is not a substitute for a license.

Security reports should follow [SECURITY.md](SECURITY.md).
