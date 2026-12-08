# Testing ShelfSense

Install dependencies and Playwright Chromium, then run the full suite.

```sh
npm ci
npx playwright install chromium
npm test
npm run lint
npm run build
```

`npm test` runs the Node and browser suites. Run `npm run test:unit` for the forecast, expiry, markdown, health, stock projection, bundle pricing, input validation, and Postgres checks. The Postgres tests verify shop isolation, first-expiry-first-out deduction, duplicate requests, and rollback on insufficient stock.

`npm run test:e2e` builds the app into `.playwright-build` and starts a local Vite preview. It tests landing navigation, authentication, starter data, a reviewed voice sale, expiry watchlist, markdowns, and reorder explanations. It also checks three routes with axe, exercises keyboard navigation at 320px, and reloads the service-worker-cached demo while offline to test decision traces, the Time Machine, and Smart Bundles. Auth and inventory fixtures keep the local smoke tests independent of Supabase. Set `PLAYWRIGHT_EXECUTABLE_PATH` to use an installed Chromium-based browser.

Set `SHELFSENSE_E2E_URL` to a deployed test environment to exercise its real signup. The signup test creates one disposable account. The tests that record sales against an authenticated shop use the isolated local fixture.
