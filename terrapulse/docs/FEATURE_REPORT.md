# TerraPulse – Feature Implementation Report

Legend: ✅ implemented and tested · ◐ implemented, needs credentials or post-deployment verification · ✗ not implemented (reason given)

## Design and visual identity (§2)
- ✅ Distinct design system: forest green / midnight / charcoal palette with muted lime and cyan accents; Instrument Serif display, Inter Tight UI, JetBrains Mono numerals (self-hosted, no font CDN).
- ✅ Hero: rotating WebGL globe (MapLibre globe projection, NASA Blue Marble) overlaid with the previous day's real VIIRS fire detections.
- ✅ Consistent data cards, data-type badges, attribution lines, entrance animations (disabled for `prefers-reduced-motion`).
- ✅ Responsive desktop / tablet / mobile layouts (verified at 1440, 820 and 390 px; no horizontal overflow on any page).
- ✅ Custom SVG favicon (Rudra Labs requirement).

## Global dashboard (§3)
- ✅ Temperature anomaly, CO₂, methane, ocean temperature, Arctic sea ice, sea level, forest area, tree cover loss, PM2.5 — each with unit, date, coverage, source, data-type badge and sparkline.
- ✅ Live daily CO₂ via Pages Function.
- ✅ Historical charts with selectable periods (All / 50 / 30 / 10 years), zoom, smoothing and trend statistics.
- ✗ Active-wildfire count and water availability as headline cards: shown in their modules instead (fire counts require FIRMS key; water availability is national and sparse).

## Earth Explorer (§4)
- ✅ MapLibre GL with zoom/navigation, 17 independently selectable layers: true colour, land surface temperature, MERRA-2 air temperature, AOD, TROPOMI NO₂, AIRS methane, NDVI, Hansen forest loss, VIIRS fire detections, flood, IMERG precipitation, SMAP soil moisture, water mask, JRC surface water, SST, SST anomaly, chlorophyll.
- ✅ Per-layer opacity, legend (official GIBS colour bars), description, limitation, available date range.
- ✅ Date filter validated against each layer's real range; out-of-range dates show a warning.
- ✅ Historical comparison: two synchronised maps with independent dates.
- ✅ Country search (fly-to), country overlays (hotspots/pressure index, temperature anomaly, forest, PM2.5, water stress), country info panel.
- ✅ Click any location → NASA POWER monthly climate and Copernicus CAMS air quality.
- ✅ Missing coverage stays transparent and is explained; layers never claim global coverage they lack.

## Deforestation intelligence (§5)
- ✅ FAO forest share and UMD/GFW tree cover loss by country, regional aggregates, country comparisons and history.
- ✅ Fire-driven vs other-driver tree cover loss (world or any country).
- ✅ Hansen Global Forest Change loss map and MODIS NDVI.
- ◐ Permanent vs temporary loss: explained, and the fire-driven (largely temporary) share is separated; full driver classification needs the GFW API (key).
- ✗ Forest restoration/gain data: not integrated (no key-free, maintained country series found).

## Atmospheric intelligence (§6)
- ✅ CO₂ (Mauna Loa and global), CH₄, N₂O with seasonally adjusted overlays and annual CO₂ growth.
- ✅ NO₂ (Sentinel-5P), aerosol optical depth, mid-troposphere methane, MERRA-2 air temperature maps.
- ✅ PM2.5 exposure, CO₂ total and per person, methane emissions by country.
- ✅ Concentrations vs satellite estimates vs emission inventories explicitly distinguished.

## Ocean intelligence (§7)
- ✅ Ocean surface temperature anomaly record, sea level, Arctic sea ice, ocean pH (acidification), SST, SST anomaly and chlorophyll (ocean colour) maps.
- ✅ Explanation of what satellites can and cannot measure.
- ✗ Coastal environmental observations as a separate dataset: not integrated.

## Wildfire observatory (§8)
- ✅ Daily VIIRS NOAA-20 detection map with day selector (latest → −30 days).
- ◐ NASA FIRMS country/region queries with timestamps, confidence and per-day counts (needs `FIRMS_MAP_KEY`; honestly reports "Awaiting credentials" otherwise).
- ✅ Burnt area (GWIS) and fire-driven tree loss by country.
- ✅ Prominent explanation that a detection is not a confirmed wildfire.

## Climate change observatory (§9)
- ✅ NASA GISTEMP (monthly/annual), NOAA land and ocean, warming trend by latitude band.
- ✅ ERA5 country temperature anomaly and precipitation with country comparison.
- ✅ CMIP6 projections (4 SSPs × 4 periods, 215 countries and territories) compared with observations rebased to the same 1995–2014 baseline; IPCC AR6 global ranges quoted only where verified.
- ✅ Observed / modelled / projected clearly labelled; projections never presented as forecasts.
- ✅ Extreme-weather disaster records with an explicit reporting-bias warning.

## Water intelligence (§10)
- ✅ JRC surface water occurrence, flood detections, soil moisture, precipitation maps.
- ✅ Precipitation anomaly vs 1991–2020 (drought indicator), water stress and freshwater per capita by country.
- ✗ Individual lake/reservoir level time series: not integrated (requires authenticated altimetry products).

## Environmental risk analysis (§11)
- ✅ 8 documented indicators, percentile normalisation, land-area normalisation, missing-data handling with minimum-indicator rule and coverage, adjustable weights, contribution decomposition, plain-language explanation, source attribution, map and ranking.
- ✅ Clearly labelled a relative, unvalidated comparison — never a prediction.

## AI research assistant (§12)
- ✅ Retrieval over computed facts, dataset metadata, ~20 explainer notes and on-demand country fact sheets; country detection; balanced comparisons.
- ◐ AI generation (1.1.0): Google Gemini first (`GEMINI_API_KEY` secret), Cloudflare Workers AI second (binding `AI`), retrieved evidence third. Strict system prompt, citation validation, 20 s timeout per provider, and fallback notices that name the reason. Needs the Gemini secret in Cloudflare.
- ✅ Answers separate retrieved data, scientific explanation and interpretation, with numbered sources.
- ✅ Non-AI fallback on the server and a fully in-browser fallback when the API is unreachable.
- ✅ No API keys in frontend code.

## Historical analysis (§13)
- ✅ Any global series or country indicator: period selection, values / anomalies vs custom baseline / year-over-year, moving average, OLS trend with autocorrelation-adjusted CI and p-value, Welch period comparison, Pettitt change-point detection; analysed period and caveats always shown.

## Scientific data sources (§14)
- ✅ 25 snapshot datasets + 17 map layers + 6 live integrations, each with source name, URL, dataset, collection date, period, coverage, units, methodology, update frequency, limitations and status — see DATA_SOURCES.md.
- ✅ Statuses derived from real retrievals; nothing fabricated.

## Data engineering (§15)
- ✅ Ingestion with timeouts, retries, Retry-After handling, failure logging and stale-cache fallback; API and file-based sources; CSV / JSON / WMTS capabilities XML formats.
- ✅ Normalisation (sentinels, units, ISO3 identifiers, timestamps, coordinates, duplicates).
- ✅ Validation (schema, plausible ranges, duplicates, ordering, recency, future dates, coverage, gaps) and cross-source consistency checks; validation report published.
- ✅ Geospatial processing (geometry repair, simplification, representative points, bounding boxes, regional aggregation with coverage), raster tiles (WMTS/WMS/XYZ) and vector GeoJSON.
- ✅ Time-series engine in Python and TypeScript, cross-tested against SciPy.
- ✅ Caching: on-disk pipeline cache with expiry, edge Cache API for live endpoints, HTTP caching for static data.

## Data observatory and methodology (§16)
- ✅ Dataset table with filtering, expandable provenance and validation checks, live service health (runtime probes), map layer inventory, cross-checks, failure log; Methodology page.

## UI/UX, performance, security (§17, §19, §20)
- ✅ 13 working pages + 404, consistent navigation (desktop + mobile menu), loading, empty and error states with retry, tooltips, legends, skip link, keyboard-accessible controls.
- ✅ Route-level code splitting; map and chart libraries load only where used; static data cached.
- ✅ CSP and security headers, input validation on every endpoint, rate limiting, server-side secrets only, safe error messages.

## Deployment (§22)
- ✅ `npm run build` → `dist`, Vite config, `wrangler.toml`, `_headers`, SPA routing verified, `.env.example`, deployment guide. No local URLs in the build. Not published.
