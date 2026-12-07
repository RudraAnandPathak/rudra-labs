# QA record (run 2026-12-01, local)
| Check | Result |
|---|---|
| `tsc --noEmit` (app and functions) | pass |
| `eslint .` | 0 errors, 18 warnings (mostly set-state-in-effect) |
| Vitest | 4 files, 102 tests pass |
| `next build` | pass, 18 static pages |
| Playwright (Chromium, against `wrangler pages dev`) | 42 pass: all 15 pages load without console errors, axe WCAG 2 A/AA with no violations, no horizontal scroll at 375 px, no-WebGL landing, Hindi, irrigation, market honesty and CSV import, calendar export, economics, PDF download EN and HI, consent gate, delete data, API health |

Manually screenshotted: every page at 1280 px (English), 390 px (English) and 1280 px (Hindi).

## Not tested
Live Gemini calls (soil extract, plant diagnosis, assistant) with real keys, photos and reports; live mandi API; Safari and Firefox; real mobile devices; screen readers beyond axe; deployment.
