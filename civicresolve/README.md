# CivicResolve (Rudra Labs)

**Government Services, Made Simpler.** An informational platform that helps people in India find government services, understand what the official pages say about eligibility, documents and steps, and write a clear grievance. Initial region: **Uttar Pradesh**. Hindi and English. No account needed.

CivicResolve does **not** submit applications or complaints, does **not** show live application status, and does **not** guess. Every fact in the dataset carries the official page it was read from and the date it was read. Anything an official page does not state is shown as **"Not verified"**.

## What is in the box

| Module | Where | Notes |
|---|---|---|
| A. Service finder | `/app/services/` | Natural language, Hindi/Hinglish, misspellings, category and state filters, honest "no match" |
| B. Eligibility checker | `/app/eligibility/` | Rule-based on stated criteria. Four outcomes: potentially eligible, does not meet a stated criterion, more information needed, needs official verification |
| C. Document checklist | `/app/checklist/` | Tick-off list, PDF and text export |
| D. Step-by-step guide | `/app/guide/` | Official steps with sources, progress, PDF |
| E. AI assistant | `/app/assistant/` | Retrieval first. Gemini (server-side, opt-in) only writes from retrieved facts; a guard rejects invented phone numbers, long numbers and web addresses |
| F. Scheme discovery | `/app/schemes/` | Central and state schemes with stated benefits and eligibility |
| G. Grievance assistant | `/app/grievance/` | Classify, authority and channels, structured editable complaint, PDF, never auto-submitted |
| H. Form explainer | `/app/forms/` | PDF upload. Handles text PDFs, scanned PDFs, wrong type, corrupt, oversized, encrypted |
| I. Department directory | `/app/departments/` | Verified contacts only, state and district filters |
| J. Application tracker | `/app/tracker/` | User-maintained, stored in the browser. No fake live status |
| K. Service comparison | `/app/compare/` | Up to three services, unknowns shown as "Not verified" |

Landing page: interactive 3D smart-city hero and a 3D service network of the 8 categories (counts come from the dataset), CSS 3D tilt cards, static fallback without WebGL, reduced-motion respected.

## Stack

Next.js 16 (static export) · React 19 · TypeScript · Tailwind v4 · Framer Motion · Lucide · Three.js with React Three Fiber and Drei · Cloudflare Pages + Pages Functions + D1 · Google Gemini (REST, server-side) · pdf-lib (reports, in the browser) · unpdf (PDF text, on the server) · Vitest · Playwright + axe.

## Quick start

```bash
npm install
cp .dev.vars.example .dev.vars          # optional: add GEMINI_API_KEY to enable AI wording
npm run db:migrate:local                # creates the local D1 database (rate limits + reference mirror)
npm run build                           # static export to ./out
npm run pages:dev                       # http://localhost:8789 (pages + /api functions + D1)
```

Checks:

```bash
npm run typecheck && npm run lint && npm test
npm run data:validate                   # dataset integrity gate
CHROME_PATH=/usr/bin/google-chrome npm run test:e2e   # needs the server above running
```

`CHROME_PATH` is only needed if Playwright's own browser download is unavailable; omit it otherwise (`npx playwright install chromium`).

## Deploy (Cloudflare)

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Nothing is deployed by this repository, and no deployment is claimed.

## Documents

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): design decisions, data flow, privacy model
- [docs/API.md](docs/API.md): every endpoint, request/response, errors
- [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md): how data is recorded, what could not be reached, how to add a state
- [docs/QA.md](docs/QA.md): tests actually run, results, known limitations
- [docs/DESIGN.md](docs/DESIGN.md): palette, type, 3D, accessibility

Not a government website. Always confirm on the official portal before you apply.
