# Changelog

## 1.3.2 – 2026-12-19
- Satellite map: the three CelesTrak requests now run at the same time with a 6-second limit each, so the page answers in seconds instead of timing out.
- If CelesTrak is slow or blocks Cloudflare, the map uses real orbital elements saved on 19 Dec 2026 and says so under the map. These replies are not cached, so the next visit tries CelesTrak again.

## 1.3.0 – 19 Dec 2026: Student Mode and Space Observatory

**Added: Student Mode** (header switch, remembered in the browser; `?student=1&lang=hi` turns it on from a link)
- Every chart (`SeriesPanel`) gets an **Explained simply** box: *What it shows*, *What it means*, *Think of it like this*, in **English or Hindi**.
- Text comes from Google Gemini via `POST /api/explain` (existing `GEMINI_API_KEY`). The model gets only the chart's own facts. Every number in its answer must match a number in the data, Devanagari digits are rejected, and any failure falls back to an explanation written from the numbers by code. AI answers are cached at the edge per chart, language and data update (7 days), so each costs one Gemini call. Fallbacks are sent with status 203 and not cached.
- **Glossary**: 27 terms with plain definitions in English and Hindi. Dotted words in explanations open a definition on tap.
- **Quiz**: three questions per chart, built by code from the chart's numbers and source (direction of change, latest value, who measured it), so the marked answer always matches the data.
- **Student Hub** page (`/learn`): how Student Mode works, a five-stop learning path, and a searchable glossary.
- Homepage banner pointing to Student Mode and the Space Observatory.

**Added: Space Observatory** (`/space`)
- NASA Astronomy Picture of the Day (new `science.nasa.gov` APOD API, no key), with an AI or fallback simple explanation.
- Asteroid close approaches for the next 7 days (NASA NeoWs; optional `NASA_API_KEY` secret, `DEMO_KEY` otherwise), with a distance scale in lunar distances, a table and a quiz.
- Space weather (NOAA SWPC planetary K index for 7 days, NOAA G-scale forecast).
- Live map of the ISS and 9 Earth-observing satellites (NOAA-20, Suomi NPP, Terra, Aqua, Sentinel-5P, Landsat 8/9, Sentinel-2A/B) from CelesTrak orbital elements, propagated in the browser with SGP4 (`satellite.js`), each linked to the TerraPulse pages that use its kind of data.
- Each section has an *In simple words* note in English and Hindi when Student Mode is on.

**Changed:** navigation (Space in the main bar; Students in the secondary group, which now shows in the menu below 1536 px wide), CSP `img-src` allows NASA APOD image hosts, Vite workers use ES format (needed by `satellite.js`).

**New endpoints:** `POST /api/explain`, `GET /api/space/apod` (cached 3 h), `/api/space/asteroids` (6 h), `/api/space/weather` (30 min), `/api/space/satellites` (2 h, CelesTrak usage policy).

**Tests:** 50 new unit tests (122 total): quiz correctness for 11 charts in both languages, the number guard, glossary matching, AI parsing and fallbacks, APOD, NeoWs, SWPC and CelesTrak parsers.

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
