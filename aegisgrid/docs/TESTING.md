# Testing

Run everything, in order, with one command (stops at the first failure and writes `test-results/logs/`):

```bash
bash scripts/verify_release.sh        # needs Node >=22.22.2 <23, Python 3.11+, Chrome, poppler-utils, `pip install playwright`
```

| Suite | Command | What it covers |
|---|---|---|
| Clean install | `npm ci` | Lockfile complete and consistent with `package.json`; engines enforced (`.npmrc` sets `engine-strict`) |
| Dependency audit | `npm audit` (and `pip-audit -r pipeline/requirements.txt`) | Known vulnerabilities |
| Dependency tree | `npm ls` | No missing or invalid packages |
| TypeScript compile | `npx tsc -b` | App, tests and Functions (strict) |
| ESLint | not configured | The project has no ESLint configuration; `tsc` strict mode is the static check |
| Unit + component + server | `npx vitest run` | See below |
| Pipeline + shipped data | `cd pipeline && python3 -m pytest -q` | Normalisation, validation, fetcher, registry, **and an independent audit of every released data file** |
| Production build | `npm run build` | `tsc -b` + Vite build of all 16 routes |
| Functions build | `npx wrangler pages functions build --outdir /tmp/fn` | Compiles `functions/` as Cloudflare would |
| Functions over HTTP | `python3 tests/e2e/functions_check.py http://127.0.0.1:8790` | 35 checks of every Function: validation, status codes, rate limits, headers, no error leakage |
| Browser regression | `python3 tests/e2e/browser_test.py http://127.0.0.1:8790` | 17 routes × desktop, tablet and mobile, plus interaction and security checks |
| Independent checks | `python3 tests/e2e/independent_checks.py http://127.0.0.1:8790` | Drives the UI, then verifies numbers and exported files with separate Python code (SciPy, NumPy, poppler) |
| Loading budgets | `python3 tests/e2e/perf_check.py http://127.0.0.1:8790` | Bytes per route, lazy-loading of PDF and map libraries |

The browser suites need `npx wrangler pages dev dist --port 8790 --compatibility-date 2026-11-01` running (move `wrangler.toml` aside first; the AI binding cannot be emulated offline). `scripts/verify_release.sh` does this for you.

## Independent checks (`tests/e2e/independent_checks.py`)

These share no code with the application, so a bug in the TypeScript cannot hide itself:

- **Accessibility Index**: exports the index CSV with default weights and with changed weights, reference year, data age and minimum-indicator rules, then recomputes every country's score, coverage, component year and normalised value from the raw indicator JSON. Checks that missing values stay blank (never zero), that too-few indicators gives "insufficient", and that ranks follow scores.
- **Correlation Lab**: rebuilds the country pairs, the log transform and the window / age / year-gap rules from the raw indicator files named in the export header, then compares n, Pearson r, Spearman ρ, OLS slope, intercept, R², residuals, Cook's distance and outlier flags with SciPy/NumPy.
- **Report Studio**: opens the exported PDF with `pdftotext`/`pdfimages` (page count, text, sources, limitations, chart images, no `NaN`/`undefined`, a printed figure equals the raw value) and parses the exported CSV (columns, countries, sources, numbers, spot value against raw data).
- **Atlas**: fuel and capacity filters must give exactly the counts found in the raw plant file; a real plant symbol is located by differencing screenshots with the layer on and off, clicked, and the inspector's attributes are looked up in the raw data; zooming to a country and clicking it opens its inspector.
- **Energy, Transport, Water, Digital and profiles**: ranking CSVs, plant fleet totals, airports table, mix chart and cable partners are compared with the raw files (27 checks in total).
- **Security probes**: script and HTML payloads typed into the assistant and passed in URL parameters of six pages must never execute or be rendered as markup.

## Vitest files

- `tests/app/stats.test.ts`: Pearson, Spearman, OLS, studentised residuals, leverage and Cook's D compared with SciPy/NumPy reference values to 7–12 decimals. Also covers CSV escaping, the formula-injection guard and that negative numbers stay numeric.
- `tests/app/timeseries.test.ts`: TypeScript trend engine compared with the Python pipeline on real World Bank data. Also covers t-distribution, moving average, Pettitt and Welch.
- `tests/app/access.test.ts`: index arithmetic, that missing values are excluded rather than scored as zero, the minimum-indicator rule, weights and confidence.
- `tests/app/correlation.test.ts`: pairing rules (missing values, year gap, log of values ≤0), minimum n and outlier flagging.
- `tests/app/report.test.ts`: report cells, observations, sources and methodology, aggregates, validation, CSV rows, digest, PDF glyph mapping and PDF generation.
- `tests/app/retrieval.test.ts`: tokeniser, country detection (WB names and aliases), BM25, cited fallback answers, report context, and client/server indicator parity.
- `tests/app/validation.test.ts`: all input validators, including WDI codes, country lists, search terms and report context, and the assistant's scope guard (server and browser fallback).
- `tests/app/snapshots.test.ts`: data validation of every published file, covering status, licence, dates, sort order, ranges, coordinates, project IDs and URLs, Pages 25 MiB file limit, and that the UI references only existing indicators.
- `tests/app/geo.test.ts`: great-circle arcs across the antimeridian and schematic link building.
- `tests/app/components.test.tsx` (jsdom):
  - CountryPicker keyboard use and the maximum-selection limit.
  - Segmented radio group, SourceLine, Legend.
  - Popup XSS safety.
  - Report Studio end to end against real data, including CSV export and the validation error.
  - Assistant offline fallback and 429 surfacing.
  - Access page render and weight change.
- `tests/server/assistant.test.ts`:
  - Retrieval-only mode, the valid-AI path and the evidence prompt.
  - AI configured and unconfigured through the real HTTP handler (binding, `AI_MODEL`, AI failure → retrieval, no error or secret leakage).
  - The scope guard refuses attack and vulnerability questions before retrieval or any AI call.
  - Fallback on invalid citation, exception and timeout.
  - Report context, Workers AI response shapes, the refusal instruction.
  - Endpoint validation, rate limit (429) and no leaking of internal errors.
- `tests/server/live.test.ts`:
  - Upstream retry and timeout, error mapping, token bucket, cache wrapper.
  - WB and project normalisers, including URL sanitising.
  - Endpoint validation before any upstream call; upstream down → 502; query encoding and rate limiting; status endpoint not leaking binding values.
  - Repository-wide secret scan; no `import.meta.env` secrets in the frontend.

## What is not automated

- **Real Workers AI responses.** No AI binding is available offline. The AI path is tested with mocks. Verify after deploying by asking a question and checking the badge reads "AI summary of retrieved records".
- **Clicking map features on layers other than power plants and countries.** Airport, dam, port, cable and rail inspectors share the same click handler and popup builder (unit-tested) but are not each clicked in a browser.
- **Mobile touch gestures and real GPUs.** Mobile is tested by viewport size in desktop Chrome with software WebGL, not on a device.
- **Visual regression, screen-reader and Lighthouse audits.** The screenshots in `test-results/screens` were reviewed by eye.
