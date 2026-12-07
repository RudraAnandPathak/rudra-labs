# Server API (Cloudflare Pages Functions)

All responses are JSON with `cache-control: no-store`. Errors are `{ "error": "message" }`.

| Method | Path | Purpose | Notes |
|---|---|---|---|
| GET | `/api/health` | `{ ok, db, ai, model }` | `db` is true only if the `projects` table answers; `ai` if `GEMINI_API_KEY` is set |
| GET | `/api/projects` | `{ projects: Project[] }` | 200 most recent |
| GET | `/api/projects/:id` | `{ project }` | 404 if missing |
| PUT | `/api/projects/:id` | Upsert, keeps the newer `updatedAt` | JSON only, ≤ 2 MB, id `[A-Za-z0-9_-]{4,64}`, shape-checked; 415/413/422 on bad input |
| DELETE | `/api/projects/:id` | Remove | |
| POST | `/api/ai` | `{ question, task, context, history[] }` → `{ text, model }` | question ≤ 4 000 chars, context ≤ 20 000, history ≤ 8 turns; 503 when the key is missing, 429 passed through as a friendly message |

Environment: `DB` (D1 binding), `GEMINI_API_KEY` (secret), `GEMINI_MODEL` (optional, default `gemini-3.6-flash`).

Gemini call: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with header `x-goog-api-key`, `systemInstruction`, `contents`, `generationConfig { temperature: 0.3, maxOutputTokens: 2048 }`.

Single-workspace: there is no authentication yet, so anyone who can reach a deployed instance can read and write its projects. Add Cloudflare Access (or user auth) before sharing a deployment publicly.
