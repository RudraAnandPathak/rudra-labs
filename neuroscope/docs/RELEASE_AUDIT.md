# Release audit: NeuroScope 1.0.0 (+1.0.1 assistant changes)

Audit date 2026-11-27. Data retrieved 2026-11-27. Not deployed; nothing was published.

## 1.0.1 changes (after the 1.0.0 audit below)

- Assistant provider switched to Google Gemini (`server/assistant.ts`, `functions/api/*`, `wrangler.toml`, docs, Methodology text).
- Citation checker now accepts grouped markers such as `[1, 2]` and `[1-3]`; a rejected answer's notice states the reason.
- Re-run after these changes: type-check clean, Vitest 127 passed. The Functions and browser e2e suites and the clean-extract build were **not** re-run for 1.0.1; the figures in the table below are from 1.0.0.

## Verification run (1.0.0)

| Check | Result |
|---|---|
| Clean extract of the ZIP, Node 22.22.2, `npm ci` | 224 packages, 0 vulnerabilities (`npm audit`, including dev) |
| `tsc -b` (app and functions configs) | clean |
| Vitest | 7 files, **122 tests passed** |
| Pytest (pipeline and released data) | **20 passed** |
| Production build from the extract | succeeded; data files in `dist/data` = 555 = `public/data` |
| `scripts/verify_release.sh` | **VERIFY OK** |
| Functions over HTTP (Wrangler Pages dev) | **26/26** |
| Browser end-to-end (Playwright + Chrome) | **70/70** |
| Graph stress (1,500 nodes, 4,497 edges, synthetic) | layout 1.5–1.9 s; 24–27 fps with wheel zoom (software-rendered headless Chrome) |

The Functions and browser suites were run on the build immediately before the final packaging. Afterwards only the Dashboard stat label/size, documentation and file counts changed; those were checked by screenshot and by the clean-extract build and unit tests, not by re-running the e2e suites.

Live lookups were exercised against the real OpenAlex and Crossref APIs (both returned correct data in the build environment).

## Module status

| # | Module | Status |
|---|---|---|
| 1 | Dashboard | Fully implemented and tested |
| 2 | NeuroSearch | Fully implemented and tested |
| 3 | Paper Intelligence | Fully implemented and tested |
| 4 | Scientific Knowledge Graph | Fully implemented and tested |
| 5 | Citation Network Explorer | Implemented but partially tested |
| 6 | Research Field Intelligence | Implemented but partially tested |
| 7 | Trend Detection | Fully implemented and tested |
| 8 | Paper Comparison Lab | Implemented but partially tested |
| 9 | Concept Explorer | Implemented but partially tested |
| 10 | Research Timeline | Implemented but partially tested |
| 11 | Research Assistant | Implemented but partially tested |
| 12 | Report Studio | Fully implemented and tested |
| 13 | Data Observatory | Implemented but partially tested |
| 14 | Methodology | Implemented but partially tested |

“Fully implemented and tested” means logic covered by unit tests against real data plus a browser journey. “Partially tested” means the pages render without errors on desktop and mobile and their shared logic is unit tested, but their specific interactions (listed below) are not asserted by a test.

Details of what is and is not covered:

- **Citation Explorer, Fields, Concepts, Timeline, Methodology**: routes render with no console errors and without mobile overflow, and I looked at screenshots of them. Tree/lineage/timeline-comparison interactions, field filters and concept filtering are not asserted. Citation data logic is tested through the graph tests.
- **Comparison Lab**: the comparison rule is unit tested and the page renders; the disagreement path on a real flagged pair was not exercised because none of the tried pairs triggered it.
- **Assistant**: validation, answer checking and fallback are unit and HTTP tested; the browser test confirms retrieval-only mode and an unanswerable question. **The Gemini path was not run against the real Google API** (stubbed `fetch` only; no key was available while building).
- **Observatory**: page and live lookup render and respond; individual panels are not asserted.

No module is “Partially implemented” or “Not implemented”.

## Brief compliance

| Requirement | Status |
|---|---|
| Functional product, not a static info site | Yes |
| Real data only; no fabricated records or stats | Yes; every number is computed from, or copied from, the retrieved data |
| Established / preliminary / hypothesis / disagreement distinguished | Evidence status per concept; evidence signals per paper; “not stated” handling; disagreements only when the rule fires |
| Paper conclusions never presented as universal fact | Wording throughout (“reports”, “authors report”) and standing notices |
| Semantic search honest about method | Labelled LSA in the UI and docs |
| Assistant cites titles, DOI, dates; fallback; server-side credentials | Yes; no credential reaches the browser |
| Report with traceable claims, PDF and DOCX | Yes; audit shown before export |
| No accounts, validation, rate limits, security headers, no unsafe HTML | Yes (rate limit best effort) |
| Own favicon and deep-navy/violet/cyan design, mobile responsive | Yes; 12 mobile routes checked for overflow in Chrome |
| Cloudflare only | Yes |
| Docs set (11 documents), tests, ZIP | Yes |

## Honest limitations (summary; full list in KNOWN_LIMITATIONS.md)

1. The index is a 20,792-work stratified sample, not a census.
2. Abstracts only; no full-text reading.
3. Semantic search is LSA, not neural embeddings.
4. Trend labels measure publication volume; OpenAlex's retroactive topic classification inflates ratios for new categories.
5. 69 citation edges run backwards in time by more than a year; cause not investigated.
6. The Gemini path was not run against the real Google API (no key available when building). Request shape follows Google's `generateContent` reference, with stubbed tests. If the key or model is unavailable the assistant falls back to retrieval.
7. Rate limiting is per isolate and best effort; add a WAF rule.
8. Chrome only; no assistive-technology audit.
9. Data is a snapshot; no automatic refresh.

## Decisions to be aware of

- **ZIP layout**: the 86 MB data set is shipped once, inside `dist/data`; `scripts/ensure-data.mjs` restores `public/data` for dev, test and build. The 338 MB raw OpenAlex download is not included (re-fetchable).
- **Debug handle**: the graph exposes `window.__cy`; the browser tests rely on it.
- **Assistant provider**: changed from Cloudflare Workers AI to Google Gemini at your request (1.0.1). The Workers AI binding and `AI_MODEL` were removed from `wrangler.toml`; nothing else changed. Questions and retrieved abstracts now go to Google (see Methodology and KNOWN_LIMITATIONS).
- **No licence file** is included; add one before publishing the code.

## Recommended next step

Deploy to a Cloudflare Pages project, confirm `/api/status` shows the model configured and ask the assistant one question to confirm model mode (see DEPLOYMENT.md). Tell me what you see and I will fix anything that differs.
