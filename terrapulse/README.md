# TerraPulse
### Global Environmental & Climate Intelligence Platform — Rudra Labs Project 05

*Understand Our Planet. Track Its Changes. Predict Its Future.*

TerraPulse is an environmental research platform built on real scientific datasets from NASA, NOAA, Copernicus, NSIDC, FAO, the University of Maryland / Global Forest Watch, GWIS, EM-DAT, the World Bank and others. Every number shown is traced to its source, labelled by how it was produced (observed, satellite estimate, reanalysis, modelled, projection, compiled statistics), and accompanied by its period, unit and limitations.

## What's inside

| Module | Route | What it does |
|---|---|---|
| Overview | `/` | Rotating WebGL globe with that day's VIIRS fire detections, 9 headline indicators, long-term temperature |
| Earth Explorer | `/explorer` | 17 satellite layers (NASA GIBS, JRC, UMD), date selection with validation, side-by-side date comparison, country search, country overlays, click-anywhere point climate (NASA POWER) and air quality (CAMS) |
| Atmosphere | `/atmosphere` | CO₂, CH₄, N₂O (NOAA), growth rates, NO₂/aerosol/methane satellite maps, PM2.5 and emissions by country |
| Forest Intelligence | `/forests` | FAO forest area vs UMD/GFW tree cover loss, fire-driven loss split, Hansen loss map, NDVI |
| Ocean Intelligence | `/oceans` | Ocean temperature, sea level, Arctic sea ice, Station ALOHA pH, SST / SST anomaly / chlorophyll maps |
| Wildfire Observatory | `/wildfires` | Daily VIIRS detection map, FIRMS country queries (with key), burnt area, fire-driven tree loss |
| Climate Observatory | `/climate` | NASA/NOAA records, warming by latitude, ERA5 country anomalies and precipitation, CMIP6 projections vs observations, disaster records |
| Water Intelligence | `/water` | JRC surface water, floods, soil moisture, precipitation, precipitation anomalies, water stress |
| Environmental Risk | `/risk` | Explainable, adjustable environmental pressure index with per-country decomposition |
| Historical Analysis | `/history` | Trends with autocorrelation-adjusted CIs, anomalies, moving averages, YoY, Welch period comparison, Pettitt change-point |
| Ask TerraPulse (chat) | every page | General Google Gemini chat panel; attaches TerraPulse evidence for environmental questions |
| AI Research Assistant | `/assistant` | Retrieval-augmented answers (Google Gemini, Workers AI fallback) with labelled sections and citations, non-AI fallback |
| Data Observatory | `/data` | Every dataset's provenance, record counts, validation checks, live integration health |
| Methodology | `/methodology` | Processing pipeline and analytical principles |

## Architecture

```
pipeline/ (Python)          → fetch · normalise · validate · cross-check → public/data/*.json (static snapshots + catalog)
src/      (React + TS)      → Vite SPA: pages, MapLibre maps, ECharts charts
src/lib/shared/ (TS)        → time-series engine, risk index, retrieval, validation (used by browser AND Functions)
server/   (TS)              → live handlers: NOAA daily CO₂, NASA POWER, CAMS, NASA FIRMS, assistant, status
functions/api/ (Pages Fns)  → thin Cloudflare routes over server/
```

No database, no accounts, no third-party hosting: everything runs on Cloudflare Pages + Pages Functions; the research assistant calls the Google Gemini API server-side (Workers AI as fallback). Satellite tiles stream directly from NASA GIBS / Google-hosted JRC and UMD tile buckets to the browser.

## Quick start

```bash
npm install
npm run build            # tsc + vite → dist/
npm test                 # 53 TypeScript unit tests
cd pipeline && pip install -r requirements.txt && python3 -m pytest -q tests   # 32 pipeline tests
```

Refresh the scientific data snapshots (≈5 s with a warm cache, ~30 s cold):

```bash
npm run data             # = cd pipeline && python3 -m terrapulse_pipeline.build
```

Local development:

```bash
npm run dev              # frontend only (live /api endpoints fall back gracefully)
npx wrangler pages dev dist   # frontend + Functions (see docs/DEPLOYMENT.md for the Gemini key and AI binding)
```

Browser tests (needs Python Playwright and Chrome): `python3 tests/e2e/browser_test.py http://127.0.0.1:8788`

## Deployment

Cloudflare Pages — build command `npm run build`, output directory `dist`. Full instructions, environment variables and optional secrets: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Documentation

- [docs/FEATURE_REPORT.md](docs/FEATURE_REPORT.md) – feature implementation report
- [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) – integration report and dataset inventory (generated from the catalog)
- [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) – exact test results
- [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/CHANGELOG.md](docs/CHANGELOG.md) – release history (1.2.0: Ask TerraPulse chat; 1.1.0: Gemini research assistant)

## Attribution

Data © their respective providers (NASA, NOAA, Copernicus/ECMWF, ESA, NSIDC, FAO, UMD/GFW, JRC, GWIS, EM-DAT/CRED, World Bank, WashU ACAG, University of Hawaiʻi, Global Carbon Project, Our World in Data, Natural Earth). TerraPulse is an independent Rudra Labs project, not affiliated with or endorsed by these organisations.
