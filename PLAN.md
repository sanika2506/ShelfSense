# PLAN.md: ShelfSense (Waste-Zero Inventory Copilot)

**Challenge:** Campus & Industries | Build Smarter Ecosystems
**Vertical:** Industries (small retail / inventory)
**Headline features:** Voice-based sales logging, Festival & weather demand boost

---

## 1. Goal
Build a deployed, working web app that helps small retailers cut expiry waste and stockouts by turning inventory and sales data into daily actions. Submit a public GitHub repo (one branch, under 10 MB), a live link, full source and a README.

## 2. Scope

### Must have (MVP)
1. Supabase email login and an account-free browser demo.
2. Products and batch entry (qty, cost, price, expiry).
3. Sales logging by form and by **voice**.
4. Expiry risk score (red, amber, green) and discount suggestion.
5. Reorder suggestions with **festival and weather boost**.
6. Daily action card and a simple dashboard.
7. Seed data for the demo.

### Should have
- Discount simulator slider with break-even discount.
- Shop Health Score.
- Barcode scanning.

### Could have (future scope)
- Donation matcher, shelf heat map, multi-store.

## 3. Tech Stack
| Layer | Choice |
|---|---|
| Frontend | React + Vite + Tailwind (PWA) |
| Charts | Recharts |
| Backend/DB/Auth | Supabase (Postgres) |
| Voice | Web Speech API (`SpeechRecognition`) |
| Weather | Open-Meteo API (free, no key) |
| Deploy | Vercel |

## 4. Folder Structure
```
shelfsense/
├─ src/
│  ├─ components/ (Navbar, ActionCard, BatchTable, VoiceButton, RiskBadge, Charts)
│  ├─ pages/ (Login, Dashboard, Inventory, Sales, Reorders, Events)
│  ├─ lib/
│  │   ├─ supabase.js
│  │   ├─ risk.js          # expiry risk + markdown
│  │   ├─ forecast.js      # daily rate + reorder
│  │   ├─ voiceParser.js   # transcript -> [{product, qty}]
│  │   ├─ events.js        # festival multipliers
│  │   └─ weather.js       # Open-Meteo fetch + multipliers
│  ├─ App.jsx
│  └─ main.jsx
├─ supabase/schema.sql
├─ scripts/seed.js
├─ screenshots/
├─ .env.example
├─ README.md
└─ PLAN.md
```

## 5. Data Model
```sql
products(id, name, aliases text[], barcode, category, cost, price, lead_time_days)
batches(id, product_id, qty, expiry_date, received_date)
sales(id, product_id, qty, price, sold_at, source)   -- source: manual | voice
events(id, name, start_date, end_date, category, multiplier)
actions(id, type, product_id, detail, status, created_at)
```
`aliases` powers voice matching, for example `["doodh","milk","amul milk"]`.

## 6. Feature Design

### 6.1 Voice-based sales logging
**Flow:** tap mic -> speak "sold 2 milk and 1 bread" -> transcript shown -> parsed items listed for review -> confirm -> sales saved and batch stock reduced (FEFO).

**Implementation steps**
1. `VoiceButton` uses `window.SpeechRecognition || window.webkitSpeechRecognition`, with `lang = 'en-IN'`.
2. Normalise the transcript: lowercase, strip filler words ("sold", "and", "of"), and convert number words ("one", "two") to digits.
3. Split on "and" or commas into chunks and extract the quantity (default 1).
4. Match the remaining text to a product by exact alias, then by fuzzy match (Levenshtein distance 2 or less, or the `fuse.js` library).
5. Show a confirmation table. The user can edit it before saving. Unmatched items are flagged in red.
6. Deduct stock from the batch with the **earliest expiry first (FEFO)**.

**Edge cases:** unsupported browser (hide the mic and show the manual form), mic permission denied, noisy transcript (the confirmation step catches it), and stock lower than the quantity sold (warn the user).

**Acceptance test:** "sold two milk one bread" produces 2 sales entries with the right quantities and reduces the earliest-expiry batch.

### 6.2 Festival and weather demand boost
**Idea:** adjust the forecast daily rate with an event multiplier and a weather multiplier.

```
adjusted_rate = base_rate * event_multiplier * weather_multiplier
reorder_qty   = adjusted_rate * (lead_time + safety_days) - current_stock
```

**Festival and events**
- `events` table seeded with the main upcoming festivals and seasons (for example Diwali, Eid, Christmas, exam season, monsoon).
- Each row carries a category and a multiplier (for example sweets x2.0, dry fruits x1.6).
- The multiplier applies if the forecast window overlaps the event dates. If several events overlap, take the largest and cap the total at x3.
- An Events page lets the owner add or edit events.

**Weather**
1. Fetch the 3-day forecast from Open-Meteo using the shop's latitude and longitude (set in settings).
2. Rules in `weather.js` (config-driven):
   - Temperature above 35C: cold drinks, ice cream, water x1.4.
   - Rain probability above 60%: tea, snacks, umbrellas x1.3.
   - Temperature below 15C: hot beverages, soups x1.3.
3. Cache the response for 3 hours in localStorage. If the call fails, fall back to a multiplier of 1.0.

**UI:** On the Reorders page, each row shows a badge such as "Diwali x2.0" or "Hot weather x1.4" and a "why" tooltip explaining the final number.

**Acceptance test:** adding a Diwali event with sweets x2 doubles the suggested sweets order, and the reasoning tooltip shows it.

### 6.3 Core engine (shared)
```
daily_rate      = weekday-weighted average units/day (last 14 days)
projected_sales = daily_rate * days_to_expiry
at_risk_qty     = max(0, batch_qty - projected_sales)
discount_pct    = min(40, at_risk_qty / batch_qty * 50)
risk level      = red > 50% | amber 20-50% | green < 20% of the batch at risk
break_even_disc = (price - cost) / price
```

## 7. Build Schedule

Today is Tuesday 8 Dec and the submission window is short, so work in timed blocks. Adjust to your deadline.

| Block | Time | Tasks | Done when |
|---|---|---|---|
| 0 | 20 min | GitHub repo, Vite app, `.gitignore`, Supabase project, Vercel link | Hello page live on Vercel |
| 1 | 45 min | Schema, auth, product and batch CRUD | Can add and list batches |
| 2 | 40 min | Manual sales form, FEFO stock deduction | Sale reduces stock |
| 3 | 50 min | `risk.js`, `forecast.js`, risk badges, action card | At-risk batches show with discounts |
| 4 | 60 min | **Voice logging** (button, parser, confirmation, save) | Acceptance test passes |
| 5 | 50 min | **Events and weather boost**, reorder page with tooltips | Diwali test passes |
| 6 | 30 min | Dashboard charts, health score, simulator (if time) | Charts render from seed data |
| 7 | 30 min | Seed script (30 days sales, near-expiry batches, events) | Demo looks realistic |
| 8 | 30 min | Deploy, test on phone, incognito check | Live link works for a fresh user |
| 9 | 20 min | README, screenshots, final push | Repo matches checklist |

**Cut order if short on time:** simulator -> health score -> barcode -> weather API (keep the events part).

## 8. Seed Data
- 15 to 20 products across dairy, bakery, snacks, sweets, beverages, each with aliases.
- 30 days of sales with weekend peaks.
- 6 to 8 batches, 3 of them near expiry to trigger the red state.
- Events: one upcoming festival plus a monsoon or summer season.
- The browser demo uses sample data without an account. Optional Supabase demo accounts get their credentials from the local environment.

## 9. Testing Checklist
- [ ] Voice works in Chrome on Android and desktop. The fallback form appears elsewhere.
- [ ] The parser handles: "sold 2 milk", "3 bread and 1 butter", "one curd".
- [ ] FEFO reduces the earliest batch first, and overselling shows a warning.
- [ ] Event multiplier is applied and capped at x3.
- [ ] Weather failure does not break the reorder page.
- [ ] No API keys committed (`.env` ignored; only `.env.example` in the repo).
- [ ] Repo size is under 10 MB, with one branch only.
- [ ] Live link opens without a local setup.
- [ ] Mobile layout is responsive.

## 10. Submission Checklist (rules)
- [ ] Maximum 2 submission attempts, so test everything before the first.
- [ ] Public GitHub repo, **one branch only**.
- [ ] Live deployed link.
- [ ] Complete source code.
- [ ] README with problem statement, vertical, approach, tech stack, screenshots, assumptions.
- [ ] No plagiarised code (everything original or properly credited).

## 11. Demo Script (about 2 minutes)
1. Open the dashboard: "4 batches at risk, health score 72."
2. Tap the mic and say "sold two milk and one bread". Confirm it, and the stock drops.
3. Open the daily action card and apply a suggested discount on near-expiry curd.
4. Open Reorders: sweets are boosted by "Diwali x2.0" and cold drinks by "Hot weather x1.4", each with its reason.
5. Close with the impact: waste avoided (Rs) and stockouts prevented.

## 12. Risks and Mitigations
| Risk | Mitigation |
|---|---|
| Speech API unsupported or inaccurate | Confirmation step plus manual fallback form |
| Weather API down | Default multiplier 1.0 and cached data |
| Time overrun | Follow the cut order in section 7 |
| Demo looks empty | Seed script with realistic data |
| Secrets leaked | `.env` in `.gitignore`, use Vercel env vars |

## 13. Assumptions
- Sales history and events are seeded sample data.
- Forecasting is a weighted moving average with rule-based multipliers.
- Single store, with lat/long set manually.
- Voice supports English (en-IN) item names and aliases.
