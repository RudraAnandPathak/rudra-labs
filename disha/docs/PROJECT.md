# Disha — project record

## Requirements (master)

Mandatory
- Three sections: Boards (CBSE 10/12), India (JEE/NEET rank + college chances), Abroad (chances + essay grader + hook test). Each section shipped as its own zip.
- Free for everyone, no login.
- Owner can see usage numbers (visitors and tool use).
- Gemini explains results in depth; numbers come from data/formulas, not AI.
- Great design; unique favicon; Cloudflare-only hosting (Gemini explicitly allowed).

Recommended (adopted)
- Edge caching for repeat AI answers; soft per-visitor limits; graceful fallback when AI is unavailable.
- Ranges instead of exact scores; clear "not the real paper" labelling.

## Architecture

```
Browser ── static pages (Pages CDN) ── data/cbse/*.json
   │  planner.js computes plan instantly (no network)
   ├── POST /api/boards/likely ──► edge cache hit? ─yes─► answer
   │                              └─no─► Gemini (flash-latest → flash-lite-latest) ─► cache 7d
   ├── POST /api/boards/plan  ──► planner.js again on server (trusted numbers) ─► Gemini report
   ├── POST /api/track        ──► Analytics Engine (dataset disha_events)
   └── GET  /api/admin/stats  ──► Analytics Engine SQL API (ADMIN_KEY + CF_API_TOKEN)
```

Analytics Engine data point: blobs = [event, section, country, path/subject], doubles = [1], index = event.

## API

| Method | Path | Body / auth | Returns |
|---|---|---|---|
| POST | /api/boards/likely | `{subjectId, chapter}` | `{ok, cached, result:{overview, highYield[], questionTypes[], practiceQuestions[], mistakes[], lastMinute[]}}` |
| POST | /api/boards/plan | `{subjectId, ratings, daysLeft, hoursPerDay, target}` | `{ok, plan, report}`; on AI failure `{ok:false, plan, error}` (503/429) |
| POST | /api/track | `{e, s, p}` | 204 |
| POST | /api/india/report | `{exam, profile, prefs, counts, options[≤40], whatIf}` | `{ok, report:{headline, standing, bands, strategy[], topPicks[], tradeoffs, rounds, improve, warnings[], nextSteps[]}}` |
| POST | /api/abroad/essay | `{essay, type, prompt, college, limit}` | `{ok, stats, report:{scores, why, overall, summary, remember, strongest, weakest, flags[], replaceable, promptCheck, priorities[]}}` |
| POST | /api/abroad/hook | `{opening, type, topic}` | `{ok, stats, report:{keepReading, verdict, hookType, scores, score, works[], hurts[], directions[], avoid[]}}` |
| POST | /api/abroad/activities | `{activities, major}` | `{ok, cached, rating:{tier 1–4, why, spike, items[], strengths[], gaps[], raiseTier[]}}` |
| POST | /api/abroad/report | `{student, list[≤30]}` | `{ok, report:{headline, balance, profile, edStrategy, perCollege[], improve[], aid, essays, warnings[]}}` |
| GET | /api/admin/stats?days=30 | `Authorization: Bearer ADMIN_KEY` | totals, today, daily, countries, sections, subjects |

## Abroad engine (abroad-engine.js)

- SAT position vs the college's 25th/75th percentile: above / in / below.
- Activities: Gemini rates the profile on a fixed 1–4 tier scale (/api/abroad/activities, temperature 0.1, cached 7 days per identical text). The tier changes bands only through these rules: <15% admit stays Reach but becomes "competitive" (SAT not below range, grades ≥80%, tier 1–2) or "long shot"; 15–30% admit: SAT in range + tier 1–2 → Target; 30–60% admit: tier 1–2 lifts Target → Likely, tier 4 drops Likely → Target.
- Aid risk: public universities are flagged when the student needs aid (little or no need-based aid for internationals) and excluded from the 'affordable Target/Likely' count.
- Estimated chance (v3.2): odds = admit-rate odds × academic factor (SAT ≥75th + grades ≥90%: ×2.0; SAT ≥75th: ×1.6; in middle 50%: ×1.0; below 25th: ×0.4; no SAT/not published: ×0.9; grades <80%: ×0.6) × activities (Exceptional ×2.0, Strong ×1.5, Solid ×1.0, Limited ×0.7) × aid (need-aware private under 30% admit and aid needed: ×0.75); chance = odds/(1+odds), capped at 85%; range uses the multiplier ×0.6 to ×1.6. Every factor is shown on the card ("How we got ≈X%") with computed "what would move this up".
- Bands from the estimate: Likely ≥ 50%, Target 20–50%, Reach < 20% (split into "Competitive reach" ≥ 10% and "Long shot"). Guardrail: colleges admitting under 25% are never Likely. So a stellar profile (SAT ≥ 75th, 90%+, Exceptional activities) makes Brown ≈21% → Target, while Stanford (3.8%) stays a Competitive reach. Multipliers are judgement-based, not college data — stated on every card.
- JEE/NEET tables show ≈% per row, a per-row explanation on hover, and a "How we calculate each chance" panel with a worked example from the student's own list.
- Need-blind for internationals (meet full need) flagged for: Harvard, Yale, Princeton, MIT, Amherst, Dartmouth, Bowdoin, Brown (Brown from the Class of 2029). Re-check yearly.
- Essay overall = Σ weight × (score − 1) / 6 over six dimensions (weights sum to 100). Gemini only supplies the 1–7 scores and reasons.
- Server keeps only flagged quotes that actually occur in the essay (normalised match).

## India engine (india-engine.js)

- JEE CRL rank = (100 − percentile) / 100 × 15,38,468 (NTA's percentile definition; unique Paper-1 candidates 2026).
- Marks → percentile: published 2026 bands; the result is a range (half the band width, min ±0.15 percentile) because it depends on the shift.
- Category rank: CRL × (category's qualified count ÷ CRL rank at its qualifying percentile), NTA 2026. Conservative for high scorers; the scorecard category rank overrides it.
- IIT rows use the JEE Advanced rank (CRL for OPEN seats, category rank for category seats); other rows use JEE Main ranks. JoSAA closing ranks for category seats are category ranks.
- NEET AIR from marks: log interpolation between 2026 anchors; ±6% (≥650 marks) or ±10% band.
- Chance = 1 − Φ(ln(rank / closing) / σ), σ = √(cut-off volatility² + own-rank spread²), volatility = |ln(close₂₀₂₆ / close₂₀₂₅)| clamped to 0.06–0.35 (0.15 when there is no previous year).
- Bands: Safe ≥ 0.85, Likely ≥ 0.55, Reach ≥ 0.20, else Unlikely.

## Planner model (planner.js)

- Chapter marks: official unit marks; split evenly across chapters in multi-chapter units (shown as "est.").
- Level → share of chapter marks secured: Not started 15%, Weak 40%, Okay 65%, Strong 88%; ceiling 90%.
- Hours to strong = marks × subject hours-per-mark × (1 − level/3) × 1.2, min 0.5 h.
- Rank by marks gained per hour; greedy allocation; 25% of total time reserved for papers + revision.
- Score band = ±6% of theory marks (min ±3).
These constants are judgement calls, documented here so they can be tuned with real student feedback.

## Data sources

Abroad section
- US colleges: Quadfile (bolewood/quadfile, data CC BY 4.0) — each college's Common Data Set (2025-26 for most selective colleges; C1 admit rate, C9 SAT 25th/75th) or IPEDS Fall 2024 where no CDS. Spot-check: Brown 6.3% = 2,710 admits / 42,774 applicants in Brown's own counselor newsletter.
- Attribution required by CC BY 4.0 is shown in the Abroad footer and here.

India section
- JoSAA opening & closing ranks 2024 (R1–5), 2025 (R1–6), 2026 (R1–5), as archived on josaa.admissions.nic.in. Compiled copy from the open-source project harshnamwal/Xernus (each row carries the source file's SHA-256), cross-checked against an independent compilation (AnupamKhurana/josaa-rankings-explorer, MIT): 10,517 overlapping 2025 round-6 rows, 0 mismatches. Spot-checked against published values (e.g. IIT Bombay Civil, OPEN, 2025 R1: 2,666–4,095).
- MCC NEET-UG 2026 Round 1 seat-allotment list (PDF, 1,272 pages, 29,946 allotments). Compiled CSV from Rishu1974756/NEET-College-Predictor, verified against the official PDF: 300/300 random rows identical.
- NTA JEE Main 2026: candidates appeared (15,38,468 unique), category qualifying percentiles and qualified counts (press release, 20 April 2026).
- NEET 2026 (Re-NEET): appeared 19,99,895, qualified 11,21,185; NTA score distribution (19 ≥700, 138 ≥690, 1,492 ≥650); remaining marks→rank points from published result-based tables (approximate).

Boards section

- Unit marks: CBSE curriculum 2026-27 (verified 17 Dec 2026 against the published syllabus, e.g. Delhi DoE syllabus documents and multiple syllabus reproductions).
- Paper sections: CBSE sample-paper structure. Re-check each year when CBSE releases new sample papers.
- Chapter topics: NCERT textbooks (rationalised syllabus).

## Testing record

- `node tests/abroad.test.mjs` — activity tiers move bands only by the fixed rules (Brown stays Reach even with tier 1; Michigan Reach→Target with tier 2; Purdue Target→Likely with tier 2, Likely→Target with tier 4); aid risk only for public universities when aid is needed; <15% admit is Reach even at 1600; Purdue bands move correctly with SAT/grades; need-blind reason shown; essay stats (paragraphs, clichés, limit); rubric formula (all 7 → 100, all 1 → 0, all 4 → 50; weights sum to 100). **Pass.**
- Abroad end-to-end with mock Gemini: essay graded with a deliberately invented quote — the invented quote was removed, real ones highlighted; short essays rejected; hook test; list report; empty list rejected. **Pass.**
- `node tests/india.test.mjs` — percentile→rank matches NTA's definition; marks bands monotonic; category rank < CRL; chance calibration (far better → Safe, far worse → Unlikely, equal → 50%); JEE list excludes IITs without an Advanced rank, wrong-state HS rows and female-only seats for male students; IITs appear with an Advanced rank; NEET ranks monotonic; deemed seats excluded unless chosen. **Pass.**
- `node tests/planner.test.mjs` — for all 6 subjects: unit marks sum to theory marks, section design sums to theory marks, chapter splits sum correctly, plans are monotonic (more time → higher projection), never exceed the maximum, allocation stays within budget. **Pass.**
- Local `wrangler pages dev` with a mock Gemini server: all pages 200; likely (fresh + cached), plan, track, admin (401 without key, 503 when not configured); invalid subject/chapter rejected; AI-down path returns full plan with a friendly error. **Pass.**
- Browser checks (Chrome, desktop 1280 px light, mobile 390 px dark): no console errors; layouts verified by screenshot.
- Not testable from the build machine: real Gemini responses and the real Analytics Engine SQL API (no network access to them). First live deploy should run the checks in DEPLOY.md §6.

## Known issues / tech debt (Abroad)

- US only for now; UK (UCAS), Canada, Singapore etc. need different data and logic.
- No international-specific admit rates or ED admit rates (not in the compiled data); the AI report discusses them only qualitatively.
- Harvard, Princeton and a few others don't publish a CDS SAT range — shown as "no published SAT range".
- "Average net price" is for US families; international aid is shown separately when the college reports it.
- Essay scores come from an AI reader; they are consistent (fixed rubric, low temperature) but not calibrated against real admissions decisions. Calibrate with 20–30 essays of known quality before advertising the score.
- Essays go to Gemini; on the free tier Google may use them. The page says so before submitting.

## Known issues / tech debt (India)

- JoSAA 2026 data stops at round 5 (round 6 closes slightly higher), so chances are a little conservative.
- NEET uses MCC Round 1 only; later rounds and stray-vacancy rounds close at higher ranks. State-quota (85%) counselling is not covered — the page and the AI report say so.
- JEE marks → percentile depends on the shift; the scorecard percentile is always better.
- Category ranks are estimates unless the student enters the scorecard value.
- No CSAB special rounds, JAC Delhi, state engineering counselling, or AIIMS/JIPMER-specific internal quotas yet.
- Rebuild data each year: `python3 -I tools/build_josaa.py …` and `tools/build_mcc.py …`, then update ranks.json from the NTA notices.

## Known issues / tech debt (Boards)

- Chapter-level marks inside multi-chapter units are estimates (CBSE publishes unit totals only).
- No past-paper frequency data yet; "high-yield" is AI judgement grounded in the syllabus. Next improvement: add a `pyq` frequency table per chapter from the last 5 years' papers and feed it to the prompt.
- Soft rate limit uses the edge cache, so it is per data centre, not global.
- Subjects not yet covered: Class 10 Social Science, English, Class 12 CS and commerce subjects.
- `/admin` counts "visitors" as first visits per browser (localStorage), so clearing storage counts again.

## Progress

- 2026-12-17 · Boards v1.0 built and tested locally.
- 2026-12-17 · JEE/NEET v2.0 built and tested locally (data verified, engine tests, mock-Gemini end-to-end, desktop + mobile screenshots). 
- 2026-12-17 · Abroad v3.0 built and tested locally (data verified, engine tests, mock-Gemini end-to-end incl. invented-quote filtering, desktop + mobile screenshots). All three sections complete — ready for the single deploy.
- 2026-12-17 · v3.1: activities rating feeds the chances bands; affordability warning for public universities when aid is needed; AI report waits up to a minute with a notice; AI told not to state unverified statistics, plus a visible disclaimer.

- 2026-12-17 · v3.2: estimated chance % with full calculation on every US college; bands from the estimate (stellar profiles can reach Target at <15% colleges, never Likely under 25%); 'Competitive reach' / 'Long shot' labels and encouraging summary; JEE/NEET ≈% per row with explanations; AI report honest but encouraging.
