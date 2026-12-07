# EduRoute

Global university and scholarship intelligence for international students. A Rudra Labs project.

EduRoute lets a student explore universities, find scholarships, compare up to four institutions, check a profile against **published** requirements, plan applications and ask an AI counselor. It has no login. Planner data stays in the browser.

## The rule that shapes everything

Every fact shown comes from a recorded source with a URL and a verification date. Where EduRoute has no record it says **Information unavailable**. It never estimates, ranks, or predicts admission chances. Read [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md) before relying on any figure: coverage is real but uneven.

## Features

| Section | What it does |
|---|---|
| Universities | Search, filter (country, public/private, level, subject, tuition, scholarship), sort, detail pages with sourced tuition, requirements, deadlines, programmes |
| Scholarships | Filter by level, country, university, subject, funding type, need, merit, nationality and open deadlines. Each record lists coverage, eligibility, documents, deadline, official link and verification date, plus a profile-aware “why this matches” section and a list of requirements that could not be verified |
| Opportunity Match | Enter your profile; get university matches, scholarship opportunities and missing requirements, each with what is met, not met or unknown. No admission probabilities and no safety/reach labels |
| Compare | Up to four universities side by side. Tuition in different currencies is charted separately and never converted. CSV and print export |
| Profile analyzer | Checks English-test and SAT/ACT minimums that are on record. Verdicts: meets published, does not meet, insufficient information. No probabilities |
| Application planner | Applications, statuses, checklist, tests, recommenders, fees, timeline, calendar, in-app reminders, progress summary, scholarship deadline tracking, CSV / calendar (.ics) / print exports. Saved in the browser, no account |
| AI counselor | Google Gemini answers from retrieved records only, with citations and a “what this answer rests on” breakdown. Falls back to a records-only answer |
| Tools | World map with filters, itemised cost planner (multi-currency, scenarios, sources), eligibility checker, document checklist, country guides |
| Data quality | Read-only report of totals, verification, gaps, expired deadlines, link status and freshness |
| Privacy | What is stored locally, what is sent to AI services, and “Delete all local data” |

## Quick start

```bash
npm install
npm run build                 # builds public/data/dataset.json + db/seed.sql, then the app
npx wrangler d1 create eduroute   # once; copy the id into wrangler.toml
npm run db:migrate:local && npm run db:seed:local
npm run pages:dev             # http://localhost:8788 (app + Pages Functions + local D1)
```

For front-end only work use `npm run dev` (Vite on :5173, proxies `/api` to :8788).

Optional AI: create `.dev.vars` with `GEMINI_API_KEY=...` (see `.env.example`). Without it the counselor answers from records.

## Scripts

`data` rebuild dataset and seed · `node scripts/check-urls.mjs --live --out data/url-report.json` link check · `build` · `typecheck` · `test` (unit, API, UI) · `test:e2e` (browser, needs `pages:dev` running; set `E2E_CHANNEL=chrome` to use installed Chrome) · `db:*` migrations and seed · `deploy`.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) design, data flow, security
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) Cloudflare Pages + D1 + Gemini steps
- [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) provenance model and coverage
- [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md)
- [`docs/TEST_RESULTS.md`](docs/TEST_RESULTS.md)
- [`docs/SECURITY.md`](docs/SECURITY.md) security and privacy audit
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) what changed in 1.1, and the data targets that were not met

## Status
Version 1.1.0. **Not deployed by the build that produced this archive.** Deployment steps are in `docs/DEPLOYMENT.md`; run them and check `/api/health` before calling it live.
