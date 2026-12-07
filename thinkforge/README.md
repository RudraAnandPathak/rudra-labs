# THINKFORGE

**Think. Solve. Discover.**

THINKFORGE is an open intellectual challenge platform: a permanently numbered archive of problems in mathematics, science and computation, in the spirit of Project Euler. Each problem takes either a multiple-choice or a numerical answer. A publisher writes and schedules problems in a protected dashboard. Visitors answer without creating an account; the server checks each answer and then shows the full solution.

It runs entirely on Cloudflare's free tier: **Pages** for the frontend, a **Worker** for the API, **D1** for data and **R2** for images. No third-party services are used.

## Features

| Area | What's included |
|---|---|
| Archive | Permanent numbers (`/problem/0001`) that are never reused. Search by text or `#number`. Filters for field, difficulty, type, publication date range and personal progress. Seven sort orders and pagination. |
| Questions | **Multiple choice** with 2–5 options. **Numerical** answers: integers (arbitrary precision), decimals, negatives and scientific notation (`6.02e23`, `6.02×10^23`), with exact, absolute or relative tolerance. |
| Answering | One locked attempt per browser identity, with an explicit confirm step. Verified on the server. After submitting, the visitor sees the result, the correct answer, the solution, how others answered and related problems. |
| Answer secrecy | Answer keys live in their own table and never appear in a public response until that visitor has submitted. |
| Publisher | Password-protected dashboard: Markdown + KaTeX editor with toolbar, live preview, drafts, publish now, schedule (or backdate), unpublish, archive, restore, delete. Also: image upload to R2, diagram attachments, an answer tester, automatic regrading when an answer key changes, field (category) management and site settings. |
| Daily challenge | Rotates automatically by date and avoids repeats within a configurable window. The publisher can override any day from today onwards. Includes an archive of past challenges, per-day participation and a configurable reset time zone. |
| Leaderboard | Anonymous browser identities with generated names. Ranked by difficulty-weighted points, then solved count, accuracy and participation. Participants can rename themselves, hide from the board, or delete their identity. |
| Statistics | Totals, 30-day activity, popular fields, difficulty distribution, per-type success, most attempted, most difficult and recent activity. Each problem also gets an outcome bar, a timeline and (after answering) an answer distribution. |
| Experience | Dark and light themes, responsive down to 360 px, keyboard accessible, reduced-motion aware. Loading, empty and error states, toasts. SEO metadata per problem (Pages Functions), sitemap and robots.txt. |
| Security | PBKDF2 password hash and HMAC-signed sessions with "sign out everywhere". Rate limiting on every write, Zod validation, parameterised SQL only, no raw HTML in Markdown, strict CSP, CORS allow-list. Image checks by magic bytes, a sanitiser and sandbox CSP for SVG, and no hardcoded secrets. |

## Repository layout

```
thinkforge/
├── api/                    Cloudflare Worker (Hono + Zod), D1 + R2
│   ├── migrations/         D1 schema and seed categories/settings
│   ├── src/
│   │   ├── index.ts        app wiring, CORS, headers, limits, cron
│   │   ├── lib/            answers, auth, crypto, daily, images, problems, ratelimit, settings
│   │   └── routes/         problems, participants, daily, insights, assets, admin
│   ├── test/               unit tests (Vitest)
│   └── wrangler.toml
├── web/                    React 19 + TypeScript + Tailwind 4 (Vite), Cloudflare Pages
│   ├── src/
│   │   ├── pages/          Home, Archive, ProblemPage, DailyPage, Leaderboard, Stats
│   │   ├── admin/          publisher dashboard (code-split)
│   │   ├── components/     Markdown/KaTeX, charts, answer panel, layout, UI
│   │   └── lib/            API client, identity, hooks, theme, types
│   ├── functions/          Pages Functions: problem metadata, sitemap, robots
│   └── wrangler.toml
├── scripts/                hash-password, e2e-api test, optional sample seed
└── docs/                   DEPLOYMENT, ENVIRONMENT, TESTING, ARCHITECTURE, API
```

## Quick start (local)

Requires Node 20 or newer.

```bash
npm run install:all

# 1. Publisher credentials for local development
node scripts/hash-password.mjs                 # prompts for a password and prints a hash
cp api/.dev.vars.example api/.dev.vars         # paste the hash and a random SESSION_SECRET (keep the single quotes)

# 2. API on http://localhost:8787 (applies migrations to the local D1 first)
npm run dev:api

# 3. Frontend on http://localhost:5173 (in a second terminal)
cp web/.env.example web/.env.local
npm run dev:web
```

Open http://localhost:5173 for the site and http://localhost:5173/admin for the publisher dashboard. To load twelve sample problems through the real API (optional; they can be edited or deleted afterwards):

```bash
ADMIN_PASSWORD='your password' npm run seed:sample
```

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): deploying to Cloudflare step by step
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md): every variable, secret and binding
- [docs/TESTING.md](docs/TESTING.md): how to run the tests, and what was verified
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): design decisions, database schema, security model
- [docs/API.md](docs/API.md): HTTP API reference
