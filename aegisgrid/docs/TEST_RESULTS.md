# Test results

Every row below was **executed** on 2026-11-26 by `scripts/verify_release.sh` on **Node v22.22.2** (the lowest supported version), npm 10.9.9, Python 3.13, Linux, Google Chrome headless with software (SwiftShader) WebGL. The raw output of each command is in `test-results/logs/`; the exit codes are in `test-results/verification-summary.txt`.

| # | Exact command | Result | Count |
|---|---|---|---|
| 1 | `npm ci` (after deleting `node_modules`) | ✅ exit 0 | 242 packages added |
| 2 | `npm audit` | ✅ exit 0 | 0 vulnerabilities |
| 3 | `npm ls` | ✅ exit 0 | no missing or invalid packages |
| 4 | `npx tsc -b` | ✅ exit 0 | 0 errors (app, tests, Functions; strict) |
| 5 | `npx vitest run` | ✅ exit 0 | **107 / 107** tests, 12 files, no console warnings |
| 6 | `cd pipeline && python3 -m pytest -q` | ✅ exit 0 | **38 / 38** tests |
| 7 | `npm run build` | ✅ exit 0 | 16 routes; chunks listed in RELEASE_AUDIT.md |
| 8 | `python3 tests/e2e/functions_check.py http://127.0.0.1:8790` (real HTTP against `wrangler pages dev dist`, no AI binding) | ✅ exit 0 | **35 / 35** |
| 9 | `python3 tests/e2e/browser_test.py http://127.0.0.1:8790` | ✅ exit 0 | **69 / 69** |
| 10 | `python3 tests/e2e/independent_checks.py http://127.0.0.1:8790` | ✅ exit 0 | **27 / 27** |
| 11 | `python3 tests/e2e/perf_check.py http://127.0.0.1:8790` | ✅ exit 0 | 15 routes, 0 budget failures |

Run separately (not part of the script):

| Command | Result |
|---|---|
| `pip-audit -r pipeline/requirements.txt` | ✅ No known vulnerabilities found |
| `npx wrangler pages functions build --outdir /tmp/fn` | ✅ compiled (about 53 KB) |
| `npm ci` with Node 20.19.0 | ❌ refused (`EBADENGINE`), as intended by the new engine range |
| `npx vitest run tests/app/components.test.tsx` and `npx wrangler --version` on Node 20.19.0 | ❌ the jsdom worker fails to start; Wrangler refuses to run (evidence for the engine change) |

## Vitest by file

| File | Tests |
|---|---|
| tests/app/stats.test.ts | 13 |
| tests/app/timeseries.test.ts | 9 |
| tests/app/access.test.ts | 6 |
| tests/app/correlation.test.ts | 4 |
| tests/app/report.test.ts | 8 |
| tests/app/retrieval.test.ts | 7 |
| tests/app/validation.test.ts | 11 |
| tests/app/snapshots.test.ts | 7 |
| tests/app/geo.test.ts | 3 |
| tests/app/components.test.tsx | 11 |
| tests/server/assistant.test.ts | 15 |
| tests/server/live.test.ts | 15 |

## Pytest by file

| File | Tests |
|---|---|
| pipeline/tests/test_pipeline.py | 17 (normalisation, validation, classification, fetcher retry/cache, registry, built-snapshot integrity, legacy country codes) |
| pipeline/tests/test_released_data.py | 21 (independent audit of the shipped data; see below) |

## Browser regression (69)

- **51 route renders**: 17 routes × desktop 1440×900, tablet 820×1180, mobile 390×844. Each checks for an H1, no console errors, no error alerts and no horizontal overflow.
- **17 interaction checks**: all navigation links; globe and night-light tiles; Atlas filter, layer and choropleth; keyboard country search; Water year slider and CSV; Projects filters and live World Bank search; country comparison; Index weights; Correlation presets and CSV; History annotations; Report PDF and CSV; report → assistant; assistant answer; browser-side fallback; failed-load retry; Data Observatory live comparison; no uncaught page errors.
- **1 header check**: CSP, nosniff, frame, referrer and permissions policy.

## Independent checks (27)

| Area | What was verified against separate code or files |
|---|---|
| Accessibility Index (5) | Default weights: 196 scored / 21 insufficient countries, every score, coverage, component value and year equals a Python recomputation. Changed weights, reference year 2020, data age 3, minimum 5 indicators: 184 scored / 33 insufficient, all equal. Zero-weighted indicators are excluded; too few indicators gives "insufficient", never 0. Explanations present. |
| Correlation Lab (5) | n = 198, Pearson r 0.7352, Spearman ρ 0.7772, slope 32.2802, R² 0.5405 equal SciPy; residuals, standardised residuals, Cook's D and the 15 outlier flags equal an independent NumPy computation; all 198 pairs and the log₁₀ transform trace to the raw indicator files; chart renders. |
| Report Studio (4) | PDF: 4 pages, 5 chart images, sources, limitations and observations present, no `NaN`/`undefined`, Kenya's 77.0 % (2024) matches raw data. CSV: documented 12 columns, only the 3 requested countries, sources and dates on every row, numbers parse, Kenya value equals raw data. |
| Exports (1) | No exported cell contains an apostrophe-prefixed negative number (regression test for a bug fixed in this release). |
| Atlas (4) | Filter counts equal the raw plant file exactly (21,338 / 1,618 / 865 / 248). A real plant symbol (Santo Antônio, 3,568 MW) located in a screenshot, clicked, and its inspector attributes match the raw data. Zoom-to-Kenya then click opens the country inspector. Choropleth legend appears. |
| Modules (9) | Energy, Transport, Water and Digital ranking CSVs equal the raw World Bank / OWID values; power-plant fleet totals, per-fuel capacity, largest plants and the India filter equal the raw plant file; the generation-mix unit toggle redraws from non-negative raw TWh; the Transport airports-per-country table equals counts from the raw airport file; the Digital cable count matches the raw file and focusing a country lists its real partners; country-profile and history CSVs equal the raw indicator files. |
| Security (1) | 4 script/HTML payloads × 6 inputs and URL parameters: no dialogs, no page errors, no injected nodes. |

## Data audit (`test_released_data.py`, 21)

Catalogue schema, licences, `https` source URLs, collection dates not in the future, limitations present; excluded sources documented; no sample or synthetic data; every indicator file's schema, units, source reference, strictly increasing years, finite values, declared year range equal to actual; plausible ranges (percentages 0–100, LPI 1–5, population > 0); zeros not used for missing values; point layers (valid coordinates, no (0, 0), unique IDs, named features); line layers; the 21,338-plant file (unique IDs, valid coordinates, 0 < MW < 30,000, commissioning year ≤ 2021, plants inside their country's bounding box); country polygons versus the country index; projects (unique IDs, dates, categories, legacy country codes); cables.

## Defects found by this release's testing and fixed

| Defect | How found | Fix |
|---|---|---|
| **Negative numbers in CSV exports were written as `'-52.5`** (text, not numbers) by the formula-injection guard | Opening the exported correlation CSV | Guard now spares plain negative numbers; unit test and an export regression check added |
| **39 World Bank projects had no country** (Serbia 12, DR Congo 14, Yemen 8, Timor-Leste 3, West Bank & Gaza 2) because the API uses legacy codes (YF, ZR, RY, TP, GZ) | Independent data audit | Documented code map in the pipeline; data rebuilt from the warm cache, only those 39 records changed; validation records unmapped codes; regression tests |
| Atlas offered "Open country profile →" for 7 territories that have a polygon but no profile (Taiwan, Kosovo, Western Sahara, Somaliland, Northern Cyprus, Falkland Islands, French Southern Territories) | Data audit | Link only shown when a profile exists; polygon name shown |
| Assistant's refusal of attack and vulnerability questions depended on the AI model following its prompt | Security review | Deterministic scope guard before retrieval or any AI call (server and browser fallback); tests |
| jsdom printed "Not implemented: navigation" during the Report CSV test | Test output review | The test now stubs the download click and asserts the file name |
| `engines.node` said `>=20`, but the lockfile needs Node 22 (jsdom 31 `^22.22.2`, Wrangler `>=22.12`, undici `>=22.19`) | Dependency review | `>=22.22.2 <23`, `.nvmrc`, `.node-version`, `engine-strict` |

## Functions over HTTP (35)

`tests/e2e/functions_check.py` calls the real Pages Functions through `wrangler pages dev`: status endpoint (2), assistant fallback, headers, scope-guard refusal, validation, 4xx, rate-limit and per-client cases (11), `wb-indicator` (10) and `projects` (6) validation, normalised output, rate limits and safe 502, no stack traces or paths in errors (3), static data, SPA fallback and security headers (3). The Workers AI branch is not reachable offline and is covered by the simulated-binding handler tests in `tests/server/assistant.test.ts`.

Machine-readable output: [e2e-report.json](e2e-report.json) and, in `test-results/`, `independent-report.json`, `functions-report.json`, `perf-report.json`.
