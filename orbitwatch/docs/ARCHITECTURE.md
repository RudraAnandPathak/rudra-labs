# OrbitWatch — Architecture

```
Browser                                         Cloudflare Pages project "orbitwatch"
┌───────────────────────────────┐   /api/*    ┌──────────────────────────────────────┐
│ main.js  UI, state, URL state │ ──────────► │ Pages Functions (functions/)         │
│ globe.js three.js scene       │             │  /api/gp/:group     ─┐               │
│ propagator.worker.js (SGP4)   │             │  /api/satcat/:group ─┼─► KV cache ───┼──► celestrak.org
│ lib/orbit.js passes, geometry │             │  /api/object/:catnr ─┴─► edge Cache  │    (GP + SATCAT)
└───────────────────────────────┘             │  /api/chat ───────────────────────────┼──► Gemini API
                                              │  /s/:catnr  /l/:launch (share pages)  │
                                              └──────────────────────────────────────┘
```

## Key decisions

1. **Orbits are computed in the browser.** The server only relays CelesTrak's element sets; a Web Worker runs SGP4 (satellite.js 7.x) for every object about twice per second of real time and the GPU interpolates between frames. ~20 ms per 15,000 objects on a laptop CPU.
2. **No JSON parsing on the server for large payloads.** Cloudflare's free plan allows 10 ms CPU per request. `/api/gp/*` and `/api/satcat/*` store and serve CelesTrak's bytes unchanged (network I/O does not count as CPU time).
3. **KV stale-while-revalidate cache** (`functions/_lib/celestrak.js`). Fresh → serve. Stale → serve immediately and refresh in `waitUntil`. A KV lock key stops parallel refreshes; any upstream error sets a 15-minute back-off key so CelesTrak is never hammered. TTLs: active/stations/last-30-days 2 h (CelesTrak's update cycle), debris 12 h, SATCAT active 24 h.
4. **Refresh on visitor request, not cron** (approved option): Pages Functions cannot run scheduled triggers, and on-request refresh keeps everything in one project.
5. **D1 was dropped** (it was in the first plan for the catalogue/search). Bulk-loading ~15k SATCAT rows needs JSON parsing far beyond the 10 ms CPU limit, and search over loaded objects is instant in the browser. No feature was removed.
6. **Per-object lookups** (share links, searching a NORAD number that's not on the globe) use the edge Cache API, so they don't spend KV's 1,000 writes/day.
7. **AI**: `/api/chat` validates and size-limits input, adds a live-context block computed in the browser, and calls Gemini `generateContent`. Model order: `GEMINI_MODEL` (if set) → `gemini-3.8-flash` → `gemini-3.5-flash-lite` → `gemini-3.5-flash`; a 404 falls through to the next.

## Coordinate frames
Scene units: Earth radius = 1, Earth-fixed frame, +y north, longitude 0° on +x, 90°E on −z (matches three.js sphere UVs). The Earth mesh never rotates; the Sun direction moves. The selected orbit ring is the inertial orbit drawn at the current Earth orientation; the dashed line is the ground track (−¼ to +1 revolution).

## Free-tier budget (per day, estimate)
| Resource | Limit (free) | OrbitWatch use |
|---|---|---|
| Functions requests | 100,000 | ~3 per visit (+1 per chat message) |
| KV reads | 100,000 | 1 per cached API call |
| KV writes | 1,000 | ~130 (≈43 refreshes × data + lock set/delete) |
| Gemini | free-tier RPM/RPD of the key's project | 1 per chat message |

## Files
- `src/main.js` — app state, UI wiring, timeline, chat, URL state
- `src/globe.js` — renderer, shaders (Earth, atmosphere, points), picking, camera flights
- `src/propagator.worker.js` — SGP4 batch propagation
- `src/lib/orbit.js` — orbital maths (summary, passes, sun, ring, track, launch grouping)
- `src/lib/categories.js` — layer rules, CelesTrak launch-site and owner codes
- `functions/_lib/celestrak.js` — upstream access, caching, validation
- `functions/api/*`, `functions/s`, `functions/l` — endpoints
- `scripts/mock-celestrak.mjs` — offline mock (synthetic data) for local dev only
