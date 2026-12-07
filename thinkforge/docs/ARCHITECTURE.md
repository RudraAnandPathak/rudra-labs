# Architecture

```
  Browser ──► Cloudflare Pages (static React app + Pages Functions for SEO)
     │
     └──fetch──► Worker "thinkforge-api" (Hono)
                    ├── D1  (problems, submissions, identities, daily, settings, assets index)
                    ├── R2  (uploaded images, private; served through /api/assets/*)
                    └── Cron (hourly: materialise today's daily challenge, prune rate-limit rows)
```

## Key decisions

| Decision | Why |
|---|---|
| **Separate Worker API + Pages frontend** | Matches the requested stack. The API can be reused by other clients, and the Worker gets cron triggers, which Pages Functions lack. CORS is limited to an explicit allow-list. |
| **Hono + Zod** | Small, well-maintained, Workers-native router; schema validation on every input. |
| **Answer keys in their own table (`answer_keys`)** | No public query can select them by accident. They are read only to verify a submission, to build the reveal for a visitor who has already submitted, and in the dashboard. |
| **Public numbers assigned at first publication** from `problem_number_registry` (AUTOINCREMENT) | Numbers come out contiguous in publication order, like Project Euler. AUTOINCREMENT never reissues a value, and registry rows survive problem deletion, so a number is retired for good. Drafts have no number. |
| **One attempt per identity per problem** | The answer is revealed after submitting, so a second attempt would be meaningless. Enforced by `UNIQUE(problem_id, participant_id)`. The insert and the counter update run in one D1 batch (a single transaction). |
| **Denormalised counters** on `problems` (`attempts`, `correct`) | Lists and statistics stay cheap at thousands of problems. They are recomputed whenever submissions are deleted or regraded. |
| **Leaderboard computed with window functions** over `submissions` | Always consistent with deletions and regrading. Indexed by `(participant_id, is_correct)`. |
| **Scheduling by timestamp, not by job** | A problem is visible when `status = 'published' AND published_at <= now`, so nothing needs to run at publication time. Backdating also works, for importing historical problems. |
| **Daily challenge materialised lazily** (on first request of the day, plus an hourly cron) | The selection is deterministic (FNV-1a of the date over candidates not used within the repeat window). Concurrent first requests converge via `INSERT OR IGNORE` plus a re-read. Publisher overrides are rows with `source = 'override'`. |
| **Search with `instr(lower(...))`** | D1 limits LIKE patterns to 50 bytes, and `instr()` needs no wildcard escaping. For very large archives, an FTS5 virtual table is the next step. |
| **Rate limiting in D1** (fixed window, keys are HMAC'd IPs or identity ids) | Needs no extra product and stores no raw IPs. Applied only to writes, so reads don't spend D1 write quota. |
| **Markdown + KaTeX rendered client-side** with `react-markdown` (no raw HTML) | Safe by construction against stored XSS. Images use an `asset://` scheme that maps to the API origin, so content doesn't depend on deployment URLs. |
| **Charts as small hand-written SVG components** | No chart dependency. They follow the theme, and every chart has hover tooltips, a legend where there are two series, and a screen-reader table. The colour pair (brass / blue) was validated for colour-vision deficiency in both themes. |

## Database schema (D1 / SQLite)

See `api/migrations/0001_initial.sql` for the authoritative DDL.

| Table | Purpose | Notable constraints / indexes |
|---|---|---|
| `categories` | Fields (extensible) | `slug` and `name` unique; problems reference with `ON DELETE RESTRICT` |
| `problems` | Problem content and state | `id` AUTOINCREMENT; `number` unique (nullable until published); `status` ∈ draft/published/archived; difficulty 1–5; type ∈ mcq/numerical; indexes on `(status, published_at)`, `(category_id, status)`, `(difficulty, status)`, `(featured, status)` |
| `problem_number_registry` | Issued public numbers | `number` AUTOINCREMENT, `problem_id` unique, no FK (rows outlive problems) |
| `answer_keys` | Secret answers | PK = `problem_id`, `ON DELETE CASCADE`; MCQ option or numeric value + tolerance mode/amount |
| `anonymous_participants` | Browser identities | random UUID id; `token_hash` = SHA-256 of the browser secret; `handle` unique (case-insensitive) |
| `submissions` | Answers | `UNIQUE(problem_id, participant_id)`; cascades from problems and participants; indexes on participant, `(problem_id, created_at)`, `created_at` |
| `daily_challenges` | One row per date | PK `challenge_date`; `source` ∈ auto/override |
| `publisher_settings` | Key/value settings | |
| `uploaded_assets` | Index of R2 objects | `r2_key` unique; content type allow-list; optional `problem_id` (`ON DELETE SET NULL`) |
| `rate_limits` | Fixed-window counters | pruned by the cron |

Foreign keys are enforced by D1. All timestamps are ISO-8601 UTC strings, which sort correctly as text.

## Security model

- **Publisher authentication**: one password, stored only as a PBKDF2-SHA256 hash (100,000 iterations, the Workers maximum) in a Worker secret. Login is rate-limited (8 per 15 minutes per IP). Sessions are stateless HMAC-signed tokens: a 12-hour expiry, held in `sessionStorage` and sent as a Bearer header (so CSRF does not apply). The token embeds `session_epoch`, which "Sign out everywhere" increments.
- **Visitor identities**: the browser holds `<uuid>.<secret>` and the server stores SHA-256(secret), compared in constant time. No email, IP or user agent is stored.
- **Rate limits**: submissions are limited to 12 per minute per identity and 60 per minute per IP. Identity creation is limited to 30 per hour per IP, renames to 20 per hour, and deletions to 10 per hour per IP.
- **Input validation**: Zod schemas on every body and query, integer path parameters, length limits, a 256 KB JSON body limit and a 5 MB upload limit.
- **SQL injection**: every value is a bound parameter. The only interpolated SQL fragments are built from constants (sort orders, the points CASE, placeholder lists).
- **XSS**: Markdown is rendered without raw HTML and URLs pass through a transform. The Pages CSP is `script-src 'self'`, `object-src 'none'` and `frame-ancestors 'none'`, with `connect-src` and `img-src` limited to the API origin. The API sends `default-src 'none'`.
- **Uploads**: the type is detected from magic bytes, never from the file name or declared type. SVG is accepted only without scripts, handlers, external references or entities, and is served with `Content-Security-Policy: sandbox`. Keys are random UUIDs and the bucket is private.
- **CORS**: an exact-origin allow-list. Other origins get no CORS headers.

## Known limitations and trade-offs

- **Anonymous identities are browser-bound by design.** Someone determined can create a fresh identity to see an answer and then submit it with another identity. Rate limits slow this down but cannot prevent it without accounts. The UI explains this.
- Problem-page metadata comes from Pages Functions; the page content itself is client-rendered.
- The daily-challenge time zone is a single fixed UTC offset (no DST rules).
- Search is substring-based. For tens of thousands of problems, add an FTS5 index (a new migration plus a change to the `contains()` helper).
- Pages preview deployments need their origin added to `ALLOWED_ORIGINS` before they can call the API.
