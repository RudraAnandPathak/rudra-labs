# Architecture

```
                 ┌──────────────── build time (Python) ───────────────┐
 World Bank API ─┤                                                     │
 OWID energy CSV ┤  pipeline/aegis_pipeline                            │
 WRI GPPD ZIP ───┤   fetch (retry, cache, stale fallback)              │──► public/data/*.json, *.geojson
 OurAirports CSV ┤   normalise → validate → catalogue + facts          │    catalog.json, validation-report.json
 Natural Earth ──┤                                                     │
 Wikidata SPARQL ┤                                                     │
 WB Projects API ┘                                                     │
                 └─────────────────────────────────────────────────────┘
                                         │ vite build (copies public/)
                                         ▼
 Browser (React 19 SPA) ◄── Cloudflare Pages static assets (dist/) + _headers (CSP etc.)
   │  MapLibre GL 6 (WebGL; Natural Earth vector base; NASA GIBS raster tiles direct)
   │  ECharts 6 (modular), jsPDF (lazy-loaded for PDF export)
   │  all analysis (index, correlation, trends, reports) runs client-side in src/lib
   └── fetch /api/* ──► Cloudflare Pages Functions (functions/, shared code in server/)
                          /api/assistant          POST  retrieval (BM25) → Workers AI binding (optional) → validated answer
                          /api/live/wb-indicator  GET   validated proxy to World Bank API, Cache API 12 h
                          /api/live/projects      GET   validated proxy to World Bank project search, Cache API 6 h
                          /api/status             GET   health; binding presence only
```

## Design decisions

- **Snapshots first.** Infrastructure statistics change annually, so they are fetched, validated and served as static JSON from the edge. That is fast, cheap and reliable, and it lets every number carry a collection date. Live APIs are used only where freshness has value: the project search and a snapshot-vs-live comparison.
- **There is no database and no complex backend.** The spec says to avoid a complex backend without a genuine need. All state is in the URL (for example `/history?ind=…&c=…`) or held in component memory. Report context passed to the assistant goes in `sessionStorage` for one tab.
- **Shared, pure TypeScript.** `src/lib/shared` holds the code used by both the browser and the Functions: retrieval, validation, stats, the access index and types. That lets the assistant fall back to identical retrieval in the browser when the API is down.
- **Bundle splitting.** Each page is lazy-loaded. MapLibre (~1 MB) and ECharts (~650 kB) are separate chunks. jsPDF loads only when a PDF is exported. Map helpers that do not need MapLibre live in `components/mapUtils.ts`.
- **Map honesty.** Choropleths show each country's latest value no more than 5 years old. Missing countries stay unshaded. Colour stops use the 2nd–98th percentiles. Cable connections are drawn as schematic great-circle arcs between capitals and labelled as such.

## Directory layout

```
src/            React app (pages/, components/, lib/, lib/shared/, styles/)
functions/api/  Pages Functions (routes)
server/         Function helpers (http, assistant, live normalisers) – not routes
pipeline/       Python data pipeline + pytest suite
public/         _headers, favicon, data/ (generated)
tests/app       Vitest unit + component tests (jsdom for components)
tests/server    Vitest Function/endpoint/security tests
tests/e2e       Playwright browser tests (desktop, tablet, mobile, interactions)
scripts/        doc generators
```
