# Architecture notes

## Runtime
- **Frontend**: Next.js 16 App Router with `output: "export"`. All routes are prerendered to static HTML; entity pages use query strings (`/genes/?id=7157`) so no dynamic server rendering is needed. Heavy libraries (Three.js/R3F, 3Dmol, Cytoscape, jsPDF, docx) are loaded lazily on the pages that use them.
- **Backend**: a single Pages Function (`functions/api/[[route]].ts`) on the Workers runtime dispatches to `server/routes.ts`. Upstream modules live in `server/sources/`.
- **Storage**: D1 for caches, rate limits and document passages; R2 for original uploads. The browser workspace uses localStorage (no accounts, as specified).

## Data-integrity rules (enforced in code)
1. Every response carries its source and a retrieval timestamp. Cached data keeps the original retrieval time.
2. Unavailable annotations are rendered as "not available", never synthesised.
3. Knowledge-graph edges are created only from fields in retrieved records, and each stores evidence text and a provenance URL. Name-based matches (trial conditions, UniProt disease names) are labelled as such.
4. Disease pages separate *established reference* content (ontology definitions, MedlinePlus, HPO, curated associations) from *emerging research* (newest publications, registered trials). Preprints are always flagged.
5. FAERS counts carry an explicit "reports are not proof of causation" caveat. Trial pages state that registration is not evidence of effectiveness. Association scores are described as evidence strength, not causation.
6. AI output is visually distinct (violet), lists the model and input coverage, and never adds citations that were not retrieved. The comparison prompt forbids treating conflicting results as one study being wrong.
7. WHO indicators come from a fixed, verified list with definitions. Projected years are excluded. Health indicators and research-output counts are shown separately and never combined.

## Security
- API keys exist only as Pages secrets, and the Gemini key is sent as a header.
- Input validation and identifier patterns are in `server/validate.ts`.
- Uploads: size cap, magic-byte checks, zip-bomb guard, text-only extraction, no execution, 7-day expiry.
- Same-origin enforcement for POST/DELETE; strict security headers and a CSP in `public/_headers`.
- CSV exports neutralise spreadsheet formula injection. The AI Markdown renderer never injects HTML.
- React error boundaries wrap the app shell; every fetch has loading, error and retry states.

## Caching and limits
See `docs/API.md`. Upstream requests use a 20–28 s timeout with one retry on timeouts, 5xx or 429 responses. Europe PMC latency varies widely (sub-second to over 30 s observed during development), so its timeouts are the longest.

## Accessibility and performance
Skip link, visible focus rings, ARIA roles for tabs, comboboxes and radio groups, keyboard-navigable search suggestions, a keyboard-accessible entity and relationship list beside the graph canvas, and text alternatives for charts and maps. `prefers-reduced-motion` stops 3D auto-rotation, particles, parallax and SVG flow animations. The 3D canvas uses capped DPR and `powerPreference: low-power`; search inputs are debounced.
