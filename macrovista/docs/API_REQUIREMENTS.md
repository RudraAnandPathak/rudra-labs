# External API requirements
| Service | Used for | Key | When called | Limits |
|---|---|---|---|---|
| World Bank API v2 (api.worldbank.org) | WDI indicators | none | build-time fetch; live check from the Pages Function | Intermittent bot-challenge (HTTP 429) on unusual query shapes; the bulk query shape used by the fetch script works |
| World Bank WITS (wits.worldbank.org) | Trade | none | build-time fetch only | About 3,000 calls for a full refresh at 4 parallel requests; retries with backoff, resumable cache |
| Google Gemini API (generativelanguage.googleapis.com) | Economic analyst, optional report narrative | `GEMINI_API_KEY` (Pages secret) | runtime, from `/api/analyst` only | Per-key quota and billing set by Google; the function adds per-IP limits, a 20 s timeout and 800 output tokens |
| Cloudflare Pages / Functions | Hosting, analyst, live check | none | runtime | Free-tier limits apply |

## Endpoints of this site
- `GET /api/wb?indicator=&country=` live check of one World Bank indicator (6 h cache, 8 s timeout).
- `POST /api/analyst` body `{question, topic?, history?}`; reply `{status: verified|limited|unavailable|error, answer?, fallback?, context, sources, model, disclaimer}`. Same-origin only, JSON only, body <= 8,000 characters.
The browser never calls Gemini or any data API directly. Reports (PDF, CSV, HTML) are built in the browser from the snapshot files; no external service is involved.
