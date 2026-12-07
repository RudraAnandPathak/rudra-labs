# Module status

Prepared 2026-11-27. Generated from `data/curated/module-status.json` by `npm run build:data`. A module is "fully tested" only if its logic and its user-facing behaviour were exercised by tests that were actually run.

## Fully implemented and tested (3)

| Module | Notes | Tests run |
|---|---|---|
| Constitution Explorer & Article pages | 486 Article records with original text, plain-language explanation (83 Articles), cross-references, linked judgments, legal-status flags. Text has ~30 minor residual extraction fragments (disclosed). | Data validation; 6 UI render tests; headless-Chrome screenshot; reproducible build check |
| RTI Assistant | Draft generator with Section references; no submission. Fee and format differ by authority (stated). | Unit tests of draft; UI test |
| Quiz Arena | 57 questions (40 curated, 17 generated from headings). Scores in localStorage only. | Unit tests; full-round UI test |

## Implemented but partially tested (18)

| Module | Notes | Tests run |
|---|---|---|
| Fundamental Rights, DPSP & Duties | Lists Parts III, IV, IVA grouped by sub-heading with links. Not separately tested beyond data validation and typecheck. | Data validation only |
| Constitution Visualizer (graph) | d3-force graph of Article cross-references, related Articles and judgments. Cross-references come from text mentions only. | Build + screenshot; no interaction tests |
| Amendment Tracker | All 106 amendments with provisions and objectives. Act year/title is unresolved for ~60 rows; 105th/106th text not merged into Articles. | Render test; data validation (106 rows, order) |
| Samvidhaan Says (grounded answers) | Retrieval, citation checks, refusal, extractive fallback, rate limit and input validation work. The live Workers AI call has NOT been exercised (no Cloudflare credentials in the build environment); the AI-failure fallback was exercised. | 19 unit tests with a mock AI binding; local wrangler run for HTTP behaviour; UI tests with mocked API |
| Act Explorer | 14 Acts as summaries and official links. Section pointers only where certain. | Data validation |
| Judgment Explorer & Timeline | 49 curated landmark cases with issue, holding, outcome, significance. Summaries were written by hand and have not been checked by a lawyer against the full judgments; 4 citations are left blank. | Render and filter tests; data validation |
| Legal Dictionary & Term Translator | 36 terms; paste text to highlight terms. | Unit tests of annotate(); no page test |
| Document Explainer | Client-side PDF/DOCX/TXT reading with pattern-based findings. No OCR for scanned PDFs. Not an AI summary. | Unit tests of analysis; DOCX and PDF parsed in Node; browser file-upload path not tested |
| Know Your Rights (13 topics) | 13 topics with legal basis, steps, where to go, evidence, cautions. Content has not been reviewed by a lawyer. | Render test; data validation |
| Case Study Lab | 6 scenarios with analysis linked to cases and Articles. | Data validation (case links) |
| Government Services Navigator | 8 official services and helplines. | Data validation |
| Know Your Government | Branch overview, 13 institutions, top office holders. | Data validation |
| Civic Observatory | Four simple descriptive charts. No time series or external datasets. | None |
| Legal Research Explorer | Graph of judgments and Articles; limited to the curated set. | Build + screenshot |
| Personalised Learning Summary | Built from localStorage (opened Articles, quiz stats). | None |
| Report Generator | Print-to-PDF and CSV for three report types with sources, date and method. | CSV escaping unit test only |
| Data pipeline & validation | Scripts for Constitution, amendments, office holders and build-all; validate-data checks integrity. Office-holder and amendment scripts depend on live Wikipedia pages and are not unit-tested. | fetch-raw + build reproduced identical output; validate-data passes |
| Cloudflare Pages config & release package | wrangler.toml, _headers, _redirects, Pages Function. Not deployed. Rate limiting is per-isolate best effort; add a Cloudflare WAF rule. | Local wrangler pages dev: routes, headers, API errors, rate limit |

## Partially implemented (4)

| Module | Notes | Tests run |
|---|---|---|
| Legal Aid Finder | Explains eligibility and how to reach legal services authorities. There is no district-level directory or search. | None |
| Janpratinidhi (office holders) | 4,604 records: Union/constitutional posts, ministers, 543 Lok Sabha, 244 Rajya Sabha, 28 of 31 State/UT Assemblies, CMs, Deputy CMs, Governors/LGs. Secondary source, unverified against ECI. No District/Block/Gram Panchayat/municipal data and no boundary map (tile map used). Madhya Pradesh, Odisha and Punjab assembly lists withheld by the quality gate. | Render, filter, profile and map tests; data validation; 2 recent changes spot-checked against news |
| Law Change Monitor | A hand-curated list with status and sources as of 27 Nov 2026. There is no automated monitoring or alerting. | Data validation |
| Accessibility audit | Semantic HTML, labels, skip link, focus styles, text alternatives for graphs. No automated WCAG audit (e.g. axe) or screen-reader test was run. | None |

## Not implemented (3)

| Module | Notes | Tests run |
|---|---|---|
| Bare Act Reader | Act texts are not reproduced; users are sent to India Code. Reasons: licensing/accuracy and time. | n/a |
| Hindi / multilingual UI | Dropped by the project owner for this release. | n/a |
| MapLibre boundary map | Replaced by a tile map to avoid boundary-licensing and legal-border issues. | n/a |
