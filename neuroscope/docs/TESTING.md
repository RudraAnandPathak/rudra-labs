# Testing

Node 22.22.2 required.

```bash
npm run test:all                 # tsc -b, vitest (122 tests), pytest (20 tests)
npm run build && npm run pages:dev
python3 tests/e2e/functions_check.py http://127.0.0.1:8788   # 26 checks
python3 tests/e2e/browser_test.py    http://127.0.0.1:8788   # 70 checks (Playwright + Chrome)
python3 tests/e2e/graph_stress.py    http://127.0.0.1:8788   # 1,500-node stress
bash scripts/verify_release.sh       # from a clean extract: install, typecheck, unit tests, build, data tests
```

The e2e scripts need `pip install playwright` and Chrome (`channel="chrome"`).

## What each suite covers

| Area | File | Notes |
|---|---|---|
| Text processing | `tests/app/text.test.ts` | parity with Python on 16 phrases, 16 stems, names, FNV-1a; sentence splitting |
| Search | `tests/app/search.test.ts` | real engine on released data: BM25, AND/OR, unknown terms, hostile input, filters, sort, paging, semantic, hybrid, DOI |
| Trends | `tests/app/trends.test.ts`, `trends_scipy.test.ts` | synthetic cases; equality with SciPy |
| Paper analysis | `tests/app/analysis.test.ts` | verbatim quoting, “unavailable” handling, polarity |
| Graph, compare, reports | `tests/app/graph_report.test.ts` | symmetry, caps, endpoints, audit failure modes, `pdfSafe` |
| Assistant and validation | `tests/server/validation.test.ts` | request validation, `validateAnswer`, `answer()` with success, rejection, throw, timeout, no-model |
| Data pipeline | `pipeline/tests/test_pipeline.py` | normalisation, validation reasons, dedupe, PageRank |
| Released data | `pipeline/tests/test_released_data.py` | ids contiguous, no duplicate DOIs, abstracts ≥ 80 chars, edges internal and counted, validation consistency, milestones verified |
| Functions | `tests/e2e/functions_check.py` | methods, validation, size cap, rate limit with Retry-After, retrieval fallback, live lookups, security headers, SPA fallback |
| Browser | `tests/e2e/browser_test.py` | every route renders without console errors; search; script-text not executed; paper page; graph; report PDF/DOCX download; compare; assistant fallback and unanswerable question; live lookup; 12 mobile routes without horizontal overflow; mobile menu |

## Bugs the tests found

1. `polarity()` returned “abstain” for “no significant difference” because “significant” also counted as positive wording. Fixed by removing null phrases before testing for positive wording.
2. The assistant guard missed “after reading the full text…”. Pattern extended.
3. `/api/live/search` silently truncated over-long queries; now rejected with 400.
4. Report table showed “preprint (preprint)”; duplicate label removed.

## Not covered

- Browsers other than Chrome; real touch devices; screen-reader testing (semantic markup and labels were used, but not verified with assistive technology).
- The live Gemini API (the Gemini request/response handling is tested against stubbed `fetch` following Google's `generateContent` reference; no real key was available in the build environment).
- Load testing beyond the graph stress test.
- Visual regression.
