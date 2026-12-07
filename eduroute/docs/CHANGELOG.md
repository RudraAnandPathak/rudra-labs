# Changelog

## 1.5.0 (2026-12-01)
Data release: researched records for 34 more universities (the top-50 list minus the 15 already deep and the 35th slot, which is undecided).
- Added: eth, columbia-university, cornell-university, carnegie-mellon-university, university-of-pennsylvania, yale-university, princeton-university, california-institute-of-technology, university-of-chicago, duke-university, university-of-michigan, university-of-california-los-angeles, new-york-university, edinburgh, london-school-of-economics-and-political, king-s-college-london, university-of-manchester, university-of-warwick, mcgill, ubc, university-of-waterloo, anu, sydney, university-of-new-south-wales, monash-university, tum, ecole-polytechnique-federale-de-lausanne, amsterdam, tokyo, kaist, snu, hku, tsinghua, pku.
- Records added: 144 official sources, 245 profile facts, 38 tuition rows, 36 deadlines, 13 admission requirements. Rows that duplicated existing TUM and UBC records were skipped.
- 25 of the new facts carry the "Conflicting sources" flag (28 in total); 132 new facts are explicit "Information unavailable" gaps.
- All new sources are official pages read on 2026-12-01 and marked Partially verified. Link status is unchecked.
- Fixed: official source links on `/about` are underlined (axe link-in-text-block, found as the source list grew).
- Test change: the completeness test used KAIST as its "no data" example; it now uses METU, because KAIST has data.
- `featured.json` is unchanged. These 34 are not featured; they appear in the explorer, profile pages, compare and search like other universities.
- No schema change. To publish: `npm run db:seed:remote`, then `npm run deploy`.

## 1.4.1 (2026-11-30)
Alignment with the Master Product Specification.
- Added a "Conflicting sources" flag on profile facts (D1 migration 0005, optional `conflict` field in `facts.json`). Flagged: NTU halls count (25 vs 23), Berkeley TOEFL minimum (90 vs 80), Oxford overseas fee (varies by course).
- Featured collection reordered to the specification order (NTU, NUS, MIT, Stanford, Harvard, Cambridge, Oxford, Imperial, Toronto, Berkeley, Johns Hopkins, UCL, Melbourne, Delft, Minnesota).
- Already present and unchanged: clear-local-data control, comparison CSV and print report, tuition filter, accessible charts.
- Not in this release: roadmap items 1.5.0 and later (see KNOWN_LIMITATIONS).

## 1.4.0 (2026-11-30)

Scope note: all 15 featured universities now have researched records, but depth differs a lot. NTU is the flagship; NUS, Toronto, Delft, UCL, Cambridge and Melbourne have Indian-qualification entries; Stanford, Berkeley, Oxford, Imperial and Johns Hopkins are thin. Where a page could not be read, the profile says Information unavailable and records the gap. See `DATA_COVERAGE.md` for counts and `KNOWN_LIMITATIONS.md` for gaps.

### Added
- **NTU Data Science and AI programme page** (`/ntu/programmes/:id`) with the official AY2025-26 curriculum structure (131 AU: university core 17, college core 16, programme core 60, major prescribed electives 18, broadening and deepening 20), course codes, AU and prerequisites, and the major prescribed electives list. Titles appear only where an official NTU page confirms the code. Semester placement is not recorded because the PDF text could not be read reliably.
- **NTU encyclopedia records**: history and presidents, governance, colleges and institutes (2023 publication), research institutes, partnerships, national monuments, libraries, halls of residence, campus transport, and student insurance. The 2023 figures are labelled as such.
- **NTU admissions by academic year** with a year selector, English requirements, fees, dates, and the Nanyang Scholarship, ASEAN and Science and Technology Undergraduate records. Scholarship bonds are kept apart from Tuition Grant obligations.
- **Cost calculator scenarios**: food, transport, insurance, one-off costs and an optional scholarship scenario, capped so the offset never exceeds the gross cost. INR uses a cited ECB-derived rate (72.1087 INR per SGD, 2026-11-27) with a stale warning after 14 days.
- **Researched profiles for all 15 featured universities**, shown on each university page under "Researched profile" with source, read date and status: NUS, MIT, Stanford, Harvard, Berkeley, Johns Hopkins, Minnesota, Cambridge, Oxford, Imperial, UCL, Toronto, Melbourne and Delft. New programmes, tuition rows, English-test requirements, deadlines and facts, each with a source record.
- **Featured collection of 15** in the brief's development order, which is not a ranking. EPFL, Sydney, KCL and Edinburgh are not featured. Minnesota and UCL were added as universities.
- **Shortlist** (`/shortlist`): requirements, dates, scholarships, preparation tracking, CSV export and a compare button. Stored on the device only.
- **Compare** rows for degree duration, Indian qualification requirements, accommodation, research and living expenses; Information unavailable where there is no sourced fact.
- **Source freshness**: each source shows the date read, status (Verified, Partially verified, Unverified, Outdated after 365 days, Reference only), academic year and confidence.
- `docs/DATA_COVERAGE.md` and `docs/SOURCE_VERIFICATION.md`, generated by `node scripts/reports.mjs`.
- 28 new unit tests and 8 new browser tests; axe covers every new route and three new profile pages.

### Changed
- Build output is sorted (facts, programme details, campus places) so the D1 parity test is stable.
- Featured entries use `position`, not `rank`. Migration `0004` is not yet applied to any remote database.
- Official-links on university pages are underlined (axe link-in-text-block).
- One test that used Toronto as an example of a university with no tuition now uses UCL, because Toronto now has tuition.

### Not done in 1.4.0
- No campus map with building coordinates: no verified coordinates for individual buildings could be found, so only the main campus reference point exists. The campus tab lists libraries, halls, transport and insurance as text.
- NTU: CS and AI-and-Society curricula, the Student's Pass fee, accreditation, clubs, food, sports, orientation, and the other undergraduate scholarships (four of about 170 were read).
- Many profile fields for Stanford, Berkeley, Oxford, Imperial, Johns Hopkins, Harvard, Minnesota and Melbourne remain Information unavailable (for example Indian qualification rules, deadlines, accommodation and some tuition).
- Licensed campus photographs. The page uses an original illustration and an empty photo slot.
- A live Gemini answer was not tested, and nothing was deployed.

## 1.3.0 (2026-11-30)

### Added
- **Featured collection and profile data model** (migration `0004`): featured entries (`position`, region, level), dated profile facts, programme details with an optional published curriculum, campus places and cited reference rates. Facts are unique per university, programme, category, title and academic year, so history is kept.
- **NTU flagship** (`/ntu`): overview with an original SVG illustration (labelled as an illustration, with a photo slot that needs credit, licence and source), admissions with an academic-year selector, programmes, costs, scholarships, campus and life, research. 29 sourced facts, 3 programmes, 6 tuition rows, 3 scholarships, hall rates for two academic years.
- **Cost calculator** with an INR view: 72.1087 INR per SGD, derived from the ECB EUR/INR and EUR/SGD reference rates of 2026-11-27, shown with source, date, method and a staleness warning after 14 days.
- **Featured universities** (`/featured`) and **My shortlist** (`/shortlist`, stored on the device, no account).
- 11 new tests (unit, data integrity, browser, axe on 3 new pages).

### Changed
- Source `verificationStatus` is `partially_verified` for pages read through summaries.
- The "no ranking fields" test now checks keys only, so a fact category named ranking (NTU-reported rankings) is allowed.

### Not done in 1.3.0
- Only NTU is featured. The other 14 featured universities, per-programme pages, a campus map with buildings, and the side-by-side featured comparison are not built.

## 1.2.0 (2026-11-30)

### Added
- **Counselor general-knowledge mode.** New request field `scope`: `"records"` (API default, unchanged behaviour) or `"open"` (the website's default). In `open` Gemini may answer any question. Facts from EduRoute's records come first and carry `[S#]` tags; everything else sits under a fixed heading, "From Gemini's general knowledge (not EduRoute's records)". The server adds the heading if the model forgets it. Responses have `mode: "gemini_open"` and a grounding tier `ai_general`. The chat shows a segmented control ("Records and general knowledge" / "EduRoute records only"), an amber edge and a warning on such answers.
- Still enforced in open mode: unknown or misplaced source tags are rejected, promise or prediction wording is rejected, and any figure outside the labelled section must exist in the records or the question. Not enforced: figures inside the labelled section (the prompt tells the model to avoid precise fees, deadlines, scores and policies, but EduRoute cannot check them).
- **Design pass.** Home hero with a route line that draws once, a "ways to start" strip, tinted panel headers, clearer active navigation, hover accent on list rows, segmented control, no more wrapped dates on narrow screens.

### Changed
- Privacy page and chat footer now say that in open mode a question is sent to Google Gemini even when no record matches it.
- Tests: 194 unit, API, DB and UI tests (6 new for open mode); 56 browser tests unchanged and passing.

## 1.1.0 (2026-11-30)

### Fixed
- **Compare tuition across currencies.** Amounts in different currencies are never compared. Each currency gets its own chart, labelled, and universities with no annual figure are listed as not charted.
- **Cost calculator picking.** The pre-filled tuition is the lowest annual figure within one currency among comparable records. Records in other currencies or without a usable amount are named in the explanation.
- **Analyzer alternatives.** English tests at the same level are alternatives: meeting any accepted test means met; all failed means not met; anything else is insufficient.
- **Node compatibility.** `engines` `>=22.12.0`, `.node-version`, `.nvmrc`, CI and deployment docs agree on Node 22.
- **University website URLs.** 7 `http://` addresses upgraded to `https://` where the site redirected to the same host; one dead path (Universidad Nacional de Colombia) reduced to its site root. 6 sites that could not be reached over https from our network stay as recorded and are flagged. No site was replaced by an unofficial one.

### Added
Opportunity Match, scholarship filters and profile-aware eligibility explanations, itemised cost planner, planner exports/reminders/progress/ICS, counselor grounding tiers, map filters/zoom/previews, data-quality page, privacy page with delete-all-local-data, CSP and security headers, print styles, 12 more scholarships and 169 more universities with provenance fields.

### Data targets in the 1.1 brief versus what exists
| Item | Target | Delivered | Note |
|---|---|---|---|
| Universities | 200 | 206 | base facts from Wikidata (reference), official website, https-checked |
| Countries | 60 | 86 | |
| Programmes | 100 | 119 | official pages, 3 universities |
| Scholarships | 75 | 21 | only those whose official page was read; unstated fields are left unavailable |
| Tuition records | 100 | 12 | 4 universities |
| Requirement records | 100 | 16 | 8 universities |

The targets were not met for scholarships, tuition and requirements. EduRoute does not fabricate to reach a number; many university pages are blocked to automated reading or render with scripts. Closing this gap needs a human-reviewed data pass, not more code.
