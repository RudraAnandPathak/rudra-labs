# Architecture
- **Browser**: static Next.js export. All user data (farm, soil, calendars, scenarios, chat) lives in `localStorage` key `krishimitra:v1`; download/restore as a JSON profile; one-click delete.
- **Pages Functions** (`/functions/api`): validate input with zod, run the deterministic engines in `/lib`, call Open-Meteo, data.gov.in and Gemini. Keys never reach the browser.
- **D1**: `rate_limits` (salted-hash counters) and `market_cache` (public prices). No user content. R2 is unused by decision (nothing is retained).
- **Engines** (`/lib`): units, soil, advisor, irrigation (FAO-56), fertiliser, economics, calendar, schemes, weather, market, plant sanitiser. 102 unit/integration tests.
- **3D**: R3F hero and farm plots (lazy, `ssr:false`), CSS 3D crop cards and soil block. WebGL detection, reduced-motion, narrow-screen simplification and static fallbacks.
- **Reports**: pdf-lib + fontkit with Noto Sans Devanagari and Manrope (served from `/fonts`), built in the browser. `regenerator-runtime` is required by fontkit's Indic shaper.
- **Security**: CSP and headers in `public/_headers`, upload type by magic bytes and size limit, AI consent gating, CSV-injection neutralising, no PII in logs.
