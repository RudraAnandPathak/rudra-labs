# Architecture

## Stack
Cloudflare Pages (static React app) + Pages Functions (`functions/api`) + D1 (SQLite). React 18, Vite, Tailwind 4, react-router 6, recharts, d3-geo for the map (no tile service), zod for validation. Tests: Vitest, Testing Library, better-sqlite3 as a D1 stand-in, Playwright.

## Data flow
```
data/seed/*.json ──► scripts/build-data.mjs ──┬─► public/data/dataset.json   (browser)
 (authored, sourced)   validates every source  └─► db/seed.sql                (D1)
```
The build fails on a missing source reference, a non-https URL, or a duplicate id. The browser loads the static dataset, so browsing works offline from the API. Functions rebuild the same shape from D1; a parity test (`tests/server/d1.test.ts`) proves both views are identical.

## Database
`migrations/0001_schema.sql`: sources, universities, programs, tuition_information, admission_requirements, application_deadlines, scholarships (+ categories, levels, eligibility, excluded nationalities), rate_limits. Foreign keys and CHECK constraints are enforced. `0002_reserved_user_tables.sql` holds `user_profiles`, `saved_universities`, `applications` for a future account system; **v1 does not use them**.

## API
| Endpoint | Purpose |
|---|---|
| `GET /api/health` | database state; whether AI is configured (never the key) |
| `GET /api/search`, `/api/universities`, `/api/universities/:id`, `/api/scholarships` | read-only data |
| `POST /api/counselor` | Gemini counselor |

All responses are `no-store` + `nosniff`. Errors use `{ error: { code, message } }`.

## Counselor pipeline
1. Rate limit: 12 requests per 60 s per hashed client key, stored in D1 (in-memory fallback if D1 fails).
2. Validate body (zod): question 2-800 chars, at most 8 history turns, JSON only, 16 kB cap.
3. Deterministic retrieval picks matching records and tags sources `[S1]`...
4. Gemini (`generateContent`, key in the `x-goog-api-key` header only) is told to answer from those records only.
5. `validateAnswer` rejects answers that cite unknown or no sources, or contain figures not in the records or the question.
6. Any failure (no key, quota, auth, timeout, validation) returns a **records-only answer** with a plain notice. If the API is unreachable, the browser answers from its loaded dataset, labelled as offline.

## Provenance in the UI
Solid dot = official source, ring = reference source (Wikidata, base facts only), dash = unavailable. Every sourced value links to its page and shows the verification date.

## Security summary
Secrets only in Cloudflare secrets/`.dev.vars` (git-ignored). Bound SQL parameters everywhere. Markdown rendered without raw HTML. Client keys hashed for rate limiting. No cookies, no accounts, no analytics. Checked by tests: the key never appears in any response, URL or request body.


## 1.1 additions
- `src/lib/tuition.ts` currency-aware tuition selection; `src/lib/costs.ts` cost plan (`planCosts`, scenarios, CSV); `src/lib/match.ts` Opportunity Match; `src/lib/quality.ts` data-quality report; `src/lib/planExport.ts`, `ics.ts`, `csv.ts` exports; `src/lib/planner.ts` reminders and summary.
- `scope: "open"` uses `OPEN_SYSTEM_PROMPT`, `buildOpenPrompt` and `validateOpenAnswer` (functions/api/_lib/counselor.ts). Record facts are tagged and checked as in records scope; Gemini's own knowledge must sit under the fixed heading and is shown as tier `ai_general`.
- Counselor responses include `grounding` (server-computed tiers: verified record, reference record, official page to check, general guidance, cannot verify). The model is also told to separate general guidance from record-backed facts, and answers with promise wording or figures in guidance are rejected.
- Sources carry `verificationStatus`, `academicYear` and `linkStatus` (migration 0003).
- Routes added: `/match`, `/data-quality`, `/privacy`. `public/_headers` sets CSP.
