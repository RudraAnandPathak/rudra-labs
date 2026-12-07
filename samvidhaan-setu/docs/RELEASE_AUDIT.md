# Final release audit – 27 November 2026

Nothing has been deployed or published. This lists what was executed and what was not.

## Executed, with results
| Check | Result |
|---|---|
| `npm run build:data` | OK: 49 judgments, 57 quiz questions, 725 corpus chunks |
| `npm run validate:data` | OK: 486 articles, 106 amendments, 13 rights topics, 4,604 office holders; no errors |
| `npm run typecheck` (tsc, strict) | 0 errors |
| `npm test` (vitest) | 52 of 52 passed: 19 grounding/retrieval, 15 logic, 2 file-parser, 16 UI |
| `npm run build` | OK; JS 310 KB (101 KB gzip) plus lazy chunks for pdf.js and mammoth |
| `fetch-raw` + `build-constitution` | Re-fetched sources and rebuilt: output byte-identical (md5) |
| Local `wrangler pages dev` | SPA fallback 200; `/data/*.json` 200; GET /api/ask 405; invalid JSON 400; >500 chars 400; off-topic question refused; 4th request in quick succession 429; CSP, X-Frame-Options, nosniff headers present; AI call failed (no credentials) and fell back to sources-only as designed |
| Headless Chrome screenshots | Home, Article 21, Visualizer, Janpratinidhi at 1280 px and Home at 390 px: layout OK |
| Spot checks of live facts | Karnataka CM (D.K. Shivakumar, sworn in 3 Jun 2026) and Bihar CM (Samrat Choudhary, sworn in 15 Apr 2026) match news reports |
| Secret scan | No keys, tokens or credentials in source or config |
| `npm audit` (production) | 2 moderate findings in `react-router` 6.30.6 (open redirect via backslash in links with user-controlled URLs; SSR hydration issue). The site has no SSR and passes only its own paths to links (the API link helper also rejects `//` and backslashes). The fix is react-router 7, a breaking upgrade that was not made without approval. Dev-only advisories (esbuild, vitest, wrangler dependencies) are not shipped. |

## Bugs found and fixed during testing
* Retrieval answered nonsense questions from single-word matches: added a coverage gate (60% of question words) and a higher score floor; regression test added.
* Office-holder names contained "since <date>" text and one lost its first letter; fixed in the script and the data; `validate-data` now rejects it.
* A stale background run overwrote a fixed data file; discovered by `validate-data`.
* A misleading "source check failed (ai-error)" message when the AI call itself failed; now says the service did not respond.

## Not executed (do not assume these work)
* **Live Workers AI call** (`mode: ai-grounded` against a real model).
* Deployment to Cloudflare Pages; Cloudflare WAF rule.
* Browser file-upload path of the Document Explainer (parsers were tested in Node only).
* Automated accessibility audit (axe/Lighthouse) and screen-reader testing; cross-browser and real-device testing; load testing.
* Review of legal content by a qualified lawyer; verification of office holders against ECI/Digital Sansad.
* Print-to-PDF output of reports was not visually inspected.

## Deviations from the specification (disclosed)
* Custom CSS rather than Tailwind.
* No MapLibre boundary map; tile map used.
* English only (Hindi dropped by the project owner).
* No Bare Act texts; no District/Block/Gram Panchayat data.
* ECharts not used; simple bar charts in CSS.

## Recommended next steps
1. Deploy to a Cloudflare Pages preview, bind Workers AI, run the curl test in `DEPLOYMENT.md`, and confirm `ai-grounded` answers; adjust `AI_MODEL` if needed.
2. Have a lawyer review the 49 judgment summaries and 13 rights guides.
3. Replace Wikipedia-based office-holder data with ECI/Digital Sansad data where bulk access is available.
4. Run an accessibility audit; upgrade to react-router 7 after review.
