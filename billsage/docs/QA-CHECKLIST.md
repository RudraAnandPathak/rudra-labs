# QA record

Run: unit/API `npm test`, typecheck, lint, build, Playwright (23).

| Area | Check | Result |
|---|---|---|
| Upload | text PDF read, reviewed, analyzed without AI | pass |
| Upload | scan PDF, JPG, PNG need consent, then OCR path (stand-in) | pass |
| Upload | script renamed .pdf rejected | pass |
| Verify | wrong printed total flagged as verified discrepancy, no "overcharged" claim | pass |
| Verify | consistent bill shows no discrepancy; missing fields stay visible | pass |
| Analytics | CSV import, invalid rows by line, template, export; no invented history | pass |
| Forecast | refuses on short history; forecasts with a year; next-period dates follow billing cycle | pass |
| Tariffs | unavailable without a tariff; unverified when configured; slab gap rejected; import with AI | pass |
| Assistant | answers from computed results; clear message when AI absent; glossary works | pass |
| Complaint / report | editable, neutral, text and PDF; PDF has all sections | pass |
| Privacy | delete everything clears all | pass |
| A11y | axe, all 12 app pages, no serious violations; phone width | pass |
| Live Gemini | not tested (no key in sandbox) | not run |
| Deployment | not performed | not run |
