# QA record

Run on 2 Dec 2026, Node 22.23, Chrome (system install) driven by Playwright, Next.js 16.4.6, Wrangler local D1/R2. Nothing below touched a real Gemini account or a real Cloudflare account.

| Check | Command | Result |
|---|---|---|
| Type check (app + Functions) | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` | 0 errors, 8 warnings (see KNOWN-ISSUES) |
| Unit tests | `npm test` | 5 files, 49 tests passed |
| API integration tests | `npm run test:api` | 1 file, 28 tests passed |
| Production build | `npm run build` | Pass, 14 static pages |
| Browser tests | `npm run test:e2e` | 26 tests passed |

## What the tests cover

**Unit (49).** PDF/DOCX/TXT reading, including a renamed file, an empty scan and an oversize file; money, date and percentage parsing; the 20-field extraction against three fictional tenders; injection text being ignored; eligibility, bid, checklist, deadline, comparison logic; retrieval including an irrelevant question; AI output guards (fabricated quotes, numbers and dates discarded, invalid citations rejected); PDF, DOCX and CSV report generation (PDF text extracted back and checked for branding, page references, "Not specified", summary labels; DOCX opened and checked; CSV formula guard).

**API (28), against a real local Cloudflare runtime.** Health reveals no secrets; missing/short workspace key rejected; foreign origin refused; PDF/DOCX/TXT upload; renamed-to-.pdf, bad extension, empty file, oversize, no-text and malformed pages refused; duplicate flagged; analysis schema validation; checklist persistence; profile validation; cross-workspace isolation on documents, files, profile and AI endpoints; safe attachment headers; status/notes; real stats; report magic-byte check and download; soft delete, restore, purge; export; delete-all requires the exact text; AI consent required; fabricated extraction values discarded; answers cited; irrelevant question answered "not in the document" without calling the AI; invented figures and bad citations rejected; Gemini failure mapped to a generic error with no upstream text or key.

**Browser (26).** Landing content, both CTAs, favicon link, live sample on the real engine, evidence drawer; 3D loads on desktop and not on a 390 px screen; upload of PDF, DOCX, TXT; bad files refused with messages; injection fixture; non-tender file; eligibility needs a profile and is labelled unofficial and unverified; bid view has no win probability; checklist persists across reload, add, CSV; deadlines (passed date marked, "No dates stated" when none); assistant answer with source and "not found"; Gemini path via the stand-in (invented values absent, citations shown); library search/filter/delete/restore/preview/download/reanalyse; comparison; PDF/DOCX/CSV downloads from the UI and report history; dashboard empty state then real counts; settings theme persistence, export, delete-all confirmation; responsive layouts at 375, 768 and 1366 px (no horizontal scroll on 9 pages each); axe WCAG 2 A/AA with no serious or critical violations on 7 pages and 3 tender tabs in dark and light themes; keyboard operation of the evidence drawer; no console errors across all routes.

## Bugs the tests found and fixed during this build

- A tab label that gained a count broke exact-name selection in a test (test fix).
- Links inside body text relied on colour alone (axe `link-in-text-block`): underline added.
- Light theme status colours were below 4.5:1 contrast: darkened.
- Earlier engine fixes: pdf.js loading-task `destroy`, repeated page banners read as headings, injection text extracted as values, irrelevant questions matching passages, look-back window for similar work, power-of-attorney checklist category.

## Not covered

Live Gemini; real Cloudflare deployment; real tenders; Safari and Firefox; encrypted PDFs; screen-reader testing by a person (axe is automated and finds only part of accessibility issues); load testing.
