# OrbitWatch — Known issues and tech debt

## Limitations
- **Not tested against the full live dataset yet.** The build sandbox couldn't reach celestrak.org; formats were confirmed against real responses, but the ~15k-object `active` group was only exercised with synthetic data.
- **Gemini model names** move quickly. The fallback list is current as of 2026-12-04; if your key can't use any of them, set `GEMINI_MODEL`.
- **Gemini free tier**: Google may use free-tier prompts to improve its products, and rate limits are per Google project, so many users at once will see "try again in a minute".
- **SGP4 accuracy** drops as element sets age; the Orbit tab shows the age and warns after 14 days.
- **Launch timeline** covers only the last 30 days (CelesTrak's group). Older `?launch=` links highlight matching objects that are already on the globe.
- **India layer** depends on SATCAT owner codes; until SATCAT loads (a second or two), Indian satellites show in their name-based category.
- **First visit after a cache expiry** may be slow (a few seconds) while CelesTrak is fetched; if two visitors trigger it at once, one may get a 503 that the app retries automatically.
- On phones, the detail sheet can cover the selected satellite; drag the globe to see it.

## Tech debt
- No per-IP rate limit on `/api/chat` beyond Gemini's own limits (Cloudflare rate-limiting rules could be added in the dashboard, free).
- `main.js` is one ~600-line module; split into UI components if the app grows.
- KV lock is best-effort (KV is eventually consistent).
