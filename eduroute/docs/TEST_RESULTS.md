# Test results (1.5.0, run 2026-12-01)

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc -b` | No errors |
| Unit, API, D1 parity, data integrity (17 files) | `npx vitest run` | 223 passed of 223 |
| Browser and accessibility (axe), desktop and mobile | `npx playwright test` against a local `pages:dev` with freshly migrated and seeded D1 | 86 passed of 86 |
| Build | `npm run build` | Built |
| Local D1 migrations | `npm run db:migrate:local` (0001 to 0005) and `db:seed:local` | Applied |
| Health | `/api/health` locally | ok, 208 universities, AI not configured (no key set) |

New routes and pages covered on desktop and mobile with axe: /featured, /shortlist, /ntu, /ntu/programmes/pg-ntu-dsai, and the profile pages for Toronto, UCL, Delft and Cambridge.

Two axe failures on `/about` (link-in-text-block on the official source list) and one unit test (KAIST no longer has zero data) were found by these runs and fixed before this result. The D1 parity test first failed on a missing `note` key in new sources and was fixed in the seed data.

## Not run
- Remote D1 migration and a deployed site. Nothing was deployed.
- A live Gemini answer. No key was set, so only the unconfigured path and the guard logic were tested.
- A link check of every source URL. Link status is recorded as unchecked unless stated.
- Manual checking of source statements. New sources are Partially verified.
