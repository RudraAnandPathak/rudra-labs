# Disha — free exam & admissions tools for Indian students

A Rudra Labs project. Three sections, all live in this release (v3.0):

| # | Section | Status |
|---|---------|--------|
| 01 | **Boards** — CBSE Class 10 & 12 blueprint, high-yield topics, study plan + AI report | ✅ v1.0 |
| 02 | **JEE / NEET** — rank estimate, college chances from official JoSAA/MCC closing ranks, AI counselling report | ✅ v2.0 |
| 03 | **Abroad** — US admission bands, admissions-officer essay grader, hook test | ✅ v3.0 (this release) |

**Principle:** formulas decide, AI explains. Every number (marks, hours, score ranges, priorities) is calculated by `public/assets/js/planner.js`. Gemini only explains those numbers and is told never to change them.

## What's in Boards v1.0

- **Marks blueprint** — official unit-wise marks (CBSE curriculum 2026-27), the paper's section design, and chapters ranked by marks.
- **High-yield topics** — per chapter, Gemini writes high-yield topics, how each is asked, 5 original practice questions, mark-losing mistakes and a night-before list. Cached for 7 days per chapter, so the same chapter is instant for everyone and costs no extra Gemini quota.
- **My study plan** — the student rates each chapter (Not started / Weak / Okay / Strong), sets days, hours/day and a target. The planner ranks chapters by marks gained per hour, allocates hours, keeps 25% for papers and revision, estimates the score range now vs after the plan, and lays out phases and weeks. Then an in-depth Gemini report explains it chapter by chapter, week by week, section by section, including exam-day strategy. Printable / save as PDF.
- **Works without AI** — if Gemini is down or out of quota, the blueprint and full plan still work; only the AI text waits.
- **Usage counting** — anonymous events (no cookies, no personal data) into Cloudflare Workers Analytics Engine, plus a private dashboard at `/admin/`.

Subjects: Class 10 Maths (Standard), Science · Class 12 Physics, Chemistry, Maths, Biology.

## What's in JEE / NEET v2.0

- **JEE:** section marks (P/C/M) or scorecard percentile → percentile range, CRL rank range, category rank (or the one from your scorecard), JEE Advanced eligibility. Add a JEE Advanced rank to include IITs.
- **College chances (JEE):** every IIT/NIT/IIIT/GFTI programme × quota × seat type from JoSAA (2026 round 5 latest, 2025 and 2024 finals for trend) — 13,250 cut-off rows, 1,005 programmes, 138 institutes. Home-state/other-state quota, female-only seats and PwD handled.
- **NEET:** section marks (P/C/B) or AIR → AIR range and percentile; MBBS/BDS All-India chances from MCC's 2026 Round 1 allotment list (421 colleges, AIQ + open seats + optional deemed + DU/IPU for Delhi students).
- **Chances:** Safe (85%+), Likely (55–85%), Reach (20–55%), Unlikely — from the gap between the student's rank and the closing rank, widened by how much that cut-off moved year to year and by the student's own rank uncertainty.
- **How to grow:** what-if cards (+10/+20/+30 marks or a better rank → how many more safe/likely options).
- **AI counsellor (Gemini):** in-depth report — standing, what each band means, 6–10 picks (dream/target/safety) chosen only from the list, choice-filling order, trade-offs, how rounds will move, how to improve, mistakes, next steps.

## What's in Abroad v3.0

- **Activities in chances:** Gemini rates your extracurriculars on a fixed 4-tier scale (with per-activity level, evidence, strengths, gaps and how to raise the tier); the tier moves bands only through published rules.
- **Admission chances (US):** 1,451 colleges with their admit rate and middle-50% SAT from each college's own Common Data Set (442 with SAT ranges; IPEDS where no CDS). Reach / Target / Likely from transparent rules (under 15% admit = Reach for everyone) with the exact reasons shown, an SAT bar against the middle 50%, need-blind-for-internationals flag, presets (Ivy League, Strong CS, Liberal arts), suggestions of targets/likelies that fit, and a Gemini counselling report (balance, ED strategy, aid reality, what to improve).
- **Essay review:** six-dimension rubric (Insight 25, Specificity 20, Voice 20, Structure 15, Prompt fit 10, Mechanics 10), scored 1–7 by Gemini with reasons; the overall /100 is a fixed formula. Strongest and weakest line, 8–15 line-by-line flags highlighted in the essay, "could anyone else have written this?", prompt / why-us check, top 3 revisions. Never rewrites. Quotes that don't exist in the essay are thrown away. Word, sentence, cliché and repetition checks run locally.
- **Hook test:** keep-reading verdict, hook type, four scores, what works / hurts, three directions to try (described, not written), traps to avoid, plus a local cliché check.

## Stack

Cloudflare Pages (static site + Pages Functions) · Workers Analytics Engine · Gemini API. No framework, no build step, no database. Fonts (Fraunces, Inter; OFL) are self-hosted.

```
public/                 static site
  index.html            home (3 sections)
  boards/index.html     Boards section
  india/index.html      JEE / NEET section
  abroad/index.html     Abroad section
  admin/index.html      private usage dashboard
  assets/js/planner.js  the planning engine (shared by browser + server)
  assets/js/boards.js   Boards UI
  assets/js/india-engine.js  rank + chances engine (pure functions)
  assets/js/india.js    JEE / NEET UI
  assets/js/abroad-engine.js  US bands, essay stats, rubric formula
  assets/js/abroad.js   Abroad UI
  data/cbse/*.json      subject data: units, marks, chapters, topics, paper design
  data/india/josaa.json JoSAA closing ranks (built by tools/build_josaa.py)
  data/india/mcc.json   MCC NEET-UG allotment closing ranks (tools/build_mcc.py)
  data/india/ranks.json NTA percentile/rank figures and NEET marks→rank anchors
  data/abroad/colleges.json  US colleges (tools/build_colleges.py)
functions/
  api/boards/plan.js    POST: recompute plan server-side + Gemini report
  api/boards/likely.js  POST: Gemini high-yield topics for a chapter (edge-cached 7 days)
  api/india/report.js   POST: Gemini counselling report for JEE / NEET
  api/abroad/essay.js   POST: essay review (not stored)
  api/abroad/hook.js    POST: hook test
  api/abroad/report.js  POST: US list counselling report
  api/track.js          POST: anonymous usage event
  api/admin/stats.js    GET: usage numbers (needs ADMIN_KEY)
  _lib/                 gemini client, http helpers, tracking
docs/                   deploy guide, architecture, data sources, known issues
tests/                  node tests/planner.test.mjs · node tests/india.test.mjs · node tests/abroad.test.mjs
tools/                  data build scripts (JoSAA, MCC, US colleges)
```

See **docs/DEPLOY.md** to put it live.
