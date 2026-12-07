# Report Studio

## What a report is

A report is **assembled by code**, not written by a language model, from the metadata and abstracts of the papers in your collection (1–40 papers, kept in your browser's local storage). Sections you can switch on or off:

1. Scope and method
2. Papers reviewed (table)
3. What each paper reports: verbatim abstract sentences labelled objective / method / finding / limitation / question, plus an evidence note; “not stated in the abstract” when nothing matches
4. Comparison across papers (needs 2+): years, study kinds, methods, and pairwise relations from the index (shared topics, references, direct citation)
5. Possible disagreements: only when the comparison rule fires (see Methodology); otherwise “No opposing findings were detected in the abstracts. This does not show that the papers agree.”
6. How to read this report (fixed caveats)
7. References: authors, year, title, venue, DOI link

An optional author note is shown as uncited author text.

## Traceability

`auditReport` runs before you export and the result is shown:

- every `[n]` citation resolves to a listed reference;
- every quoted sentence is found word-for-word (whitespace-normalised) in the cited paper's abstract.

If either fails, the preview says so. The tests include a case with a fabricated quote and a dangling citation and confirm that the audit fails.

## Formats

| Format | How | Notes |
|---|---|---|
| PDF | jsPDF in the browser (lazy-loaded) | built-in Latin-1 fonts, so other characters are transliterated by `pdfSafe` (for example Greek letters become words, arrows become `->`); the interface says so |
| Word (.docx) | `docx` library in the browser | keeps all characters |
| Markdown | plain text | |

Nothing is uploaded. Exports are generated in your browser.

## Limits

- Only abstracts are used; limitations stated only in full texts are invisible.
- The “possible disagreement” rule is conservative and will miss most real disagreements.
- PDF layout is functional, not typeset: tables are simple, there is no figure support.
- Verified in Chrome only (see TESTING).
