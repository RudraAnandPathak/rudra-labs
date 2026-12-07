# Testing record (25 Nov 2026)

| Suite | Command | Result |
|-------|---------|--------|
| Type-check (strict, includes tests) | `npx tsc -b` | clean |
| Unit tests (vitest) | `npm test` | 117 passed, 9 files |
| Pipeline tests (python unittest) | `npm run data:test` | 36 passed (20 parsers, 11 validator-negative, 5 updater) |
| Data validation | `npm run data:validate` | OK, 5,042 records, 10 datasets |
| Production build | `npm run build` | OK |
| Dependency audit (shipped) | `npm audit --omit=dev` | 0 vulnerabilities |
| Browser smoke (Playwright, Chromium) | `python3 tests/e2e/smoke.py` | see PROGRESS.md for the final run |

## What the unit tests cover
CVSS vector decoding · NVD live client (queueing, cache, every error class, parity with real NVD records fetched by the pipeline) · snapshot/live
merge · BM25 search · analyst (every intent, every example chip, refusals, and allowed defensive phrasings) · scorecard maths and
tiers · phishing scoring · content integrity (every lesson cites sources, every quiz has one right answer, every glossary term
resolves) · stats helpers.

## What the browser suite covers (desktop 1440×900 and phone 390×844)
Every route renders · navigation and mobile menu · header jump box · live explorer (NVD called, keyword, severity, sort, reset) · 503 and 429 failures show a banner and fall back to the snapshot · snapshot mode · CVE detail (KEV answer, vector
decode, provenance, malformed id, unknown CVE) · Threats filters/sort/pagination · India severity filter and empty state · News type and publisher filters · Timeline filters · Analyst questions, citations, refusal · Phishing lab: every scenario played to a score, and restart · Scorecard best/worst answers (100 Strong / Needs attention, at most five actions) ·
Learn lessons and quiz · Data page · no horizontal overflow on any route · controls ≥ 36 px and inline links ≥ 24 px · no third-party requests other than
the two allowed APIs · no console errors.

## Negative tests
`test_validate_negative.py` corrupts datasets (missing provenance, bad dates, duplicate ids, empty files) and asserts the
validator fails. `test_update.py` asserts the updater refuses to promote a collapsed dataset.
