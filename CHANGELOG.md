# Changelog

## 8 December 2026

- Added instant signup through a server-only, rate-limited Vercel function, automatic starter shops, sample reset, password recovery, and a first-run checklist.

- Audited the original workspace on desktop and mobile. See [the baseline report](AUDIT.md) for the checks and measurements.
- Added the desktop-first product landing page, FAQ, and footer with direct links to the seeded demo, sign-in, and source repository.
- Moved the workspace to `/app` and preserved existing hash routes and Supabase email callbacks.
- Kept the browser demo separate from signed-in inventory and added landing-page metadata for search and link previews.
