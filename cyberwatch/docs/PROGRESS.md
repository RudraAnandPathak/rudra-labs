# Progress tracker

Status as of 25 Nov 2026: **all ten modules implemented and tested.**

| Module | Status | Notes |
|--------|--------|-------|
| 1 Global threat intelligence | Done | Map, categories, severity, trends, attribution; bias statement shown |
| 2 Vulnerability explorer | Done | Live NVD + EPSS, snapshot fallback, detail page with CVSS decode and KEV answer |
| 3 Indian Cybersecurity Centre | Done | 180 CERT-In advisories (Jan 2024 onward), categorised, linked |
| 4 Security news | Done | 12 feeds, 207 de-duplicated stories, original publisher, reporting vs official |
| 5 Phishing lab | Done | 13 fictional scenarios, clickable evidence, scored |
| 6 Scorecard | Done | 18 questions, 6 weighted domains, top-5 actions |
| 7 Timeline | Done | 296 entries since 1988, each sourced |
| 8 AI security analyst | Done | Retrieval-based, cited, refuses offensive requests |
| 9 Learning centre | Done | 12 lessons + quizzes, glossary, defensive guides |
| 10 Data & transparency | Done | Dataset register, provenance explorer, methodology |
| Data pipeline | Done | Fetch → build → validate; `update.py` stages, validates and promotes atomically |
| Docs | Done | README, ARCHITECTURE, DATA, TESTING, KNOWN_ISSUES, this file |

## Final verification run
- `tsc -b` clean · vitest 117/117 · python 36/36 · data validation OK (5,042 records)
- Production build OK (dist ≈ 4.9 MB incl. 3.5 MB data; initial JS split into react / charts / map chunks)
- Playwright smoke: **173/173** on desktop (1440×900) and phone (390×844)
- `npm audit --omit=dev`: 0

## Recommended next step
Automate the refresh: a scheduled job (GitHub Actions or Cloudflare cron) that runs `python3 -I scripts/data/update.py`, rebuilds,
and redeploys. Optional later: a free NVD API key proxied through a Worker to lift the 5-requests-per-30-seconds limit.
