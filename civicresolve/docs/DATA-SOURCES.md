# Data sources and integrity

All reference data was compiled on **2026-12-01** from official government pages (`gov.in`, `nic.in`, and the UP Power Corporation's own site). 56 sources are recorded in `lib/data/sources.ts` with URL, publisher, retrieval date and a note. No third-party site, scraper, unofficial API or restricted portal was used. No API was invented.

## What the dataset contains today
18 services (15 Uttar Pradesh and 3 central: PM-KISAN registration, PM-KMY, Ayushman Bharat PM-JAY) · 6 schemes · 16 departments · 9 grievance routes · 8 categories. This is deliberately small: it is what could be confirmed from pages we could actually open.

## What could not be verified (and is shown as such)
- Several official portals (e-District UP, Parivahan, parts of the UPPCL portal, UP scholarship and Food & Civil Supplies detail pages) could not be opened by automated fetch. Where only a search extract of an official page was available, the source note says so.
- **Not stated / not verified:** the character certificate details; the water-complaint helpline; vehicle registration details; scholarship amounts and document lists; birth and death certificate documents and fees; most fees and processing times.
- Some district pages are old. They are labelled in the source note ("the page itself is old, so the document list may have changed").
- Services marked `needs_verification` list no documents, steps, fee or timeline, and the validator enforces this.

## How the UI handles gaps
"Not verified" cells, "No verified document list" in the checklist, a banner on partly verified services, a fixed no-data answer in the assistant, and no invented contacts (a department with no verified phone shows none).

## Outdated information
Every source carries `retrieved`. Run `npm run data:check-links` to list pages that moved or errored (needs open network access; it was written but **could not be run in the build sandbox**, which blocks outbound requests). Re-read changed pages, update `lib/data`, bump `DATASET_VERSION`, run `npm run data:validate` and `npm run data:seed`.

## Adding data (checklist)
1. Open the official page; add a `Source` (id, URL, title, publisher, today's date, note about weaknesses).
2. Add the service/scheme/department with `src` on every fact; leave out what the page does not say.
3. Provide Hindi and English for every text.
4. `npm run data:validate`, `npm test`, `npm run data:seed`.
