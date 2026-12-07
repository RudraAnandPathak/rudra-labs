# Known limitations (1.1.0)

## 1.4.0 limitations

- Depth is uneven. NTU is deep; NUS, Toronto, Delft, UCL, Cambridge and Melbourne have Indian-qualification entries; Stanford, Berkeley, Oxford, Imperial and Johns Hopkins have little beyond deadlines, costs and some English tests. Missing items show Information unavailable.
- Every source added in 1.4.0 is "Partially verified" at best. Most pages were read through summaries or search excerpts, not line by line. Statuses are never promoted without a manual check.
- Several pages carried no year, or an old page stamp (Stanford 2023, Oxford course page showing 2022 test dates, Delft country page about six years old). Those records say so; dates without a year are stored as annual cycles.
- Conflicts are recorded, not resolved: Berkeley TOEFL 90 against an older 80; Minnesota test-optional end date (2027 or 2029); NTU halls 25 against Wikipedia's 23; NUS tuition fifth-column reading and NUS dates page showing a closed period.
- NUS: scholarship eligibility, bonds and deadlines, housing, and the Tuition Grant service obligation were not read.
- Oxford overseas fee shown is for a different course (Modern Languages, 2027 entry), because the Computer Science figure was not read. Fees vary by course.
- Melbourne fees are charged by subject; the 2027 fee tables could not be read. Melbourne entry score is a guide with no stated scale.
- Harvard's programme list is the concentrations list; its Computer Science and data science details were not read.
- NTU 2023 publication figures (students, institutes, partnerships) may have changed.
- SGD to INR uses an ECB-derived reference rate dated 2026-11-27, not a bank rate. It shows a stale warning after 14 days.
- Minnesota and UCL have no coordinates. No building coordinates exist for any university.
- Migration `0004` must be applied to the remote D1 database before the deployed API serves featured data.
- Playwright's bundled Chromium was not available here, so browser tests ran on system Chrome.

1. **Data targets not met.** Delivered: 206 universities, 86 countries, 119 programmes, 21 scholarships, 12 tuition records, 16 requirement records. The brief asked for 75 scholarships, 100 tuition records and 100 requirement records. Official pages that could be read were recorded; the rest are left unavailable, not estimated. See `CHANGELOG.md`.
2. **Uneven coverage.** Most universities have base facts only (reference source, may contain outdated websites or city names). Absence of a record does not mean a university has no requirement.
3. **Gemini success path is untested live.** Verified: request shape accepted by Google, invalid-key rejection through the real endpoint and our fallback, and success, quota, auth, timeout and malformed responses against mocks. Not verified: a real successful answer, or that `gemini-3.5-flash-lite` is available to your key. The grounding breakdown is computed by our server from cited sources; the model's own wording about guidance is only checked for figures and promises.
4. **No live official-page lookup.** The counselor cannot browse. “Official page to check yourself” links to the source; EduRoute does not summarise pages it has not recorded.
5. **Analyzer and Match are narrow.** They check recorded English-test minimums, SAT/ACT presence, stated nationality, level, and budget against recorded tuition in the same currency. They do not assess grades, competitiveness or odds.
6. **Eligibility** is evaluated on structured criteria only; free-text criteria are listed as “could not be verified”.
7. **Subject areas are derived** by keyword rules and flagged as derived. The scholarship subject filter keeps scholarships with no recorded subject restriction.
8. **No accounts.** Planner data lives in this browser and is lost if site data is cleared. Export to CSV/ICS or print to keep a copy. Reminders appear only when the planner is open; there are no emails or push notifications.
9. **PDF export** uses the browser's “Save as PDF” in the print dialog, not a generated PDF file.
10. **Browser reads the static dataset**, not D1. Updating data needs a rebuild and redeploy.
11. **Link checks run at build time** from one network. 32 URLs could not be verified automatically (403/429/5xx/unreachable) and 6 university sites were only reachable over http or not at all from our network; these are not proven dead.
12. **Costs are estimates.** No exchange rates, no living-cost data; every figure is user-entered or taken from a labelled record.
13. **Not tested:** real Cloudflare deployment, Safari/Firefox, physical devices (mobile = Chrome device emulation), screen readers. Automated axe checks cover only part of accessibility.
14. **Dependency advisory (react-router-dom 6.x).** 2 moderate advisories, judged unreachable (no SSR, links not built from user input). Fix is a major upgrade to react-router 7, awaiting your approval.
15. **Rate limiting** is per hashed client address; shared networks share a budget.
16. **Not deployed.** This archive was built and tested locally only.
- **General-knowledge answers are not verified.** In "Records and general knowledge" mode, text under the Gemini heading can be wrong or out of date, and EduRoute cannot check its figures. It is labelled, but the label is the only safeguard. "EduRoute records only" restores the strict, fully cited behaviour.
- **Featured collection is NTU only (1.3.0).** Other featured universities are not added. Minnesota and UCL do not exist in the dataset yet.
- **NTU data was read through page summaries** on 2026-11-30 and is `partially_verified`. Most NTU pages state no academic year. The DSAI curriculum, living costs, miscellaneous fees, Student's Pass fees, Nanyang Scholarship benefits and campus size are Information unavailable.
- **INR figures use a reference rate** (ECB cross rate, dated). It is not a rate any bank offers and is flagged stale after 14 days.
- **NTU imagery is an original illustration**, not photography. The campus map has one Wikidata reference point.


## 1.4.1 gaps against the Master Product Specification
- Discovery filters for institution type and teaching language are not built; no seed field exists for them yet.
- No media-asset record family and no licensed photos; the campus explorer stays a text directory (no verified coordinates).
- No living-costs record family beyond the NTU cost model; scholarship search by nationality and intake year is partial.
- No profile-summary export (comparison export exists); NTU "Student journey" tab not built.
- Live Gemini answer test and production browser smoke tests not run.
- The Conflicting flag is set only on three facts; other conflicts remain in source notes.


## 1.5.0 data limits (34 added universities)
- All new records are `partially_verified`: read from official pages (several through search excerpts or browser snapshots) on 2026-12-01, not checked line by line against the pages.
- 132 of the 245 new facts are "Information unavailable" gaps. Common gaps: Indian-qualification rules (missing for Duke, Michigan, UCLA, NYU, Amsterdam, Tokyo, KAIST, SNU, HKU, Tsinghua, PKU, EPFL, TUM), English minimums (many), housing, scholarships and dates.
- Known conflicts recorded (flagged on the page): Duke cost of attendance and deadlines, Michigan budget vs visa statement, UCLA visa funds vs budget, Edinburgh English waiver, McGill tuition categories, UBC Okanagan vs Vancouver English rule, Sydney fee ranges, UNSW programme fees and scholarship dates and deadlines, ANU application date, Amsterdam PPLE fee, EPFL tuition, and others; see the "Conflicting sources" flags.
- Some figures are a snapshot of an older page (for example Edinburgh English, UNSW science rate, ANU BIR fee) and the source note says so. Check before relying on them.
- UBC per-credit rates and UNSW per-unit rates are given as facts; only UNSW has a derived annual row (Arts, 48 units x $1,035), labelled as derived. UBC has no annual tuition row.
- The 35th university slot is undecided and nothing was added for it. Several already-researched universities (Stanford, Berkeley, Oxford, Imperial, Johns Hopkins, Harvard, Minnesota) remain thin.
- Deadlines whose year the page did not state use a recurring month-day and say so.
