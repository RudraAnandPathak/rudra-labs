# TenderLens

**Understand Every Tender. Pursue Every Opportunity.**
A product of **Rudra Labs**.

TenderLens reads government tender documents (PDF, DOCX, TXT) for Indian businesses and shows what they require, when they close and what could go wrong, with the page number beside every extracted value. It runs entirely on Cloudflare (Pages, Pages Functions, D1, R2) and uses Google Gemini as an optional second reader.

> **Honest status.** Everything in this repository was built and tested with the checks listed in [docs/QA.md](docs/QA.md). Three things were *not* tested and you should know them before you rely on the app:
> 1. **Gemini was never called live.** The AI endpoints were tested against a stand-in HTTP service (`scripts/gemini-stub.mjs`). The request format follows Google's documented REST API, but real model behaviour, quota and the default model name (`gemini-3.8-flash`) must be checked by you at deploy time.
> 2. **Extraction was tuned and tested only on fictional sample tenders** (`fixtures/`). Real tenders vary a lot. Treat results as a first read and check each value against its page reference.
> 3. **It has not been deployed.** Deployment steps are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and were not run against a real Cloudflare account.

## What it does

| Area | What you get |
|---|---|
| Landing | 10 sections, lazy-loaded 3D hero (static fallback on phones, no WebGL and reduced motion), a live "try a sample" that runs the real engine in the browser |
| Dashboard | Real counts only: tenders analysed, documents processed, eligible opportunities, pending compliance items, upcoming deadlines; recent tenders, activity, quick actions, empty states |
| Analyse | Upload PDF/DOCX/TXT (several at once), progress, clear errors, retry. 20 fields, each with source page and section. Missing = "Not specified" |
| Eligibility | Compares your own company profile with extracted clauses: appears satisfied / potentially / not satisfied / needs verification, each with a reason and page. Always labelled indicative, never official; your figures are labelled unverified |
| Bid / no-bid | Rule-based strengths, weaknesses, missing information, risks, next steps. No win probability |
| Checklist | 7 categories built from the tender, tick/add/edit/remove, progress, CSV export, autosave to D1 |
| Compare | 2–4 tenders: difference summary, chart, side-by-side table, CSV |
| Deadlines | Calendar and countdowns from dates the tenders state. Never invents a date |
| Assistant | Ask questions. Gemini answers only from retrieved passages, must cite them, and numbers are checked; otherwise "not in the document". Works without Gemini too (extractive answers) |
| Reports | PDF, DOCX, CSV with TenderLens and Rudra Labs branding, AI executive summary when generated, page references throughout; kept in a history |
| Library | Search, filter, sort, preview, download, delete (to trash, restore, or permanent), reanalyse |
| Settings | Theme, Gemini on/off, company profile, export, delete all, about, privacy, help |

## Quick start (local)

Requirements: Node 20+ (developed and tested on Node 22.23), npm, Google Chrome for browser tests.

```bash
npm install
npm run build                      # copies pdf.js worker + fonts, then static export to ./out
npx wrangler d1 migrations apply tenderlens --local
cp .dev.vars.example .dev.vars     # optional: add GEMINI_API_KEY to enable the AI features
npm run pages:dev                  # http://localhost:8790  (local D1 + R2)
```

Without a Gemini key everything works from the built-in rules; the AI checkbox is simply unavailable.

## Scripts

| Command | Purpose |
|---|---|
| `npm run typecheck` | App and Functions type checks |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (parsing, extraction, decisions, AI guards, reports) |
| `npm run test:api` | API integration tests against a real local Cloudflare runtime |
| `npm run test:e2e` | Playwright (needs `npm run build` first; set `CHROME_PATH=/usr/bin/google-chrome` if Playwright's own browser is not installed) |
| `npm run fixtures` | Regenerates the fictional sample tenders in `fixtures/` |
| `npm run deploy` | `wrangler pages deploy out` (after setup in the deployment guide) |

## Documents

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how it fits together and why
- [docs/API.md](docs/API.md): every endpoint
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Cloudflare setup, secrets, deploy
- [docs/DATA-ACCURACY.md](docs/DATA-ACCURACY.md): how values are extracted and verified, and where they can be wrong
- [docs/QA.md](docs/QA.md): what was tested, how, and the results
- [docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md): limitations and technical debt

## Configuration

See `.env.example` (placeholders only) and `wrangler.toml`.

| Name | Where | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | secret | Server-side only. Never sent to the browser |
| `GEMINI_MODEL` | var | Default `gemini-3.8-flash`. Check Google's model list before deploying; names change |
| `MAX_UPLOAD_BYTES` | var | Default 15 MB, hard cap 25 MB |
| `AI_DAILY_LIMIT` | var | Gemini calls per workspace per day (default 200) |
| `ALLOWED_ORIGINS` | var | Extra browser origins allowed to call the API. Empty means same-origin only |
| `DB` / `BUCKET` | bindings | D1 database `tenderlens`, R2 bucket `tenderlens-files` |

## Project layout

```
app/              Next.js pages (static export): landing, /app/*
components/       UI, evidence drawer, tender tabs, 3D hero
lib/core/         Pure engine shared by browser, Functions and tests (no DOM)
lib/extract/      PDF/DOCX/TXT reading (pdf.js, mammoth)
lib/report/       PDF (pdf-lib), DOCX (docx), CSV builders
lib/client/       Browser-only: API client, pipeline, storage
functions/        Cloudflare Pages Functions (API)
migrations/       D1 schema
fixtures/         Fictional sample tenders (labelled as such)
tests/            lib (unit), functions (API), e2e (Playwright)
```

Built by Rudra Labs. Not affiliated with any government portal. Not legal, financial or procurement advice.
