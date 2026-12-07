# TerraPulse – Test Results

Executed on 2026-11-26 in the release sandbox; re-run for 1.1.0 on 2026-11-28 (see the 1.1.0 section at the end). Every result below was produced by actually running the command shown; nothing is marked passed without execution.

## Summary

| Suite | Command | Result |
|---|---|---|
| TypeScript compilation (app + Functions, strict) | `npx tsc -b` | **Passed – 0 errors** |
| Pipeline unit + integration tests (Python) | `cd pipeline && python3 -m pytest -q tests` | **32/32 passed** |
| Frontend/shared + server unit tests (Vitest) | `npx vitest run` | **61/61 passed** (1.1.0) |
| Production build | `npm run build` | **Passed** |
| Functions compile with Cloudflare bundler | `npx wrangler pages functions build` | **Passed – "Compiled Worker successfully"** |
| Browser tests (Chrome, desktop/tablet/mobile, Functions live in `wrangler pages dev`) | `python3 tests/e2e/browser_test.py` | **66/66 passed** |
| Data pipeline run (live retrieval of all sources) | `python3 -m terrapulse_pipeline.build` | **25/25 datasets operational, 17/17 map layers tile-tested, 0 retrieval failures** |
| Dependency audit (production deps) | `npm audit --omit=dev` | **0 vulnerabilities** |
| Secret scan (keys, tokens, private keys) | grep patterns over the repository | **No secrets found** |
| Clean-room check: unzip release → `npm ci` → build → tests → Functions compile | fresh directory | **Passed** (initially failed on an undeclared `@types/node` dependency; fixed before release) |

## Live endpoint checks (wrangler pages dev, real upstream calls)

| Request | Result |
|---|---|
| `GET /api/live/co2` | 200 – NOAA Mauna Loa daily CO₂ returned |
| `GET /api/live/point-climate?lat=28.6&lon=77.2` | 200 – NASA POWER monthly T2M/precipitation 2023–2025 |
| `GET /api/live/air-quality?lat=28.6&lon=77.2` | 200 – CAMS PM2.5 79.6 µg/m³ at 2026-11-26T12:00 |
| `GET /api/live/fires?bbox=68,6,97,36&days=2` (no key) | 200 – `status: awaiting_credentials` |
| `GET /api/live/point-climate?lat=999&lon=0` | 400 – "Latitude must be between -90 and 90." |
| `GET /api/live/fires?bbox=1,2,3&days=2` | 400 – "Bounding box must be four numbers…" |
| `GET /api/status` | 200 – NOAA, POWER, CAMS, GIBS operational; FIRMS and AI awaiting credentials |
| `POST /api/assistant` (no AI binding) | 200 – retrieval answer, 2 countries detected, cited sources |
| `POST /api/assistant` `{"question":"x"}` | 400 – "Please ask a longer question." |
| `GET /explorer`, `/does-not-exist` (deep links / refresh) | 200 – SPA served |

## Browser tests

Base URL `http://127.0.0.1:8788` (wrangler pages dev serving `dist/` with Functions). Chrome headless, WebGL via SwiftShader.

| # | Check | Result | Detail |
|---|---|---|---|
| 1 | [desktop] / renders | PASS | 5.0s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 2 | [desktop] /explorer renders | PASS | 3.0s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 3 | [desktop] /atmosphere renders | PASS | 3.4s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 4 | [desktop] /forests renders | PASS | 2.6s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 5 | [desktop] /oceans renders | PASS | 2.4s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 6 | [desktop] /wildfires renders | PASS | 2.6s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 7 | [desktop] /climate renders | PASS | 1.7s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 8 | [desktop] /water renders | PASS | 3.5s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 9 | [desktop] /risk renders | PASS | 1.5s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 10 | [desktop] /history renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 11 | [desktop] /assistant renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 12 | [desktop] /data renders | PASS | 1.4s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 13 | [desktop] /methodology renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 14 | [desktop] /no-such-page renders | PASS | 0.7s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 15 | [tablet] / renders | PASS | 4.3s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 16 | [tablet] /explorer renders | PASS | 2.0s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 17 | [tablet] /atmosphere renders | PASS | 3.7s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 18 | [tablet] /forests renders | PASS | 2.5s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 19 | [tablet] /oceans renders | PASS | 2.4s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 20 | [tablet] /wildfires renders | PASS | 2.2s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 21 | [tablet] /climate renders | PASS | 1.7s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 22 | [tablet] /water renders | PASS | 3.7s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 23 | [tablet] /risk renders | PASS | 1.5s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 24 | [tablet] /history renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 25 | [tablet] /assistant renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 26 | [tablet] /data renders | PASS | 1.0s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 27 | [tablet] /methodology renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 28 | [tablet] /no-such-page renders | PASS | 0.6s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 29 | [mobile] / renders | PASS | 1.2s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 30 | [mobile] /explorer renders | PASS | 1.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 31 | [mobile] /atmosphere renders | PASS | 2.3s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 32 | [mobile] /forests renders | PASS | 2.1s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 33 | [mobile] /oceans renders | PASS | 2.1s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 34 | [mobile] /wildfires renders | PASS | 2.0s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 35 | [mobile] /climate renders | PASS | 1.6s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 36 | [mobile] /water renders | PASS | 2.7s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 37 | [mobile] /risk renders | PASS | 1.5s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 38 | [mobile] /history renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 39 | [mobile] /assistant renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 40 | [mobile] /data renders | PASS | 1.0s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 41 | [mobile] /methodology renders | PASS | 0.9s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 42 | [mobile] /no-such-page renders | PASS | 0.6s; h1=True; errors=[]; alerts=[]; overflow=0px |
| 43 | every primary navigation item opens a working page | PASS | 12 links; failures [] |
| 44 | overview: 9 indicator cards and WebGL globe | PASS | 9 indicator cards; globe ready |
| 45 | overview: live daily CO₂ from the Pages Function | PASS |  |
| 46 | explorer: toggling NDVI requests GIBS tiles | PASS | 13 NDVI tile requests |
| 47 | explorer: date range validation | PASS | warning shown=True, cleared=True |
| 48 | explorer: environmental hotspots overlay loads | PASS |  |
| 49 | explorer: map click returns NASA POWER climate and CAMS air quality | PASS |  |
| 50 | explorer: compare mode shows a second map | PASS |  |
| 51 | explorer: country search shows country indicators | PASS |  |
| 52 | atmosphere: indicator switching, charts and period selector | PASS | switched=True; 5 chart canvases |
| 53 | wildfires: FIRMS query honestly reports 'Awaiting credentials' without a key | PASS |  |
| 54 | climate: CMIP6 projections table rendered | PASS |  |
| 55 | risk: ranking, adjustable weights and explanation | PASS | 169 countries ranked; explanation=True |
| 56 | history: input validation and country analysis | PASS | reversed range rejected=True; country analysis=True |
| 57 | assistant: answers with labelled sections and cited sources | PASS |  |
| 58 | data observatory: datasets, live checks, layers and expandable validation | PASS | 42 table rows |
| 59 | no uncaught page errors during interactions | PASS | [] |
| 60 | API down: overview renders with CO₂ marked offline | PASS |  |
| 61 | API down: assistant falls back to in-browser retrieval | PASS |  |
| 62 | API down: data observatory explains live checks are unavailable | PASS |  |
| 63 | missing dataset: explorer shows an error with a retry button | PASS |  |
| 64 | empty search result explains missing small territories | PASS |  |
| 65 | API down: no uncaught errors | PASS | [] |
| 66 | performance: overview first contentful paint < 2.5 s (local) | PASS | FCP 192 ms, DOMContentLoaded 72 ms, same-origin transfer 1002 KiB |

## Vitest (TypeScript) – individual tests

- ✓ tests/app/snapshots.test.ts > data snapshots consumed by the UI > every snapshot source is operational and validated 3ms
- ✓ tests/app/snapshots.test.ts > data snapshots consumed by the UI > indicator files are well-formed and joinable to the map 378ms
- ✓ tests/app/snapshots.test.ts > data snapshots consumed by the UI > map layers have tile templates with the placeholders MapLibre needs 2ms
- ✓ tests/app/snapshots.test.ts > data snapshots consumed by the UI > colour stops are strictly increasing, and diverging stops are symmetric 2ms
- ✓ tests/server/assistant.test.ts > research assistant > answers from retrieval only when no AI binding exists 61ms
- ✓ tests/server/assistant.test.ts > research assistant > uses the AI answer when it is valid and passes evidence in the prompt 15ms
- ✓ tests/server/assistant.test.ts > research assistant > falls back when the AI cites evidence that does not exist 5ms
- ✓ tests/server/assistant.test.ts > research assistant > falls back when the AI throws 4ms
- ✓ tests/server/assistant.test.ts > research assistant > rejects invalid questions before doing any work 3ms
- ✓ tests/server/assistant.test.ts > research assistant > answer validation and prompt formatting 0ms
- ✓ tests/server/assistant.test.ts > live status checks > reports each integration from real probe outcomes 19ms
- ✓ tests/server/live.test.ts > upstream fetching > retries once on 503 then succeeds 23ms
- ✓ tests/server/live.test.ts > upstream fetching > does not retry 404 and reports the upstream name 2ms
- ✓ tests/server/live.test.ts > upstream fetching > times out slow upstreams 21ms
- ✓ tests/server/live.test.ts > upstream fetching > maps errors to safe HTTP responses 5ms
- ✓ tests/server/live.test.ts > upstream fetching > rate limiter blocks bursts and refills over time 0ms
- ✓ tests/server/live.test.ts > upstream fetching > cache wrapper passes through when the Cache API is absent 2ms
- ✓ tests/server/live.test.ts > NOAA daily CO₂ > parses and drops missing values 1ms
- ✓ tests/server/live.test.ts > NOAA daily CO₂ > returns latest value with attribution 1ms
- ✓ tests/server/live.test.ts > NOAA daily CO₂ > fails on an empty file 1ms
- ✓ tests/server/live.test.ts > NASA POWER point climate > parses monthly and annual values, dropping fill values, and builds the right URL 1ms
- ✓ tests/server/live.test.ts > NASA POWER point climate > validates coordinates before any upstream call 1ms
- ✓ tests/server/live.test.ts > CAMS air quality > maps variables and marks missing values as null 1ms
- ✓ tests/server/live.test.ts > NASA FIRMS > validates bounding boxes 1ms
- ✓ tests/server/live.test.ts > NASA FIRMS > parses detections, drops invalid coordinates and aggregates 1ms
- ✓ tests/server/live.test.ts > NASA FIRMS > reports awaiting_credentials without calling FIRMS when no key is configured 0ms
- ✓ tests/server/live.test.ts > NASA FIRMS > queries FIRMS with the key and caps days at 5 1ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > tokenises, removes stop words and light-stems plurals 3ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > BM25 ranks the methane explainer first for a methane question 7ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > detects countries by name and alias, preferring the longest match 1ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > builds source-attributed country fact sheets from real snapshots 2ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > retrieves a balanced core set for general country comparisons 15ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > fallback answer separates data and explanations and cites every item 0ms
- ✓ tests/app/retrieval.test.ts > assistant retrieval > every knowledge note has a reference URL 0ms
- ✓ tests/app/timeseries.test.ts > time-series engine > matches the Python/SciPy implementation on NASA GISTEMP 1975–2024 3ms
- ✓ tests/app/timeseries.test.ts > time-series engine > t distribution helpers agree with SciPy 2ms
- ✓ tests/app/timeseries.test.ts > time-series engine > Welch period comparison agrees with scipy.stats.ttest_ind(equal_var=False) 1ms
- ✓ tests/app/timeseries.test.ts > time-series engine > rejects degenerate trend input 0ms
- ✓ tests/app/timeseries.test.ts > time-series engine > computes centred moving averages with null edges and gaps 1ms
- ✓ tests/app/timeseries.test.ts > time-series engine > re-baselines anomalies and fails clearly for an empty baseline 0ms
- ✓ tests/app/timeseries.test.ts > time-series engine > annual means, year-over-year and range filtering 0ms
- ✓ tests/app/timeseries.test.ts > time-series engine > decimal-time conversion handles all snapshot formats 0ms
- ✓ tests/app/timeseries.test.ts > time-series engine > Pettitt test locates a step change and ignores noise-free constants 1ms
- ✓ tests/app/risk.test.ts > environmental pressure index > percentile ranks handle ties and single values 2ms
- ✓ tests/app/risk.test.ts > environmental pressure index > ranks the high-pressure country above the low one and orients 'lower is worse' indicators 2ms
- ✓ tests/app/risk.test.ts > environmental pressure index > withholds a score when too few indicators are available and reports coverage 1ms
- ✓ tests/app/risk.test.ts > environmental pressure index > contributions sum to the score and zero weights exclude an indicator 1ms
- ✓ tests/app/risk.test.ts > environmental pressure index > normalises hectare totals by land area 0ms
- ✓ tests/app/risk.test.ts > environmental pressure index > explanations state that scores are relative 1ms
- ✓ tests/app/validation.test.ts > input validation > coordinates 2ms
- ✓ tests/app/validation.test.ts > input validation > dates: format, real calendar days and range bounds 1ms
- ✓ tests/app/validation.test.ts > input validation > year ranges reject reversed and out-of-bounds input 0ms
- ✓ tests/app/validation.test.ts > input validation > ISO codes, day ranges and questions 0ms

## Pytest (pipeline) – individual tests

- tests/test_pipeline.py::test_to_float_handles_sentinels — PASSED
- tests/test_pipeline.py::test_country_codes_exclude_aggregates — PASSED
- tests/test_pipeline.py::test_time_to_decimal_formats — PASSED
- tests/test_pipeline.py::test_coordinates_and_dedupe — PASSED
- tests/test_pipeline.py::test_parse_gistemp_global — PASSED
- tests/test_pipeline.py::test_parse_noaa_cag_annual_requires_full_year — PASSED
- tests/test_pipeline.py::test_parse_gml_missing_values — PASSED
- tests/test_pipeline.py::test_parse_owid_country_splits_world — PASSED
- tests/test_pipeline.py::test_parse_worldbank_filters_aggregates — PASSED
- tests/test_pipeline.py::test_parse_sea_ice_drops_missing — PASSED
- tests/test_pipeline.py::test_check_series_flags_implausible_and_duplicates — PASSED
- tests/test_pipeline.py::test_check_series_future_dates_detected — PASSED
- tests/test_pipeline.py::test_empty_dataset_fails_validation — PASSED
- tests/test_pipeline.py::test_country_table_checks — PASSED
- tests/test_pipeline.py::test_cross_source_consistency — PASSED
- tests/test_pipeline.py::test_ols_trend_matches_scipy_without_autocorrelation — PASSED
- tests/test_pipeline.py::test_ols_trend_autocorrelation_widens_interval — PASSED
- tests/test_pipeline.py::test_t_distribution_helpers — PASSED
- tests/test_pipeline.py::test_moving_average_and_anomaly — PASSED
- tests/test_pipeline.py::test_iso3_fallback_for_minus_99 — PASSED
- tests/test_pipeline.py::test_build_countries_simplifies_and_indexes — PASSED
- tests/test_pipeline.py::test_regional_aggregation_methods — PASSED
- tests/test_pipeline.py::test_parse_gibs_capabilities — PASSED
- tests/test_pipeline.py::test_fetcher_retries_then_succeeds — PASSED
- tests/test_pipeline.py::test_fetcher_records_failure_and_uses_stale_cache — PASSED
- tests/test_pipeline.py::test_fetcher_rejects_empty_body — PASSED
- tests/test_pipeline.py::TestBuiltSnapshots::test_catalog_sources_have_required_metadata — PASSED
- tests/test_pipeline.py::TestBuiltSnapshots::test_every_series_file_is_valid — PASSED
- tests/test_pipeline.py::TestBuiltSnapshots::test_indicator_country_codes_exist_in_geometry_or_worldbank — PASSED
- tests/test_pipeline.py::TestBuiltSnapshots::test_known_scientific_values — PASSED
- tests/test_pipeline.py::TestBuiltSnapshots::test_layers_tested — PASSED
- tests/test_pipeline.py::TestBuiltSnapshots::test_projection_scenarios_ordered — PASSED

## Production bundle (largest chunks)

```
dist/assets/MapView-qvkd0SPb.css                                     71.33 kB │ gzip:  10.25 kB
dist/assets/index-CWS-54R-.js                                       275.56 kB │ gzip:  88.29 kB
dist/assets/Chart-CQjgqAOV.js                                       648.93 kB │ gzip: 215.72 kB
dist/assets/MapView-v3CUkcJA.js                                   1,066.36 kB │ gzip: 294.58 kB
```

## Reference link check

HTTP status of every reference/origin URL cited in the app (403/406 = site blocks automated clients; these pages were confirmed reachable through a browser-based fetch where noted). Two broken links (404) found in this check were replaced before release.

```
200 https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels
403 https://climateknowledgeportal.worldbank.org/
200 https://data.giss.nasa.gov/gistemp/
000 https://data.giss.nasa.gov/gistemp/faq/
403 https://data.worldbank.org/indicator/AG.LND.FRST.ZS
403 https://data.worldbank.org/indicator/AG.LND.TOTL.K2
403 https://data.worldbank.org/indicator/ER.H2O.FWST.ZS
403 https://data.worldbank.org/indicator/ER.H2O.INTR.PC
200 https://earthobservatory.nasa.gov/features/MeasuringVegetation
200 https://globalcarbonbudget.org/
200 https://gml.noaa.gov/ccgg/trends/
200 https://gml.noaa.gov/ccgg/trends/global.html
200 https://gml.noaa.gov/ccgg/trends_ch4/
200 https://gml.noaa.gov/ccgg/trends_n2o/
200 https://gwis.jrc.ec.europa.eu/
200 https://hahana.soest.hawaii.edu/hot/
200 https://library.wmo.int/idurl/4/55169
200 https://nsidc.org/data/g02135
000 https://podaac.jpl.nasa.gov/MEaSUREs-MUR
404 https://sentinels.copernicus.eu/web/sentinel/missions/sentinel-5p
200 https://sites.wustl.edu/acag/datasets/surface-pm2-5/
200 https://www.climate.gov/news-features/understanding-climate/climate-change-global-sea-level
200 https://www.earthdata.nasa.gov/data/tools/firms/faq
200 https://www.emdat.be/
404 https://www.fao.org/sustainable-development-goals-data-portal/data/indicators/642-level-of-water-stress/en
200 https://www.globalforestwatch.org/
403 https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-11/
403 https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-3/
403 https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/
406 https://www.naturalearthdata.com/
200 https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/
200 https://www.who.int/publications/i/item/9789240034228
```

## Not executed

- Real NASA FIRMS requests (no MAP_KEY; host unreachable from the sandbox) – covered by mocked unit tests.
- Real Workers AI inference (no Cloudflare account) – covered by mocked unit tests and retrieval-only end-to-end tests.
- Tests on physical mobile devices and on a deployed `pages.dev` URL.

## 1.1.0 re-run (28 Nov 2026) – Gemini research assistant

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc -b` | passed |
| Vitest | `npx vitest run` | **61/61 passed** (7 old AI tests replaced by 13 provider-chain tests, plus 1 AI status test) |
| Pipeline pytest | `cd pipeline && python3 -m pytest -q tests` | **32/32 passed** |
| Production build | `npm run build` | passed |
| Functions HTTP checks, `wrangler pages dev` with an **invalid** `GEMINI_API_KEY` in `.dev.vars` (real request to Google) | ad-hoc script | **12/12 passed**: status reports Gemini configured, without the key; 405/400 validation; a valid question returns 200 with citations in retrieval mode; notice reads "Google Gemini unavailable (HTTP 400: the Gemini API key was rejected)"; key never in responses; security headers; rate limit 429 |
| Functions without any AI provider | curl | status `awaiting_credentials`; assistant notice "No AI provider is configured…" |
| Browser suite (Chrome) | `python3 tests/e2e/browser_test.py http://127.0.0.1:8789` | **66/66 passed** |
| Assistant UI with a mocked Workers AI fallback answer | Playwright | fallback notice, "Cloudflare Workers AI · model" label, `[1, 2]` and `[2-3]` rendered as links, "What is sent to Google" note, Methodology privacy card |

Wrangler was run with `wrangler.toml` moved aside, because the `[ai]` binding needs a Cloudflare login. The Workers AI fallback was therefore tested only with mocks.

**Not executed:** a successful Gemini answer with a real key (none available), real Workers AI inference, and the deployed `pages.dev` URL.

