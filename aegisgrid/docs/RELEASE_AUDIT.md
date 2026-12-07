# AegisGrid Release Audit (v1.0.1 hardening, 26 Nov 2026)

**Release type:** source + deployment ZIP for Cloudflare Pages. **Not published.** The project owner deploys by hand (see §12).

**Verdict.** Every check that can run offline was run on the lowest supported Node (22.22.2) and passed. Three things could not be run here and are listed in §11: the real Workers AI model, a GPU or touch device, and a live Cloudflare deployment. The release is deployment-ready, but this audit does not claim production readiness for those three.

**How to read the evidence.** "Executed" means the command was run in this session and its exit code and output are saved in `test-results/logs/` (summary: `test-results/verification-summary.txt`). "Not executed" means it could not be run here, and no result is claimed. Screenshots were used only to look at pages and to locate map symbols; they are never counted as test results.

Environment: Node v22.22.2, npm 10.9.9, Python 3.13, Linux, Google Chrome headless with software WebGL (SwiftShader), `wrangler pages dev` as the local Pages runtime. All commands were run from the repository root.

---

## 1. Changes made

Existing pages, design and features were preserved. No page was redesigned and no feature was removed. No login, registration or paid dependency was added. No dependency was upgraded.

| Area | Change | Why |
|---|---|---|
| Node support | `engines.node` is now `>=22.22.2 <23`; added `.nvmrc`, `.node-version` (`22.22.2`) and `.npmrc` (`engine-strict=true`). `package-lock.json` changed only in its root `engines` field. | The old range (`>=20`) was wrong. The locked dependencies need Node 22 (see §2). |
| Bug: CSV export | `toCsv` (`src/lib/shared/stats.ts`) prefixed plain negative numbers with `'`, so they exported as text (`'-52.5`). The formula-injection guard now spares plain negative numbers and still guards `=`, `+`, `@`, `-text`, tab and CR. | Found by opening an exported correlation CSV. |
| Bug: project countries | 39 World Bank projects had no country (Serbia 12, DR Congo 14, Yemen 8, Timor-Leste 3, West Bank & Gaza 2): the projects API uses legacy codes (YF, ZR, RY, TP, GZ). A documented code map was added to `pipeline/aegis_pipeline/build.py`; unmapped codes are counted and reported in validation. `public/data/projects.json`, `catalog.json`, `validation-report.json` and `docs/DATA_SOURCES.md` were regenerated from the warm cache. Only those 39 `iso3` values changed. | Found by the independent data audit. |
| Atlas inspector | "Open country profile →" is shown only when a profile exists. Seven drawn territories without indicator data (Taiwan, Kosovo, Western Sahara, Somaliland, Northern Cyprus, Falkland Islands, French Southern Territories) now show their polygon name and a note instead of a dead link. | Found by the data audit. |
| Assistant safety | Added a deterministic scope guard (`isOperationalMisuse`, `SCOPE_REFUSAL` in `src/lib/shared/validation.ts`). It runs in `server/assistant.ts` and in the browser fallback (`src/lib/assistantClient.ts`) before any retrieval or AI call. | Refusing attack and vulnerability questions used to depend on the model following its prompt. |
| Tests added | Vitest: new tests for the scope guard, CSV negatives, the download file name and the assistant HTTP handler (final total 107). Pytest: `test_released_data.py` (21 tests) and one legacy-code test. New Python suites `tests/e2e/functions_check.py` (35), `tests/e2e/independent_checks.py` (27) and `tests/e2e/perf_check.py`. No test was deleted or weakened. | Spec: verify everything that matters. |
| Test corrections | Several of my own new data tests had wrong expectations and were corrected against the data (validation status "warnings", the "urban" category, pre-2005 internet-use zeros, clean-cooking zeros, projects with null `iso3` or approval date, wording for dams and cables). These were wrong expectations in new tests, not weakened assertions in existing ones. | Honest test design. |
| Scripts | `package.json` scripts: `test:data`, `test:e2e`, `verify`. `scripts/verify_release.sh` runs the full sequence with one log per step. | Reproducible verification. |
| Docs | Updated README, API, DEPLOYMENT, ENVIRONMENT, KNOWN_LIMITATIONS, TESTING, TEST_RESULTS; rewrote this audit. | Documentation matches reality. |

## 2. Node compatibility

The strictest bounds in the locked dependency tree:

| Package | Requires |
|---|---|
| jsdom 31 (Vitest environment) | `^22.22.2` (also 24+; not 23) |
| undici 8 | `>=22.19` |
| Wrangler 4 | `>=22.12` |
| Vitest 5 | `^22.12` |
| Vite 8 | `>=22.12` |

Resulting range: **`>=22.22.2 <23`**. Node 24 is not claimed because this release was not tested on it.

| Check | Result |
|---|---|
| Whole verification suite on Node 22.22.2 (the floor) | ✅ executed, all steps exit 0 (§3 to §10) |
| `npm ci` on Node 20.19.0 | ❌ refused with `EBADENGINE`, as intended |
| `npx vitest run tests/app/components.test.tsx` on Node 20.19.0 | ❌ the jsdom worker fails to start (evidence that the old range was wrong) |
| `npx wrangler --version` on Node 20.19.0 | ❌ Wrangler refuses to run |
| Other Node 22.x minors (22.23+), Node 24 | **Not executed** |
| Git-connected Cloudflare Pages build | **Not executed.** Pages reads `.node-version`/`.nvmrc`; only direct upload was verified. |

## 3. Clean install

| Command | Result | Detail |
|---|---|---|
| `npm ci` (after deleting `node_modules`) | ✅ exit 0 | 242 packages added, 249 audited. One `npm warn deprecated node-domexception@1.0.0` (a transitive dependency; a warning, not an error). |
| `npm ls` | ✅ exit 0 | no missing or invalid packages |
| `pip install -r pipeline/requirements.txt` | Not re-run from an empty environment; Python packages were already installed. The Python tests in §6 ran against them. |

## 4. TypeScript

| Command | Result | Detail |
|---|---|---|
| `npx tsc -b` | ✅ exit 0 | 0 errors. Strict mode across the app, tests and Functions projects. |

ESLint is not configured in this project; no lint result exists.

## 5. JavaScript tests

| Command | Result | Count |
|---|---|---|
| `npx vitest run` | ✅ exit 0 | **107 / 107** passed, 12 files, no console warnings |

Per file: stats 13, timeseries 9, access 6, correlation 4, report 8, retrieval 7, validation 11, snapshots 7, geo 3, components 11, server/assistant 15, server/live 15. Remaining errors: none.

## 6. Python tests

| Command | Result | Count |
|---|---|---|
| `cd pipeline && python3 -m pytest -q` | ✅ exit 0 | **38 / 38** passed (`test_pipeline.py` 17, `test_released_data.py` 21) |
| `pip-audit -r pipeline/requirements.txt` | ✅ | No known vulnerabilities found |

## 7. Build

| Command | Result | Detail |
|---|---|---|
| `npm run build` | ✅ exit 0 | `dist/` is 17 MB; `public/data` is 14 MB. Largest files are below the Pages 25 MiB per-file limit (checked by a Vitest test). Entry chunk 278 kB (89 kB gzip); PDF libraries load only on export. |
| `npx wrangler pages functions build --outdir /tmp/fn` | ✅ | Functions compile to about 53 KB |

## 8. Functions tests

All run with `wrangler pages dev dist` (no AI binding; offline emulation is not possible).

| Command | Result | Count |
|---|---|---|
| `python3 tests/e2e/functions_check.py http://127.0.0.1:8790` | ✅ exit 0 | **35 / 35** |
| `npx vitest run tests/server` (part of §5) | ✅ | 30 tests (assistant 15, live 15) |

Covered over real HTTP: `/api/status` shape and absence of secrets; `/api/assistant` fallback with citations, fixed refusal for attack and vulnerability questions, wrong content type (400), malformed JSON (400), body over 8 KB (413), too-short question (400), bad report context (400), GET (405), rate limit (10 requests then 429 with `retry-after`), per-client buckets; `/api/live/wb-indicator` and `/api/live/projects`: missing, injected, traversal, over-long and out-of-range inputs rejected before any upstream call, method checks, rate limits, markup stripped from search terms, and an upstream refusal turned into a safe JSON 502; no stack traces, file paths or secrets in any error body; static data headers; SPA fallback; security headers.

**Not executed:** the real Workers AI call. The configured-AI branch is tested only with a simulated binding through the real HTTP handler (success, custom `AI_MODEL`, failure → retrieval, timeout, invalid citations, no secret echo).

## 9. Security audit

| Check | Result |
|---|---|
| `npm audit` | ✅ exit 0, 0 vulnerabilities |
| `pip-audit` | ✅ none found |
| Secret scan (Vitest, repo-wide) and no `import.meta.env` secrets in the frontend | ✅ |
| Security headers (CSP `script-src 'self'`, nosniff, frame DENY, referrer, permissions policy, HSTS, COOP) | ✅ checked over HTTP and in the browser |
| XSS probes: 4 payloads × 6 inputs and URL parameters | ✅ no dialogs, page errors or injected nodes |
| Input validation and error leakage on all Functions | ✅ §8 |
| Rate limiting | ✅ per isolate and best effort; **hard limits need a Cloudflare WAF rule** (§12) |
| Operational-misuse scope guard | ✅ unit tests plus HTTP test |
| Upstream hosts fixed (`api.worldbank.org`, `search.worldbank.org`); no user-chosen host | ✅ code review and tests |
| CSV formula-injection guard | ✅ tests; negative numbers stay numeric |
| Penetration test, WAF behaviour on Cloudflare, real-deployment header check | **Not executed** |

The CSP allows `'unsafe-inline'` for styles only (React style attributes and ECharts).

## 10. Product regression

Independently executed:

| Suite | Command | Result |
|---|---|---|
| Browser regression | `python3 tests/e2e/browser_test.py http://127.0.0.1:8790` | ✅ **69 / 69** (51 route renders: 17 routes × desktop, tablet, mobile; 17 interaction and security checks; 1 uncaught-error check) |
| Independent checks | `python3 tests/e2e/independent_checks.py http://127.0.0.1:8790` | ✅ **27 / 27** (numbers and exports verified with SciPy, NumPy, `pdftotext` and the raw data files, not with application code) |
| Loading budgets | `python3 tests/e2e/perf_check.py http://127.0.0.1:8790` | ✅ 15 routes, 0 budget failures |

Module status. "Verified" means exercised in a browser and compared with raw data or independent code.

| # | Module | Status | Evidence |
|---|---|---|---|
| 0 | Dashboard | Verified | Globe, night-light tiles, previews, 3 viewports |
| 1 | Infrastructure Atlas | Verified for power plants and countries | Filter counts equal the raw plant file (21,338 / 1,618 / 865 / 248); a real plant symbol was located, clicked, and its inspector attributes matched the raw data; zoom-to-country, country inspector, choropleth legend. Other layers' inspectors (airports, dams, ports, cables, rail) share the handler but were not each clicked. |
| 2 | Energy | Verified | Ranking CSV, fleet totals, per-fuel capacity, largest plants and India filter equal raw data; mix toggle redraws from raw TWh |
| 3 | Transport | Verified | Ranking CSV and the airports-per-country table equal raw counts |
| 4 | Water & Sanitation | Verified | Indicator switch, year slider, ranking CSV equals raw values |
| 5 | Digital Observatory | **Partially implemented** | Internet use, broadband, mobile, secure servers and the cable graph are verified. **Data-centre locations and cable routes are not included** (no openly licensed source). |
| 6 | Development Tracker | Verified | Filters, search, live World Bank search; project data audited, including the 39 repaired country codes |
| 7 | Country Profiles + compare | Verified | Comparison, profile and history CSVs equal raw files |
| 8 | Accessibility Index | Verified | Every score, coverage, component and year recomputed for default and changed settings (196 scored / 21 insufficient; 184 / 33) |
| 9 | Correlation Lab | Verified | n 198, Pearson 0.7352, Spearman 0.7772, slope 32.2802, R² 0.5405 equal SciPy; residuals, Cook's D and 15 outlier flags equal NumPy |
| 10 | Historical Explorer | Verified | Trend engine equals the Python pipeline; index mode, moving average, annotations |
| 11 | Report Studio | Verified | PDF: 4 pages, 5 charts, sources and limitations, no `NaN`; a printed figure equals raw data; CSV: 12 columns, correct countries, numbers parse |
| 12 | Research Assistant | **Partially tested** | Retrieval, citations, fallback, guard, 429 and validation verified. **A real model response has not been observed.** |
| 13 | Data Observatory | Verified | 53 datasets, validation, live-versus-snapshot comparison; data audit of every catalogue entry |
| 14 | Methodology | Verified (render) | Renders on 3 viewports; formulas match the implementations that the tests cover |

Not independently executed in this audit:

| Item | Reason |
|---|---|
| Real Workers AI responses | No binding offline |
| Map behaviour on a real GPU, mobile touch gestures, real devices | Only desktop Chrome with software WebGL was available; mobile was tested by viewport size only |
| Per-layer inspector clicks for airports, dams, ports, cables, rail | Not automated |
| Screen-reader, Lighthouse and visual-regression audits | Not run |
| Behaviour after deployment (headers behind Cloudflare, caching, WAF) | Not deployed |

## 11. Known limitations

The full list is in `docs/KNOWN_LIMITATIONS.md`. The ones that matter for release decisions:

1. **Real AI untested.** Verify one assistant question after deploying; the badge must read "AI summary of retrieved records" and `/api/status` must show `ai.configured: true`.
2. **Digital module incomplete.** No data-centre locations or cable routes.
3. **Power-plant data ends in 2021** (WRI GPPD v1.3, unmaintained). Plants below 10 MW are omitted.
4. **Dams and cables are partial** (Wikidata): 2,957 dams, 201 cables. Cable arcs are schematic.
5. **Projects are World Bank financing only**; the public API returned no approvals after 19 Dec 2024; 163 records are multi-country and 322 are classified from their names.
6. **Seven territories** are drawn but have no indicator data or profile.
7. **The Accessibility Index is experimental**; weights are value judgements.
8. **Rate limits are per isolate**; a WAF rule is needed for hard limits.
9. **WebGL is required** for maps. Pages without it still work.
10. **Heavy first loads** on map pages (about 595 kB gzip JavaScript) and country profiles (about 1.4 MB gzip of data).
11. **No ESLint**; strict `tsc` is the static check.
12. Node support is limited to 22.22.2 to 22.x (§2).

## 12. Deployment instructions

Full detail is in `docs/DEPLOYMENT.md`. Short form, from the extracted ZIP:

```bash
nvm install && nvm use          # reads .nvmrc (22.22.2)
npm ci
npm run build                   # optional: the ZIP already contains a current dist/
npx wrangler login
npx wrangler pages project create aegisgrid --production-branch main
npx wrangler pages deploy dist --project-name aegisgrid --branch main
```

After deploying:

1. Open `https://<project>.pages.dev/api/status`: expect `"ai":{"configured":true…}` and 53 operational sources.
2. Ask the assistant one question and confirm the AI badge.
3. Add WAF rate-limiting rules for `/api/assistant` (for example 20 per minute per IP) and `/api/live/*`.
4. Schedule a data refresh (for example monthly `npm run data && python3 scripts/gen_data_sources.py`, then redeploy).

To re-run the whole verification locally: `npm run verify` (needs Chrome, Python with Playwright, SciPy, NumPy, poppler and a free port 8790). It moves `wrangler.toml` aside for the local server and restores it.

---

## Appendix: ZIP contents

Included: `src/`, `functions/`, `server/`, `pipeline/` (without its download cache), `tests/`, `scripts/`, `docs/`, `public/` (with `public/data`, 14 MB), `dist/`, `package.json`, `package-lock.json`, `.nvmrc`, `.node-version`, `.npmrc`, `.env.example`, `wrangler.toml`, TypeScript and Vite configs, and `test-results/` (logs, JSON reports, summary and a few screenshots). Excluded: `node_modules`, `.git`, `.wrangler`, caches, `__pycache__`, temp files and backups.
