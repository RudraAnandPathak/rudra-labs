# Changelog

## 1.2.0 – 4 Dec 2026: "Ask TerraPulse" general assistant

**Added**
- A floating **Ask TerraPulse** chat panel on every page. It answers general questions (any topic) with Google Gemini, using the same `GEMINI_API_KEY` secret and `GEMINI_MODEL` variable as the Research Assistant.
- When a question is about the environment or TerraPulse itself, the panel attaches matching TerraPulse evidence and shows "TerraPulse data used: …". Other answers are general and not TerraPulse data; the panel says so. For fully cited climate answers, the Research Assistant page is unchanged.
- `POST /api/chat`: same-origin check, JSON only, body ≤ 30 KB, at most 12 messages of 2000 characters, per-visitor rate limit (burst 12, 4 per minute, in-memory per instance, best effort), 25 s timeout, `maxOutputTokens` 1500. Google's error text and the key are never returned. No Google Search grounding (paid-only), so the chat has no live web access.
- No database, no new binding, no new dependency.

**Files:** `server/chat.ts`, `functions/api/chat.ts`, `src/components/ChatWidget.tsx`, `src/components/Layout.tsx`, `tests/server/chat.test.ts`, `package.json`, `README.md`, `docs/*`.

## 1.1.0 – 28 Nov 2026: Gemini research assistant

**Why:** on the live site the Workers AI binding was configured, but every question fell back to "AI unavailable".

**Changed**
- The assistant now tries **Google Gemini** first (`GEMINI_API_KEY` secret, `GEMINI_MODEL` default `gemini-3.5-flash-lite`), then **Cloudflare Workers AI** (existing `AI` binding), then retrieved evidence without AI.
- Fallback notices name each failed provider and the reason (for example HTTP 429 quota, HTTP 404 model not found, an invented citation). Google's raw error text and the key are never shown.
- The citation check also accepts `[1, 2]` and `[1-3]`. Any number outside the retrieved evidence still rejects the answer. The answer view links these citation groups.
- `/api/status` (`live_ai`) reports which providers are configured, using a configuration check only.
- The Data Observatory live-service entry, Assistant page, Methodology page, `wrangler.toml`, `.env.example` and docs are updated. The Assistant and Methodology pages say what is sent to Google.

**Files:** `server/gemini.ts` (new), `server/assistant.ts`, `server/status.ts`, `server/http.ts`, `functions/api/assistant.ts`, `src/pages/Assistant.tsx`, `src/pages/Methodology.tsx`, `src/lib/assistantClient.ts`, `pipeline/terrapulse_pipeline/registry.py`, `public/data/catalog.json` (live_ai entry only), `scripts/gen_data_report.py`, `tests/server/assistant.test.ts`, `wrangler.toml`, `.env.example`, `package.json`, `README.md`, `docs/*`.

## 1.0.1 – 26 Nov 2026
- Replaced the retired Workers AI model `@cf/meta/llama-3.1-8b-instruct` with `@cf/google/gemma-4-26b-a4b-it`, and made the response parser accept every current Workers AI format.

## 1.0.0 – 26 Nov 2026
- First release.
