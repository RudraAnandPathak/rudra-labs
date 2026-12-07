# API

Three public Function routes plus static data. All responses are JSON with `Cache-Control` and `X-Content-Type-Options: nosniff`. Errors are `{ "error": "..." }`.

| Status | Meaning |
|---|---|
| 400 | validation failed (message says why) |
| 405 | wrong method |
| 413 | body over 24 KB |
| 429 | rate limited, with `Retry-After: 60` |
| 502 | upstream (OpenAlex, Crossref) failed or timed out |
| 500 | unexpected (details only in server logs) |

## GET `/api/status`

`{ ok, service, assistant: { modelConfigured, provider, model }, liveLookup: { openalexKey } }`. Never returns secrets, only whether they exist.

## POST `/api/assistant`

`Content-Type: application/json`. Body `{ question, evidence[] }`:

- `question`: 5–500 characters
- `evidence`: 1–8 items `{ id, title, authors, year, venue, doi|null, kind, text }`; `text` 40–1,400 characters; year 1500–2100

The browser builds `evidence` from its own index; the server never reads the index.

Response:

```json
{ "mode": "model" | "retrieval",
  "answer": "… [1] … [2]",          // only when mode = model
  "model": "@cf/…",
  "notice": "why retrieval was used", // only when mode = retrieval
  "citations": [ { "n": 1, "id": 12, "title": "…", "year": 2020, "doi": "10…" } ] }
```

`mode:"model"` only if the answer cites at least one source, cites only supplied numbers, contains no links, does not claim to have read full texts, and has at most half its sentences uncited. Otherwise `mode:"retrieval"` and the client shows verbatim abstract sentences. A non-JSON content type returns 400. Limit: 8 burst, 5 per minute per client (best effort).

## GET `/api/live/search?q=&page=&per=`

Live OpenAlex search for papers outside the index. `q` 3–200 characters; `page` 1–20; `per` 1–25. Returns `{ source, retrieved, total, page, results:[{openalexId,title,year,date,doi,citations,type,venue,authors,openAccess}] }`. Cached 1 hour. 20 per minute.

## GET `/api/live/doi?doi=`

Crossref lookup. Returns `{ found, doi, title, year, venue, publisher, type, referenceCount, citedByCount, authors }` or `{ found:false }`. Cached 24 hours. 20 per minute.

## Secrets and variables

| Name | Kind | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | secret | Google Gemini API key (sent in the `x-goog-api-key` header, never in a URL, never to the browser) |
| `GEMINI_MODEL` | var | Gemini model id, default `gemini-3.5-flash-lite` |
| `OPENALEX_API_KEY` | secret (optional) | sent as `Authorization: Bearer` to OpenAlex |

## Static data

`/data/*` is public and documented in ARCHITECTURE.md. `manifest.json`, `catalog.json`, `validation-report.json` and `stats.json` are the best entry points.
