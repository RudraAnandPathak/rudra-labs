# API (Cloudflare Pages Functions)

All responses are JSON with `cache-control`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy` and `cross-origin-resource-policy: same-origin`.

- Errors return `{ "error": "message" }` with status 400 (validation), 405, 413, 429 (rate limit, with `retry-after`), 502 (upstream failure) or 500. A 500 never includes internal details.
- Rate limits are per client IP and per isolate (best effort). For hard limits, add a Cloudflare WAF rate-limiting rule (see DEPLOYMENT.md).

## `POST /api/assistant`

Request (≤ 8 KB):

```json
{ "question": "Compare electricity access in India and Nigeria", "report": { "title": "optional", "text": "optional report digest (≤6000 chars)" } }
```

Response:

```json
{ "mode": "ai" | "retrieval", "answer": "Retrieved data:\n…", "countries": ["India","Nigeria"], "model": "@cf/google/gemma-4-26b-a4b-it",
  "notice": "present when AI was unavailable", "usedReport": false,
  "citations": [{ "n": 1, "title": "India – Access to electricity", "source": "World Bank …", "url": "https://…", "type": "data" }] }
```

- Validation: the question must be 3–600 characters with control characters removed. The report title and text are truncated.
- Scope guard: questions that combine attack or vulnerability wording (attack, hack, exploit, sabotage, vulnerabilities, DDoS, take down …) with infrastructure terms are answered with a fixed refusal before any retrieval or AI call (`citations: []`, no model call). This does not depend on the model following its prompt.
- Rate limit: 10 requests, refilling at 6 per minute.
- AI handling: the AI call times out after 25 s and falls back to `mode: "retrieval"`.

## `GET /api/live/wb-indicator`

| Param | Rule |
|---|---|
| `code` | WDI code, `^[A-Z0-9]{2,8}(\.[A-Z0-9]{1,8}){1,5}$` |
| `countries` | `all` or 1–6 ISO3 codes separated by `;` or `,` |
| `start`, `end` | integers, 1960 ≤ start ≤ end ≤ current year |

Response: `{ code, title, source, retrieved_at, upstream_last_updated, countries: {ISO3: name}, data: {ISO3: [[year, value], …]} }`.

- Cached at the edge for 12 h.
- Rate limit: 30 requests, refilling at 30 per minute.

## `GET /api/live/projects?q=…`

`q` is 3–80 characters; control characters and `<>"\`` are stripped. The function proxies `search.worldbank.org/api/v2/projects?qterm=…&rows=25`.

- Response: `{ query, total, retrieved_at, source, projects: [{ id, name, country, status, approved, commitment_usd, url }] }`.
- Only `P\d+` IDs are kept, and URLs are forced to `projects.worldbank.org`.
- Cached for 6 h.
- Rate limit: 20 requests, refilling at 20 per minute.

## `GET /api/status`

`{ ok, service, time, ai: { configured: boolean, model }, data: { generated_at, sources, operational } }`. It reports only whether the AI binding exists, never its value.

## Static data (`/data/*`)

| Path | Contents |
|---|---|
| `catalog.json`, `validation-report.json` | Source catalogue and validation results |
| `countries.json` | Countries and aggregate groups |
| `indicators/index.json`, `indicators/{id}.json` | Indicator list and one file per indicator |
| `energy/mix.json` | Electricity generation mix |
| `projects.json` | World Bank infrastructure projects |
| `digital/cables.json` | Submarine cable catalogue and country links |
| `facts.json` | Computed world facts for the assistant |
| `geo/*.geojson` | Point and line layers |
| `geo/power_plants.json` | Power plants, columnar format |

Shapes are defined in `src/lib/shared/types.ts`.
