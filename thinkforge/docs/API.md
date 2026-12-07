# HTTP API reference

Base URL: your Worker (for example `https://thinkforge-api.<subdomain>.workers.dev`). All bodies are JSON unless noted.

Errors always have the shape `{ "error": { "code": "…", "message": "…", "details"?: … } }`.

**Headers**

- `X-Participant-Token: <uuid>.<secret>`: optional on public endpoints, and adds the visitor's own progress. Required for submitting and for `/api/participants/me`.
- `Authorization: Bearer <token>`: required for everything under `/api/admin` except `/login`.

## Public

| Method & path | Description |
|---|---|
| `GET /api/health` | Liveness and database check. |
| `GET /api/meta` | Categories with counts, difficulty levels and points, public settings. |
| `GET /api/home` | Totals, today's challenge, recent and featured problems, categories, 30-day activity. |
| `GET /api/problems` | Archive. Query: `q`, `category` (slug), `difficulty` (e.g. `3,4`), `type` (`mcq`/`numerical`), `from`/`to` (`YYYY-MM-DD`), `progress` (`solved`/`incorrect`/`unattempted`), `featured=1`, `sort` (`newest`, `oldest`, `number`, `difficulty`, `least_solved`, `most_solved`, `most_attempted`), `page`, `page_size` (≤100). |
| `GET /api/problems/:number` | Problem detail (no answer), assets and stats. `reveal` is included only if this identity has already submitted. Archived problems return `archived: true`. |
| `GET /api/problems/:number/stats` | Attempts, correct, incorrect, success rate, 30-day timeline. |
| `POST /api/problems/:number/submit` | Body `{ "answer": "B" }` or `{ "answer": "6.02e23" }`. Returns `201 { reveal }`, or `409 already_submitted` with the stored `reveal` in `details`. Other errors: `400 invalid_answer`, `403 submissions_closed`, `410 archived`, `429 rate_limited`. |
| `GET /api/daily` | Today's challenge, participation and reset time. |
| `GET /api/daily/archive` | Previous daily challenges (`page`, `page_size`). |
| `GET /api/leaderboard` | Top participants (`limit` ≤200), scoring table, and `me` when an identity is sent. |
| `GET /api/stats` | Platform statistics. |
| `GET /api/sitemap` | Numbers and update dates of all visible problems. |
| `GET /api/assets/uploads/…` | Image bytes from R2. |

`reveal` = `{ result: { is_correct, submitted_answer, submitted_at, points }, correct_answer, explanation, stats, answer_distribution, related }`.

## Anonymous identities

| Method & path | Description |
|---|---|
| `POST /api/participants` | Creates an identity. Returns `{ token, profile }`; the token is shown only once. |
| `GET /api/participants/me` | Profile, standing (points, solved, accuracy, rank) and recent answers. |
| `PATCH /api/participants/me` | `{ handle?, show_on_leaderboard? }`. |
| `DELETE /api/participants/me` | Deletes the identity and its answers; problem counters are recomputed. |

## Publisher (admin)

| Method & path | Description |
|---|---|
| `POST /api/admin/login` | `{ password }` → `{ token, expires_at }`. |
| `GET /api/admin/session` | Token check. |
| `POST /api/admin/logout-all` | Revokes all sessions. |
| `GET /api/admin/overview` | Counts by state, submissions, upcoming, drafts, today's daily challenge. |
| `GET /api/admin/problems` | `q`, `state` (`all`/`draft`/`scheduled`/`published`/`archived`), `category_id`, `page`, `page_size`. |
| `GET /api/admin/problems/:id` | Full problem including the answer key. |
| `POST /api/admin/problems` | Create (see body below). |
| `PUT /api/admin/problems/:id` | Update. Returns `{ problem, regraded }`. |
| `POST /api/admin/problems/:id/publish` | `{ at?: ISO datetime }`. Omit `at` to publish now; a future `at` schedules. |
| `POST /api/admin/problems/:id/unpublish` · `/archive` · `/restore` | State changes. |
| `DELETE /api/admin/problems/:id` | Permanent delete. The number is retired. |
| `POST /api/admin/verify-test` | Check an answer against an unsaved key; nothing is recorded. |
| `GET/POST /api/admin/categories`, `PUT/DELETE /api/admin/categories/:id` | Manage fields (delete only when empty). |
| `GET /api/admin/assets`, `POST /api/admin/assets` (multipart: `file`, `alt`, `problem_id`), `PATCH/DELETE /api/admin/assets/:id` | Image library. Delete returns `409 asset_in_use` unless `?force=1`. |
| `GET /api/admin/daily` | Schedule from 14 days back to 14 days ahead (`from`, `to` optional). |
| `PUT /api/admin/daily/:date` | `{ problem_id }`. Override today or a future date. |
| `DELETE /api/admin/daily/:date` | Revert to automatic selection. |
| `GET/PUT /api/admin/settings` | Publisher settings. |

### Problem body

```json
{
  "title": "Three final digits",
  "statement": "Find the last three digits of $3^{2026}$.",
  "category_id": 2,
  "difficulty": 4,
  "question_type": "numerical",
  "numeric_answer": "329",
  "tolerance_mode": "exact",
  "tolerance": 0,
  "explanation": "…",
  "featured": true,
  "publish": { "mode": "schedule", "at": "2026-12-01T09:00:00Z" }
}
```

For MCQ, send `"options": ["…", "…"]` (2–5) and `"correct_option": "A"`…`"E"` instead of the numeric fields. `tolerance` is an absolute amount for `absolute` mode and a fraction (0.01 = 1%) for `relative` mode. `publish.mode` is `draft`, `now` or `schedule`.
