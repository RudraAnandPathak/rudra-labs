# OrbitWatch — API

All responses are JSON unless noted. Cached responses carry `x-orbitwatch-cache` (`HIT`, `STALE`, `MISS`, `BYPASS`) and `x-orbitwatch-fetched-at` (ISO time CelesTrak was last fetched).

## GET /api/gp/:group
CelesTrak GP element sets (OMM JSON array), unchanged.
Groups: `active`, `stations`, `visual`, `last-30-days`, `fengyun-1c-debris`, `iridium-33-debris`, `cosmos-2251-debris`.
Errors: `400` unknown group · `404` CelesTrak has no data · `503` upstream unavailable/back-off (`retry-after: 120`).

## GET /api/satcat/:group
CelesTrak SATCAT records (owner, launch date/site, type…). Groups: `active` (24 h cache), `last-30-days` (2 h).

## GET /api/object/:catnr
`{ gp, satcat }` for one NORAD number (1–9 digits). Either may be `null`. `404` if neither exists. Edge-cached 2 h.

## POST /api/chat
Body:
```json
{ "messages": [{ "role": "user", "text": "When can I see the ISS?" }], "context": "optional live context, ≤ 6000 chars" }
```
Rules: 1–12 messages, roles `user`/`model`, last must be `user`, each ≤ 2000 chars, body ≤ 40 KB.
Response: `{ "text": "...", "model": "gemini-3.8-flash" }`.
Errors: `400` validation · `413` too large · `429` Gemini free-tier limit (`retry-after: 60`) · `502` AI error · `503` `GEMINI_API_KEY` not set.

## GET /api/health
`{ ok, service, kv, ai, time }` — `kv`/`ai` say whether the KV binding and Gemini secret are present.

## Share pages (HTML)
- `GET /s/:catnr` — Open Graph card titled with the object's name, then forwards to `/?sat=<catnr>`.
- `GET /l/:YYYY-NNN` — card for a launch, forwards to `/?launch=<id>`.

## App URL parameters
`/?sat=25544` opens a satellite (looked up in the catalogue if it isn't on the globe). `/?launch=2026-249` opens the timeline with that launch highlighted.
