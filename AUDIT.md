# ShelfSense audit

Baseline captured on 8 December 2026 at commit `5fd88c8`. Browser tests used isolated data and never changed the live demo.

![Desktop baseline at 1440 pixels](screenshots/audit/before-desktop.jpg)

![Mobile baseline at 390 pixels](screenshots/audit/before-mobile.jpg)

## Workflow checks

| Step | Outcome |
| --- | --- |
| 1. Overview and markdown | The priority and price preview were clear. The range input worked with arrow keys and applying the markdown updated the batch. The chart had an invalid accessible label on its wrapper. |
| 2. Inventory | Barcode search and expired-batch indicators worked in the seeded catalog. A separate 510-product forecast fixture rendered all rows at once. |
| 3. Sales | Typed voice transcript and manual entry worked. Invalid quantities were rejected. An oversized second line rolled back the first line. A rapid double-submit recorded a single sale and the expired batch was skipped. The mobile sales-history table could not be focused for horizontal scrolling. |
| 4. Reorders and events | The calculation disclosure worked and event add/edit persisted. An empty shop and zero sales history produced usable empty/default states. |
| 5. Settings and offline | Coordinates persisted, slow weather requests fell back, and the demo loaded and navigated offline after the service worker took control. |
| 6. Account | Password sign-in, slow authenticated loading, and sign-out passed using isolated API responses. Public email delivery depends on the configured Supabase mail provider. |

Playwright completed 34 functional checks across 1440 px and 390 px. Axe reported recurring findings in 14 page scans. The baseline did not verify physical microphone or camera hardware, production email delivery, or the complete WCAG standard. The voice workflow used the provided transcript. The barcode workflow used typed search.

The local Postgres audit exercised a second authenticated identity and an anonymous identity against the checked-in schema. Cross-shop reads, updates, deletes, foreign inserts, forged ownership, and the stock deduction function were rejected or returned zero rows. The original seven tests also passed. The local audit used the schema committed to the repository. It did not use two live shopper accounts.

## Tooling baseline

- `npm ci` passed after stopping two older preview processes that held Windows dependency files open. npm warned about a deprecated transitive `glob` release and an unapproved esbuild postinstall script. The build used the installed binary.
- `npm test`, `npm run build`, and `npm run preview` passed. Vite warned about a 532 kB entry chunk. The production service worker precached ten entries, approximately 976 KiB.
- Lighthouse 13.7.0 ran against the production preview in Edge. PWA is no longer a Lighthouse score category. Offline behavior was measured with Playwright and the production build generated a service worker, manifest, and install icons.

| Preset | Performance | Accessibility | Best practices | SEO | LCP | Total blocking time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 82 | 96 | 100 | 91 | 3.2 s | 470 ms |
| Desktop | 100 | 96 | 100 | 91 | 0.7 s | 10 ms |

## Prioritized findings

| Priority | Evidence and impact | Resolution |
| --- | --- | --- |
| P0 | No stock corruption or cross-shop access in the tested cases. | Continue testing atomicity and access rules with each change. |
| P1 | Axe found visible-name mismatches on the brand and account links, an invalid chart label, and a non-focusable mobile sales-history scroll region. | Fix accessible names and give scrolling tables an explicit keyboard entry point. |
| P1 | Initial JavaScript and chart initialization left mobile performance below 90. | Lazy-load route code and avoid loading Supabase in the public landing experience. |
| P1 | Supabase's built-in test mailer limits delivery to accepted recipients. | Preserve email verification and make signup recovery clearer. Universal signup delivery needs a verified SMTP sender configured in Supabase. |
| P2 | Every product was rendered at once. Dashboard metrics lacked date filters, comparison, and actionable expiry triage. | Improve large lists and dashboard controls in the design and dashboard phases. |
| P2 | The root page opened the workspace directly, with no landing page, crawlable product overview, robots file, structured metadata, or system theme selection. | Add the requested landing page and visual system. |

The design direction uses compact stock-and-sales groupings and subtle green accents for data hierarchy. References include [StockFlow's inventory workflow](https://www.behance.net/gallery/244902971/StockFlow-B2B-Inventory-POS-Dashboard) and [this retail analytics dashboard](https://dribbble.com/shots/27799358-Inventory-Product-Listing-Sales-Analytics-Dashboard-UI).

## Desktop landing release

| Desktop surface | Performance | Accessibility | Best practices | SEO | LCP | Total blocking time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before, workspace at `/` | 100 | 96 | 100 | 91 | 0.7 s | 10 ms |
| After, landing page at `/` | 100 | 100 | 100 | 100 | 0.5 s | 0 ms |

The comparison measures the public entry before and after the route change. The workspace now lives at `/app`. Playwright verified the landing links, footer, FAQ, early legacy redirects, and offline workspace entry. Axe found no A/AA violations on the desktop landing page. The production build reported no oversized chunks.

[New desktop landing and footer](screenshots/audit/after-desktop.jpg)
