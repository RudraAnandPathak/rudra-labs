# Known limitations

## Data
- The index is a **stratified sample** (20,792 works) of open-access, English-language works with abstracts. Not being in it means nothing. Counts of papers per year or field in the index describe the sample, not the world.
- Open-access and English-only filtering skews toward some fields and regions.
- Abstracts only. Full texts are never read, so limitations or caveats found only in full texts are invisible.
- 69 in-index citation edges (0.17%) run backwards in time by more than one year. The cause was not investigated.
- Citation counts shown as “provider” numbers are OpenAlex's global counts at retrieval time; “in index” counts are lower by construction.
- Data is a snapshot (2026-11-27); nothing updates automatically.
- Semantic Scholar and CORE are not used.

## Search and analysis
- Semantic search is **LSA**, weaker than neural embeddings; paraphrases without shared vocabulary are missed.
- The seven-section paper reading is rule-based. It will miss unusual phrasing and can mis-assign a sentence. Cue words are shown so you can judge.
- Evidence signals (hedging, strong wording, study kind) are word-list heuristics.
- Discipline classification is a coarse rule on OpenAlex's field/subfield. Example: a classic social-psychology methods paper is classed Mathematics because its topic sits in a statistics subfield. Each paper has exactly one discipline.

## Trends
- Labels describe publication volume only.
- OpenAlex applies its topic classifier retroactively; very large ratios for new categories partly reflect the category.

## Comparison and assistant
- The disagreement rule is conservative; most real disagreements will not be flagged.
- The assistant sees at most 8 abstracts of up to 1,400 characters each. It can only reflect those. If the retrieved set is off-topic, the answer will be too (the retrieval fallback and the “nothing relevant” path reduce but do not remove this).
- The language model path depends on the Google Gemini API, a valid `GEMINI_API_KEY` and the configured model being available to your key. Without them the assistant is extractive only.
- Questions and the retrieved abstracts are sent to Google. On Google's free tier they may be used to improve Google's products; the paid tier states they are not (check the current terms).
- Gemini free-tier rate limits vary by model and are shown in Google AI Studio; heavy use can hit them, in which case answers fall back to retrieval.

## Reports
- Abstract-level evidence only; simple layout; PDF uses Latin-1 fonts so some symbols are transliterated.

## Platform
- Rate limiting is per isolate and best effort; add a WAF rule.
- Tested in Chrome only. Accessibility basics were used (labelled inputs, roles, text alternatives for charts) but nothing was audited with assistive technology or checked against WCAG.
- The graph exposes `window.__cy` (Cytoscape instance) as a testing handle.
- Collection data in `localStorage` is lost if the browser clears it or storage is blocked; the app still works.
