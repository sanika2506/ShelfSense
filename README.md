# ShelfSense

ShelfSense is an **Industries** submission for the Campus & Industries challenge. It helps small retailers prevent stockouts and reduce losses from expired inventory.

The app is designed for a kirana shop owner who receives milk, bread, and snacks in batches and records sales while serving customers. The owner needs to know which stock to sell first and what to reorder without reconciling several notebooks. ShelfSense tracks stock by batch, records sales by hand or voice, and turns sales, expiry dates, and demand signals into markdown and reorder suggestions.

[Explore ShelfSense](https://shelf-sense-bgty.vercel.app/) · [Open the live demo](https://shelf-sense-bgty.vercel.app/app?demo=1)

## Screenshots

| Landing page | Inventory overview |
| --- | --- |
| ![ShelfSense landing page with the demo link](screenshots/landing-desktop.jpg) | ![Inventory overview with the markdown recommendation and expiry watchlist](screenshots/overview-desktop.jpg) |
| **Shelf Time Machine** | **Smart Bundles** |
| ![Scenario comparison for the bread forecast](screenshots/shelf-time-machine.jpg) | ![Bundle prices, cost floors, and estimated waste reduction](screenshots/smart-bundles.jpg) |

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the [local landing page](http://127.0.0.1:5173/) and choose **Launch Live Demo**, or open the [demo workspace](http://127.0.0.1:5173/app?demo=1) directly. The demo starts with 18 products, 8 batches, and 270 sales across 30 days. It runs without a Supabase account, and demo changes stay in your browser. Choose **Log In** or **Start Free** on the landing page to use a connected Supabase account.

```sh
npm run build
npm run preview
```

The production build includes a web app manifest and a service worker. Demo workflows can run offline after the app has loaded and cached its assets. Account data, live weather, and browser-managed speech recognition can require an internet connection.

## Demo walkthrough

1. Open **Overview** to see stock at risk, the shop health score, and the daily markdown recommendation.
2. Go to **Sales → Voice entry** and say or type “sold two milk one bread”. Review the two matched rows and confirm. The oldest sellable milk and bread batches each decrement.
3. Open the suggested markdown and use the slider to see the new unit price and the break-even discount before applying it. Future sales from that batch use the discounted price.
4. Go to **Reorders** and expand **Why this amount?** on Besan Ladoo or Lemon Soda. The demo uses rolling sample Diwali dates and sample hot weather to show both demand signals from a fresh browser.
5. Add or edit an event to see how the suggested order changes. Enter a shop location in **Settings** to use live weather.
6. Below the reorder table, select **Whole Wheat Bread** in **Shelf Time Machine**. Move the slider and toggle a markdown, reorder, or promotion to compare projected stock and rupees. **Smart Bundles** suggests items to sell together and estimates how much expiring stock each bundle could move.

## Supabase setup and instant signup

1. Apply [supabase/schema.sql](supabase/schema.sql) on fresh databases, then apply [supabase/signup.sql](supabase/signup.sql). For an existing ShelfSense database, apply only the additive signup migration. It creates private rate-limit and onboarding tables plus scoped functions. Existing inventory policies stay in place.
2. Enable email/password authentication and use your deployed origin in Auth URL Configuration so password reset links return to the app. Set a mail provider for real password reset delivery. Supabase’s built-in test mailer limits who can receive messages.
3. Copy [.env.example](.env.example) and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the browser. The older non-prefixed URL and publishable-key pair also works for a local build.
4. Set `SUPABASE_SERVICE_ROLE_KEY` as a **production-only sensitive server variable** on Vercel. The signup function uses `SUPABASE_URL` or the same `VITE_SUPABASE_URL` as the browser. Keep the privileged key out of every `VITE_*` variable, browser module, and Git commit. The Vite build rejects privileged credentials in client output.

**Email verification is intentionally bypassed for demo signup.** The browser posts to `/api/signup`. The Vercel function validates the email and password, enforces five attempts per IP in an hour through an atomic database function, and creates a confirmed user. The browser then signs in with the same credentials, lands in `/app`, and keeps the session across reloads. Password reset has its own mail flow.

The starter-shop RPC uses the signed-in owner's identity and loads 18 products, eight batches, and 30 days of sample sales on the first visit to an empty shop. **Start fresh** removes the starter records and **Reset sample data** restores them. User-created products, sales, and stock stay associated with the shop. The anonymous demo continues to store its own data in the browser.

For optional Supabase fixtures, run `npm run seed` with the Supabase URL and server key in your local environment. If the demo account needs to be created, set `SUPABASE_DEMO_PASSWORD` privately before running the command. The seed command preserves the password of an existing account.

An optional Turnstile hook turns on when `TURNSTILE_SECRET_KEY` is present. Set the matching public `VITE_TURNSTILE_SITE_KEY` and restrict the widget to your site. The app sends a token for the `signup` action and the server checks the token and hostname.

To re-enable account email verification, set `SIGNUP_REQUIRE_EMAIL_CONFIRMATION=true` to stop instant account creation, enable confirmations in Supabase Auth, and set `enable_confirmations = true` in [supabase/config.toml](supabase/config.toml) before pushing that config. Switch sign-up to the standard Supabase `signUp` confirmation flow and configure a mail provider before accepting public registrations. Existing confirmed accounts can still sign in. Do not point registration back at the privileged endpoint in that configuration.

## Deploy to Vercel

Import the GitHub repository into Vercel with the Vite preset and deploy `main`. Set the signup and browser variables above before deployment. The build command is `npm run build` and the output directory is `dist`. The signup function runs in Tokyo (`hnd1`), in the same region as the ShelfSense Supabase project. If you deploy with a different Supabase project, set `regions` in `vercel.json` to the closest Vercel region. Use `vercel dev` to exercise the server signup endpoint locally. The browser demo works with Vite alone.

## Tests

```sh
npx playwright install chromium
npm test
```

The release passed 25 Node tests and 12 Playwright tests. Coverage includes shop isolation and atomic sales, signup and session persistence, a reviewed voice sale, keyboard navigation at 320px, axe checks, and the planning tools after the browser loses its network connection. Lint and the Vite production build passed. [Testing instructions](TESTING.md)

## Interface and motion

The landing page shares the dashboard’s green and cream color palette. Amber marks expiry alerts. The GSAP-powered FadeContent component uses a short fade on the first view and reveals lower sections with mist as they enter view. The workspace sidebar and shared buttons respond to the pointer. These effects respect the browser’s reduced-motion preference.

## How it works

| Area | Approach |
| --- | --- |
| Inventory | Products have voice aliases, lead times, and optional barcodes. Batches keep their own quantity, cost, price, and expiry. Find items by typing or scanning a barcode where the browser supports `BarcodeDetector`. |
| Sales | Record sales manually or review a transcript from Web Speech in `en-IN`. The database skips expired batches and deducts stock by earliest expiry, then by receipt date. A sale with insufficient stock rolls back in full. Reusing a request ID safely retries the same sale. |
| Expiry | The forecast weights weekend days at 1.25× across the last 14 complete days. Demand is allocated to batches in expiry order. Risk is red above 50%, amber from 20% to 50%, and green below 20%. The suggested markdown is half the share of stock at risk, capped at 40%. |
| Reorders | The forecast multiplies the base rate by applicable event and weather signals, then covers lead time plus two safety days and subtracts sellable stock. Overlapping events use the largest factor up to 3×. Weather data is cached for three hours and falls back to a neutral multiplier. |
| Dashboard | Shows seven complete days of revenue and projected stock cost at risk. The health score starts at 100 and assigns equal weight to projected unit waste and the share of products with measured demand that need reordering. |
| Decision Trace | Expand **Why this?** on a markdown or expiry alert or **Why this amount?** in Reorders. The disclosure shows the forecast input, days, stock allocation or safety buffer, multipliers, and rounding that produced the recommendation. |
| Shelf Time Machine | Applies the existing reorder forecast rate for each of the next 14 days. Stock sells by earliest expiry, unused stock expires at the end of its last sellable day, and the first shortage is the first day with unmet demand. Compare stock, expired stock cost, and sales revenue alongside the base forecast. |
| Smart Bundles | Looks for at least one unsold unit in a batch expiring within three days. With at least three recorded baskets for that item, prioritize how often products were bought together, then the partner’s sales rate. When history is thin, pair categories such as dairy and bakery. Target 10% off the combined current prices and raise the price to the two batches’ combined purchase cost if needed. Skip bundles with no room for a discount. |

### Sample inputs and outputs

| Input | Expected output |
| --- | --- |
| Type “sold two milk one bread” | Review 2 × Amul Toned Milk and 1 × Whole Wheat Bread before saving. |
| 10 units in a batch, one day to expiry, 5 units/day forecast | 5 units at risk, **Watch** status, and a 25% suggested markdown. |
| 3 units/day, a 2× event, no weather boost, two days of lead time, and 9 units of stock | 6 units/day × four coverage days − 9 units in stock = **15 units to reorder**. |
| ₹54 combined selling price and ₹50 combined purchase cost | A suggested bundle price of **₹50** after applying the cost floor. |

## Assumptions and limitations

- Each account represents one shop. Dates use India Standard Time and prices use INR. The expiry model uses the last 14 complete days of sales, while the reorder model also uses event and weather signals.
- The Time Machine holds the adjusted daily forecast rate constant. It adds demand in proportion to the extra markdown percentage points for days with stock in the marked batch. The promotion adds 25% to demand on days 3 through 5. Reordered units arrive after the listed lead time. The simulation assumes their expiry lies beyond the projection.
- Bundle history uses checkout IDs in the demo and groups cloud sale lines by their exact transaction timestamp and sale source. The partner uses the earliest sellable lot’s price and cost. Waste estimates are bounded by projected leftovers, partner stock, and expected partner sales before the earlier expiry. Bundles can share stock, so their estimates are evaluated individually.
- Measuring actual waste avoided, supplier fulfilment, and customers’ response to discounts would require tracking shop outcomes after the recommendations are made.

## Technology and architecture

The frontend uses React, Vite, Tailwind CSS, Recharts, Lucide Icons, and GSAP. Supabase provides Postgres and email authentication. Open-Meteo supplies the weather forecast.

```mermaid
flowchart LR
  Shop[React workspace] --> Store[Shop data layer]
  Store --> Demo[Browser storage for anonymous demo]
  Store --> DB[Supabase with owner-scoped rows]
  Shop --> Rules[Client forecasts and recommendations]
  Store --> Rules
  Weather[Optional weather data] --> Rules
  Signup[Vercel signup endpoint] --> Auth[Supabase Auth]
```

- `src/pages` and `src/components` render the landing page and workspace. `src/hooks` coordinates shop state, loading, and forecasts.
- `src/lib/store.js` is the shop data layer for Supabase and the browser demo. `src/lib/shopInput.js` validates input before either mode writes it.
- `src/lib/decisionRules.js` defines decision thresholds and scenario assumptions. The forecast, risk, stock projection, bundle, and health modules run independently of React.
- `api/signup.js` is the server endpoint for instant account creation. The SQL under `supabase` manages owner-scoped access, inventory transactions, and onboarding.
- `test` covers rules and database behavior. `e2e` covers the browser flows. Run `npm run lint` before a build. To format edited files, pass their paths to `npm run format --`.
