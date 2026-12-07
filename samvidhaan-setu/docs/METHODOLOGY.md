# Methodology

## Constitution text
`scripts/build-constitution.mjs` parses the mirror's text files. Steps: remove page-number and header noise; repair words split across lines using corpus-frequency checks plus a 19-item manual list; detect Articles by number with a monotonic ordering rule; split headings from bodies; mark repealed/omitted Articles; add headings missing from the source (e.g. 124A–C, 269A, 338B, 371J); extract "article N" cross-references; attach Part III sub-headings from the cross-check dataset; compare 42 Articles in 1–35 to the independent dataset. Output includes a quality report (`data/quality-report.json`). Known residue: ~30 minor fragments; wholly repealed Articles 232, 238 and 379–391 are absent.

Legal-status flags are added by hand and cited: Articles 124A–124C (99th Amendment) were struck down on 16 Oct 2015; Article 370 was modified by 2019 orders upheld on 11 Dec 2023. The 105th and 106th Amendments post-date the text snapshot and are flagged on affected Articles rather than merged.

## Amendments
Parsed from Wikipedia's table (106 rows). Act titles carry a year only where it could be resolved from source text (46 of 106); others are labelled "year not verified" and never guessed.

## Office holders
`scripts/update-officeholders.mjs` reads Wikipedia list pages through the API with throttling and back-off. Each State Assembly page is accepted only if the parsed seat count is 85–105% of sanctioned strength and members are de-duplicated by constituency; otherwise the assembly is reported "not-available". Lok Sabha rows are de-duplicated by State + constituency (543). Names are cleaned of date text. Each record stores position, jurisdiction, constituency, party, since, source URL and retrieval date. Two recent changes (Karnataka and Bihar Chief Ministers) were spot-checked against news reports; no systematic verification against official rolls was done.

## Curated content
Judgment summaries, rights guides, glossary and scenarios were written by hand from public knowledge of the cases and statutes, and checked by `validate-data` for structure and internal links only. **They have not been reviewed by a qualified lawyer.** Where a citation could not be stated with confidence it was left blank rather than guessed (4 judgments).

## Quiz
40 curated questions plus 17 generated mechanically from Part III headings ("Which Article is headed …").

## Testing
`npm test` runs 52 tests: retrieval and grounding (with a mock AI binding), analysis/RTI/quiz logic, DOCX/PDF parsing in Node, and React render/interaction tests against the real data files. `npm run validate:data` checks the data. See `docs/RELEASE_AUDIT.md` for what was and was not executed.
