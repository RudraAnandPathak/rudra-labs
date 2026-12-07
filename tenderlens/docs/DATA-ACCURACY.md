# Data accuracy

TenderLens is a reading aid. This page says how its values are produced, what stops it making things up, and where it can still be wrong.

## Where values come from

1. **Rules engine (always on).** Splits the document into clauses and reads values with patterns: labelled lines ("EMD: ..."), headings, amounts (Indian grouping, lakh, crore), percentages, dates (dd/mm/yyyy, IST), certification names. Each value keeps `{page, section, quote}`.
2. **Gemini (optional).** Asked for the same fields as JSON, each with a verbatim quote and page.

## What is rejected

- An AI value is kept only if its quote is found in the stored text of the stated page (whitespace-normalised), and any amount, percentage or date in the claim matches the quote. Otherwise it is discarded and counted ("N values were discarded").
- Values the rules engine already found are never replaced by AI values.
- Clauses that look like instructions to an AI ("ignore previous instructions", "reveal your prompt") are filtered out of extraction.
- Missing information is shown as "Not specified". Dates and amounts are never estimated, shifted or defaulted.
- Chat answers need a valid citation and every number in the answer must appear in the cited passage.

## Labels you will see

| Label | Meaning |
|---|---|
| Amber `p.N` tab | The page the value came from; opens the exact words |
| AI-interpreted | Written by Gemini; its quote exists in the document |
| Not specified | The document does not say, or the engine could not find it confidently |
| Your entry (unverified) | A figure you typed in the company profile; never checked |
| AI-written (summary) | Generated from extracted facts; check the sources |

## Known weak spots

- **Tested only on fictional documents** built for this project. Real tenders use many layouts, annexure styles and phrasings; recall will be lower than on the samples and some clauses will be missed or mis-grouped.
- **Multi-column PDFs and tables** are read line by line; table cells can run together.
- **DOCX/TXT have no pages**, so "page" means a part of the document (about one screen of text).
- **Scanned PDFs** have no text layer; TenderLens reports this and does not OCR.
- **Corrigenda and extensions** are only noticed when the document itself mentions them; TenderLens warns but cannot fetch updates.
- **Eligibility** compares numbers and names. Clauses with exceptions, alternatives or relaxations may be summarised imperfectly; the original wording is one click away.
- **Money in non-rupee currencies** and unusual units are not handled.

Always confirm with the issuing authority.
