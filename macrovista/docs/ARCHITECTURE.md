# Architecture
Static site (Vite, React, TypeScript, Tailwind) on Cloudflare Pages. No database, no accounts, no secrets.

## Data layer
- `shared/registry.json`: single definition of the 21 World Bank indicators (code, unit, kind, basis note).
- `scripts/fetch-worldbank.mjs` → `public/data/{countries,indicators}.json`, `series/*.json`. `--only id1,id2` fetches a subset.
- `scripts/fetch-trade.mjs` → `public/data/trade/{ISO3}.json`, `index.json` (provenance). Resumable cache in `.cache/wits` (not shipped). `scripts/build-trade-summary.mjs` → `trade/summary.json`.
- `scripts/validate-data.mjs` runs before every build: structure, units, ordering, partner sums within 15% of the reported total, source metadata.
- Connectors are separate and small: `shared/wb.js` (WDI normaliser, shared with the Pages Function), `scripts/fetch-trade.mjs` (WITS SDMX-JSON parser, `parse()` exported). A new source = a new fetch script, a provenance block in its own index file, and a validation block.

## Calculation layer (`shared/`, pure TypeScript, no UI)
- `stats.ts`: reference years, ranking, purchasing power, rebasing, per-person, event windows.
- `trade.ts`: partner and product breakdowns, concentration (HHI), bilateral with mirror data, ego-network data.
- `scenarios.ts`: five scenario models, baseline builder, OLS sensitivity. Every output row has an origin: observation, assumption or model.
- `analyst-context.ts`: structured context and a number-grounding check for a future AI analyst.

## UI layer (`src/`)
Pages read the snapshot with small hooks (`lib/data.ts`, `lib/trade.ts`). The force-graph layout (`lib/layout.ts`, d3-force) runs synchronously and deterministically. d3-force is the only dependency added in 2.0.

## Server
`functions/api/wb.ts`: live check of one World Bank indicator for one country; validated inputs, Cache API (6 h), 8 s timeout, per-isolate rate limit.

## 3.0 additions
- `shared/risk.ts` (19 metrics, exposure position, category statements), `shared/insights.ts` (7 rule-based insights), `shared/compare.ts` (value-basis comparison, real GDP index), `shared/context-build.ts` + `shared/analyst-context.ts` (analyst context and answer validation), `shared/report.ts` (7 report builders over a `DataSource`, CSV), `shared/report-html.ts` (HTML and SVG charts).
- `src/lib/pdf.ts` (jsPDF, lazy), `src/lib/source.ts` (browser `DataSource`), `src/lib/risk.ts`, `src/lib/analyst.ts`.
- Pages: Risk, Analyst, Reports, Compare, Dashboard components. Heavy pages are lazy-loaded; jsPDF is a separate chunk.
- `functions/api/analyst.ts`: the only server code that holds a secret. Its data source reads the site's own files through `env.ASSETS`.
- `scripts/build-trade-summary.mjs` also writes `trade/concentration.json` (import and export partner HHI per country).
- Details: `ANALYST_ARCHITECTURE.md`, `SECURITY.md`.
