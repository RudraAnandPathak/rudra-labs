# Testing record (3.0 build, 2026-11-28)
Commands run in this environment: `npm run validate:data` (OK: 21 indicators, 186,930 observations, 218 countries, 190 trade reporters), `npx tsc --noEmit` (no errors), `npx vitest run` (**20 files, 294 tests, all passed**), `npm run build` (OK), `npm audit --omit=dev` (0 vulnerabilities).

| File | Tests | Covers |
|---|---|---|
| stats, wb, data, tradedata, trade, scenarios | 7, 10, 4, 7, 19, 36 | 2.0 modules: statistics, normaliser, snapshot integrity, trade, scenario formulas |
| risk | 15 | metric formulas, exposure position, category statements, stale and missing handling, no score |
| insights | 10 | the seven rules and thresholds, caveats |
| compare | 10 | value bases, ranks, per-person and percent-of-GDP ratios, real GDP index, dashboard scans |
| analyst, analyst2 | 5, 27 | context builders on the real snapshot, topic resolution, answer validation (numbers, years, sources, forecast wording), measured validator strength |
| analystfn | 58 | `/api/analyst` with a **mocked Gemini**: validation, rate limit, timeout, 401/403, 429, blocked output, retry, fallback, caching, no key leakage, Hindi, multi-country, missing data, fabricated numbers |
| report | 19 | all seven report types, figures equal the data, no doubled `%`, CSV, HTML escaping and charts, PDF bytes, text (`pdftotext`), page numbers, branding, rendering to PNG |
| security | 7 | no key in source or bundle, CSP, sandboxed preview, no raw HTML |
| ui, ui2, ui3, ui4, ui5, ui6 | 9, 20, 5, 12, 7, 7 | pages in jsdom with real data: 2.0 pages, risk, analyst (mocked endpoint), reports, dashboard, compare, navigation |

**Not tested (be aware):** any call to the real Gemini API (no key was available; every Gemini test is mocked); the in-function rate limiter across multiple instances; screen-reader use; browsers other than Chrome. Accessibility: axe-core (WCAG 2.0/2.1 A and AA) on 6 built pages in Chrome; found a link distinguished only by colour, a button inside a tablist, and low-contrast amber text; fixed; rescan: no violations. Manual checks in Chrome: 5 pages at 1280 px and 390 px with no horizontal overflow and no console errors; report preview, PDF and HTML downloads under the production CSP; PDF page images viewed.
