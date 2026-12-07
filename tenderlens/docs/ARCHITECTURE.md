# Architecture

## Shape

```
Browser (Next.js static export)
  ├─ reads PDF/DOCX/TXT locally (pdf.js worker, mammoth)
  ├─ runs the rules engine (lib/core)  ← same code the tests run
  ├─ builds PDF/DOCX/CSV reports locally
  └─ calls /api/* with header x-workspace-key
Cloudflare Pages Functions (functions/api)
  ├─ validates (magic bytes, size, zod), rate-limits, stores
  ├─ D1: metadata, analyses, checklists, profile, activity, rate-limit counters
  ├─ R2: original files, extracted page text, reports
  └─ Gemini REST proxy: extract / ask / summary (key never leaves the server)
```

## Why analysis runs in the browser

Cloudflare's free Workers plan allows about 10 ms CPU per request. Parsing a large PDF or running the clause extractor on hundreds of pages would exceed that. The browser has no such limit, and it keeps the document local until the user chooses to save it. The server therefore validates and stores; it does not parse. This is a deliberate trade-off:

- Good: no CPU-limit failures, no paid plan needed, document text stays local for the rules-only path.
- Cost: the server trusts the browser's extracted text. It re-checks the file type from the first bytes and the size, validates the shape of everything with zod, and the AI endpoints load text from R2 (what was stored), not from the request. A malicious client can only store wrong text in *its own* workspace.

## Anonymous workspaces

There are no accounts. The browser creates 256 random bits and sends them as `x-workspace-key`. The server stores only `SHA-256("tenderlens-workspace:" + key)` as the workspace id, so the stored id cannot be turned back into the key. Every query is scoped by that id; a wrong id returns 404 (tested). Consequences, stated in the UI: whoever has the key has the workspace; clearing site data loses it.

## Engine (`lib/core`)

Pure TypeScript, no DOM or Workers APIs, so it runs in the browser, in Functions and in Vitest.

- `text.ts`: clause splitting (key-value lines, bullets, headings, sentences), repeated header/footer removal, prompt-injection clause detection
- `money.ts`, `dates.ts`: Indian number grouping, lakh/crore, dd/mm/yyyy, IST; deadline status
- `rules.ts`: the 20 fields, eligibility requirements, risk flags. Every entry carries evidence {page, section, quote}
- `eligibility.ts`, `bid.ts`, `checklist.ts`, `deadlines.ts`, `compare.ts`: decision aids built only on extracted data and the user's profile
- `retrieval.ts`: BM25 with a small synonym list and a relevance rule, used before any AI call
- `grounding.ts`, `ai.ts`: prompts, zod schemas, and the verification that discards unsupported AI output

## AI use and guards

Gemini is optional and off by default. When on:

1. **Extraction**: the model returns fields with a verbatim `quote` and `page`. The server keeps an entry only if the quote is found in the stored text and any amount, percentage or date matches the quote. Everything else is discarded and counted.
2. **Questions**: retrieval picks passages first. If none is relevant, the answer is "not in the document" and Gemini is not called. Otherwise the model sees only those passages and must cite them; an answer is rejected if a citation is invalid or any figure is not in the cited text.
3. **Summary**: written from already-extracted facts, rejected if it contains a figure those facts do not.

Document text is wrapped as untrusted data in every prompt and the system prompts tell the model never to follow instructions inside it. This reduces, not eliminates, prompt-injection risk; the validation above is what stops a manipulated answer from being shown as fact.

## Security summary

- Files: extension + magic-byte check, 15 MB default cap, 500 pages, 2.5M characters; originals are served only as attachments with `nosniff` and a sandbox CSP.
- API: same-origin only by default (`ALLOWED_ORIGINS` to widen), JSON size limits, zod validation, per-workspace rate limits (uploads, reports, AI hourly and daily).
- Secrets: `GEMINI_API_KEY` is a server secret. `.env.example` holds placeholders only.
- Spreadsheets: CSV cells starting with `= + - @` are neutralised.
- Headers/CSP: see `public/_headers` (self-only scripts, styles, connect; workers from self/blob).

## Data model

See `migrations/0002_tenderlens.sql`. Deleting is two-step: soft delete (restorable) and permanent purge, which also deletes R2 objects. "Delete all my data" requires the exact confirmation text.
