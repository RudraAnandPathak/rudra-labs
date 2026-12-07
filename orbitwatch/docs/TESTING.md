# OrbitWatch — Testing record

## Automated (`npm test`, Vitest) — 2026-12-04: 27/27 passing

| Suite | Covers |
|---|---|
| `tests/orbit.test.js` (13) | SGP4 on a **real** CelesTrak ISS element set (altitude 380–460 km, 7.5–7.8 km/s for 24 h); derived period/perigee/apogee vs. CelesTrak SATCAT values (92.92 min, 413/423 km); LEO/MEO/GEO/HEO classification; UTC epoch age; scene mapping; Sun direction at December solstice (−23.4°); ISS pass prediction over New Delhi (sane durations/elevations); launch grouping on real SATCAT records; category rules incl. India via `IND`/`ISRO` owners |
| `tests/functions.test.js` (12) | KV cache MISS→HIT (one upstream call), STALE served instantly + background refresh, back-off after HTTP 403 (no second upstream call, lock released), "No GP data found" → 404 without back-off; group allow-list; input validators; share page OG tags; chat validation, context injection, Gemini response parsing, 503 without key, model fallback on 404 |
| `tests/markdown.test.js` (2) | AI answer rendering escapes HTML (XSS) and renders lists |

## Integration (local, `wrangler pages dev` + offline mock CelesTrak)
The sandbox could not reach celestrak.org, so `scripts/mock-celestrak.mjs` served **synthetic** orbits (plus the real ISS set). Verified:
- `/api/gp/active` MISS then HIT; `/api/health` reports KV; unknown group → 400; `/api/object/25544`; `/s/25544` title "ISS (ZARYA) — live on OrbitWatch"; `/api/chat` → 503 without key.
- Browser (Chromium, 1440×900 and 390×844): globe renders with terminator and city lights; `?sat=25544` deep link selects the ISS, draws orbit ring + ground track; New Delhi passes list (2 marked visible); `?launch=2026-249` opens the timeline and highlights the launch; debris layer loads on demand; chat panel sends the live context block and renders the (mocked) answer; no page errors.
- Performance: 15,000 objects propagate in ~20 ms per frame (Node, single core).

## Real CelesTrak data checks (via browser, 2026-12-04)
GP JSON field names (ISS) and SATCAT JSON fields (CATNR and LAST-30-DAYS) confirmed and saved as fixtures; group names confirmed on the CelesTrak Current Data page.

## To verify after deployment (not possible from the build sandbox)
1. Full `active` group (~14–15k objects) loads and renders smoothly on a phone.
2. Gemini answers with your key (`/api/health` → `ai: true`, then ask a question).
3. A share link pasted in WhatsApp shows the preview card.
