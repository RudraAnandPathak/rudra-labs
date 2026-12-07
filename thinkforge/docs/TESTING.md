# Testing

There are three layers: unit tests for the pure logic, an end-to-end API suite that runs against a real Worker with D1 and R2, and manual or browser checks of the UI.

## 1. Unit tests (Vitest)

```bash
npm test          # = npm --prefix api test
```

46 tests cover:

- **Numeric parsing**: integers, decimals, negatives, `e` notation, `×10^n`, digit grouping. Rejection of fractions, expressions, NaN and Infinity. Arbitrary-precision integers.
- **Answer verification**: exact (BigInt for integers), absolute and relative tolerance including boundaries, negative values, MCQ keys and invalid options.
- **Crypto**: PBKDF2 hash round-trip. Session token signing, tampering, wrong secret, and revocation by epoch.
- **Daily challenge**: local dates with UTC offsets, day windows, month rollover, deterministic selection.
- **Image validation**: magic-byte sniffing for each format, and rejection of unsafe SVG (scripts, event handlers, external references).
- **Excerpts**: inline maths is never left unbalanced.

## 2. End-to-end API tests

`scripts/e2e-api.mjs` drives a running Worker over HTTP. It creates problems titled `[e2e] …` and deletes them at the end. Run it against a local or staging database, never production.

```bash
# terminal 1
npm run dev:api

# terminal 2
ADMIN_PASSWORD='your local password' npm run test:e2e
# against another deployment:
API_URL=https://staging-api.example.com ADMIN_PASSWORD='…' npm run test:e2e
```

Rate limits are real during the run (for example, 30 new identities per IP per hour). If you run the suite many times in an hour, clear the local counters first:

```bash
cd api && npx wrangler d1 execute thinkforge --local --command "DELETE FROM rate_limits"
```

**108 checks**, grouped as follows:

| Requirement | Checks |
|---|---|
| Administrative protection | Every admin route returns 401 without a token. Forged tokens and wrong passwords are rejected. "Sign out everywhere" revokes existing tokens. |
| Problem creation | MCQ and numerical problems. Validation for options, correct option and numeric answer. Category checks. |
| Problem editing | Title edit. Changing the answer key **regrades** earlier submissions and recomputes counters. Question type is locked once answered. |
| Publication | Drafts are hidden. Publishing assigns sequential numbers. Scheduled problems stay hidden until their time. Create-and-publish in one request. |
| MCQ submissions | Correct, incorrect and invalid options. The answer locks (409 on a second attempt, returning the stored result). |
| Numerical submissions | Within and outside tolerance, scientific notation, negative values, non-numeric input rejected. |
| Correct/incorrect verification and answer revelation | Correct answer, tolerance text and explanation are revealed only after submission. Public problem and list payloads contain no answer keys. |
| Statistics updates | Attempts and correct counters, answer distribution, platform totals, 30-day activity, most attempted list. |
| Daily challenge selection | Automatic selection, stable within a day, publisher override, rejection of past dates and of problems scheduled after the day, reset to automatic, archive. |
| Image uploads | PNG upload served from R2 with the right type, immutable caching and `nosniff`. Disguised non-images rejected. Unsafe SVG rejected. Clean SVG served with a sandbox CSP. Path traversal rejected. Deletion. |
| Identities and leaderboard | Creation, tampered tokens, rename with uniqueness and validation, hiding from the board, standings and points, deletion with counter recomputation. |
| Archive | Text search, `#number` search, long queries, filters by category, type, difficulty and progress (solved, missed, unattempted). |
| Deletion | Deleted numbers are never reused. Leaderboard points follow the deletion. |
| Settings | Closing submissions refuses answers (403). |
| CORS | Unknown origins receive no `Access-Control-Allow-Origin`. |

**Database persistence** was checked by recording totals, restarting `wrangler dev`, and comparing (identical). The cron handler was triggered with `curl "http://localhost:8787/cdn-cgi/local/scheduled"`.

## 3. Frontend checks

```bash
npm run typecheck     # API + web + Pages Functions
npm run build         # production bundle + dist/_headers
cd web && npm run pages:dev   # serves dist with Pages Functions on :8788 (needs the API on :8787)
```

These were verified in headless Chrome against the production build, served by `wrangler pages dev` with the CSP enforced:

- No console errors or CSP violations on Home, Archive, Problem, Daily, Leaderboard, Statistics or the dashboard.
- Full MCQ flow: choose, submit, confirm, reveal, then the solution, answer distribution and related problems.
- Numerical flow including client-side validation of non-numeric input.
- Keyboard-only answering: arrow keys between options, Enter to submit, focus moves to Confirm, Enter again.
- Publisher flow: wrong password, sign-in, validation errors, filling a new MCQ, the answer tester, preview tab, publish (number assigned), daily schedule, images, problems list, settings, fields.
- Responsive layouts at 390 px and 1280–1440 px, in dark and light themes.
- Empty states on a fresh database (home, archive, leaderboard, statistics).
- Pages Functions: per-problem `<title>`, description and canonical link; `sitemap.xml` listing published problems; `robots.txt`; SPA fallback for unknown routes; security headers from `_headers`.

### Manual checklist before a release

1. Sign in at `/admin` and create an MCQ problem with an inline image (toolbar, Image) and a numerical problem with a relative tolerance. Use "Try an answer" on both.
2. Preview, then publish one and schedule the other five minutes ahead. Confirm the scheduled one appears in the archive only after that time.
3. In a private window, answer both problems (one correctly, one not). Check the reveal, the statistics and the leaderboard.
4. On the Daily challenge page in the dashboard, choose a problem for tomorrow, then reset it to automatic.
5. Toggle the theme, resize to phone width, and tab through a problem page with the keyboard.
