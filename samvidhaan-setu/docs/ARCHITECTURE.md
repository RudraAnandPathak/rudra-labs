# Architecture

```
Browser (React SPA)  ──static──▶  Cloudflare Pages (dist/, public/data/*.json)
        │
        └──POST /api/ask──▶  Pages Function functions/api/ask.ts
                                 ├─ loads /data/corpus.json through env.ASSETS (cached per isolate)
                                 ├─ shared/retrieval.ts   BM25 + Article-number boost + coverage gate
                                 ├─ env.AI.run(model)     Workers AI (optional binding)
                                 └─ shared/grounding.ts   JSON parse, citation validation, extractive fallback
```

## Decisions

| Decision | Reason | Trade-off |
|---|---|---|
| Static JSON datasets, no database | Data is read-only and small (~4.5 MB raw); no D1/R2 cost or failure modes | Office-holder file is ~1.9 MB (compressed in transit); updates need a rebuild |
| Custom CSS instead of Tailwind | Few dependencies, small CSS (7 KB) | Deviates from the original spec's Tailwind suggestion |
| BM25 over a prebuilt corpus, not embeddings | No extra service or cost; deterministic; easy to audit | Weaker on paraphrased questions than embeddings |
| Mechanical answer validation | The model is untrusted: quotes must be verbatim substrings of retrieved text; named Articles/cases must appear in sources; else sources-only | Stricter than needed at times, so some valid answers fall back to passages |
| Client-side document parsing | Privacy: documents never leave the browser | Large PDFs are slow; no OCR |
| Tile map instead of boundary map | Avoids boundary licensing and legal-border issues | Less familiar than a real map |
| d3-force (layout run once, rendered with React SVG) | Small, accessible (focusable nodes) | No node dragging |

## Samvidhaan Says pipeline

1. Reject empty or >500-character questions.
2. Retrieve top 6 chunks. Refuse when the best score is below `MIN_SCORE` or fewer than 60% of question words are covered by the top 3 chunks.
3. If the AI binding is absent or errors → extractive answer (verbatim passages).
4. Otherwise call the model with the chunks and a strict JSON contract; validate; on any failure → extractive answer with a notice.
5. Always attach the disclaimer; attach legal-status notices (e.g. Article 124A struck down).

Corpus: Article chunks (≤1,800 chars, split at clause markers), 49 judgment summaries, 106 amendments, 14 Act pointers, 8 law-change items. Plain-language explanations are deliberately **not** retrievable, so the assistant cannot cite its own simplifications.

## Security

`public/_headers` sets CSP (self only; blob workers for pdf.js), X-Frame-Options, nosniff, referrer and permissions policies. The function accepts POST only, validates input, and applies a best-effort per-isolate rate limit (8/min/IP). **Add a Cloudflare WAF rate-limiting rule for `/api/ask`**; the in-memory limit is not shared across isolates. No secrets are used in code; the AI binding is configured in Cloudflare.


## 2.0 Wave 1: AI provider layer
`shared/ai/provider.ts` (contract), `gemini.ts` (REST generateContent, x-goog-api-key header, timeout, retry with backoff, 400 fallback to plain body, no temperature), `workers-ai.ts`, `router.ts` (ordered fallback, 60 s cool-down after auth/rate-limit failure). `shared/says.ts` runs: language detect (`shared/hindi.ts`) > retrieval (BM25 + Hindi keyword map + follow-up context) > one model call > claim-level validation (ids retrieved, verbatim quotes, provisions vs judgments, Articles/Sections/case names in every prose field) > structured answer, otherwise source passages. At most one model call per question; the second provider is only called when the first fails. Corpus now 774 chunks (+ rights guides, glossary terms).

## 2.0 visual redesign
Stone/indigo/marigold palette; Young Serif headings, Public Sans body, Noto (Devanagari) fallbacks, all self-hosted through `@fontsource/*` packages (free, no external requests; CSP unchanged). Home hero is a bridge of nine Articles (`src/components/Arch.tsx`, headings read from the loaded Constitution data). Header uses grouped dropdown navigation (hover, keyboard focus, stacked on mobile). Legacy CSS variable names are kept as aliases. One motion only: the bridge stones settle on load, disabled under `prefers-reduced-motion`. Favicon redrawn as an arch.
