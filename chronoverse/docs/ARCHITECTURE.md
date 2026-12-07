# Architecture

## Stack
React 19, TypeScript, Vite 8, Tailwind CSS 4, Zustand (recent items, challenge progress), Motion (page transitions), d3-geo + topojson-client with Natural Earth land (world-atlas), lucide-react. Server: Cloudflare Pages Functions. AI: Google Gemini REST `generateContent`.

## Content architecture
History is not hard-coded in components. Records live in `src/content/*.json` (civilisations, people, events, monuments, places, periods, documents, discoveries, routes, collections, sources) and are validated by Zod schemas in `src/content/schema.ts`. `src/content/index.ts` is the only access layer: lookups by id, typed references and `parseRef("civ:maurya")`.

Every record carries: id, title/name, summary, dates (`DateRange`: start/end, approx flag per bound, precision, month-day, debate note, ongoing), region and coordinates, categories, related ids, sources, confidence (established / probable / debated / uncertain), review status and last-updated date. Years are historical: negative = BCE, no year 0 (see `src/lib/dates.ts`).

Sources use shorthands resolved in `src/lib/sources.ts`: `src:` (registry of primary/secondary works and institutions), `unesco:` (World Heritage entries), `brit:` and `whe:` (search links to Britannica and World History Encyclopedia), `wp:` (Wikipedia articles, tertiary). The UI labels primary, secondary and tertiary sources.

## Mapping choice
| Option | Assessment |
|---|---|
| MapLibre GL JS | Best for Phase 2+ (vector tiles, large GeoJSON, smooth zoom) but needs a tile/style host and adds ~800 kB. |
| Leaflet | Simple raster maps; weak for globe views and data-driven styling. |
| d3-geo + Natural Earth (chosen for v0.1) | Small, works offline, projection-agnostic (orthographic globe, Natural Earth atlas), full control over uncertainty styling. |

Historical borders: none are drawn. Civilisations appear as approximate core points; the `extent` field (documented / approximate / disputed / unknown) controls the dashed uncertainty ring and legend. `types.ts` already defines a `Boundary` record (dataset, licence, validity years, GeoJSON geometry, sources) so that sourced historical GIS layers can be added in Phase 2 without restructuring. Candidate datasets must be checked for licence and scholarly basis before use.

## Server functions
- `/api/health` — reports whether AI is configured.
- `/api/ai` — retrieves the most relevant ChronoVerse records **on the server** (`src/lib/search.ts`), sends only those records and their resolved sources to Gemini, and returns the answer with the numbered source list. The system prompt forbids invented citations and requires [Established]/[Debated]/[Unverified] labels.
- `/api/today?md=MM-DD` — proxies Wikipedia's "On this day" feed (CC BY-SA, attributed) with edge caching.

## Routing
Hash routes (`#/civilisations/maurya`, `#/compare?ids=a,b`) so the static build works on any host.
