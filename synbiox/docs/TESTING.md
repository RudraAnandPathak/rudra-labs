# Testing record (2 December 2026)

Everything below was actually run in the build environment against the live public APIs. Gemini could not be called for real because no API key was available.

## Automated checks
| Check | Command | Result |
|---|---|---|
| TypeScript (frontend + Functions/server) | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` | Pass, 0 errors, 0 warnings |
| Unit tests | `npm test` | **32/32 pass**: query builders, PubMed XML parser, Europe PMC normaliser, MedlinePlus section parser, trials URL builder and normaliser, file-type detection, real PDF and DOCX extraction, chunking, BM25 retrieval, citation validation, untrusted-text fencing, JSON parsing, Gemini client with mocked network (model fallback, header auth, 429 mapping, invented-citation removal), validators, UniProt normaliser, CSV injection guard, BibTeX, PDF-safe text, library link integrity |
| Production build | `npm run build` | Pass: 19 static routes, ~6 MB output |
| Live API smoke test | `npm run smoke` against `wrangler pages dev` with local D1 + R2 | **21/21 pass** (Europe PMC, PubMed, Open Targets, MedlinePlus, NCBI Gene, Ensembl, UniProt, ClinicalTrials.gov, openFDA, WHO GHO, RCSB, PubChem, Reactome search, graph expansion with provenance) |

## Browser tests (Playwright + headless Chrome, full local stack)
- **All 20 pages** loaded at 1440×900 with **no JavaScript errors**. The only console error came from the intentional 404 test page.
- **Mobile (390×844)**: landing, dashboard, research, disease, graph and observatory loaded without errors and screenshots were reviewed.
- **Publication search**: 10 results, Save, Compare (tray shows "Compare 2"), Next page, and PubMed provider with review filter.
- **Knowledge graph**: seeded from URL, searched "imatinib", expanded, then expanded ABL1 from the side panel (49 entities, 54 relationships). Path finding found IMATINIB to a disease, and "View evidence" showed the ChEMBL mechanism text. A bug where the canvas container collapsed to 0 px height was found and fixed.
- **Document upload**: PDF uploaded and extracted (also tested via API: PDF 2 pages, DOCX, TXT; a fake `.pdf` was rejected).
- **AI flows without a key**: the analyst, comparison and assistant all show the clear "AI not configured" state.
- **Reports**: PDF (38 KB, 3 pages, rendered and inspected) and DOCX (14 KB) downloaded. BibTeX export from the workspace works.
- **Observatory**: map and 185-country ranking rendered; switching indicator to under-five mortality worked; research-activity tab loaded.
- **Visual lab**: molecule (PubChem), AlphaFold model with pLDDT, cell organelle selection, neuron, mitosis stepper and PDB 1TUP all rendered.
- Security: cross-origin POST rejected (403), invalid NCT id rejected (400), unknown route 404, security headers and CSP served.

## Not tested, or only partly tested
- **Real Gemini responses.** The request format follows the documented `generateContent` REST API and is unit-tested with a mocked network, but no live call was made. After setting `GEMINI_API_KEY`, test the analyst, comparison, term explainer and assistant once. If the model name is rejected, set `GEMINI_MODEL` to a model listed for your key.
- **Reactome diagram images** returned HTTP 429 from this build environment, so the image fallback message was what got tested. Reactome search works.
- **Real Cloudflare deployment** (remote D1/R2, edge caching) was not performed; it was tested with `wrangler pages dev` and local D1/R2 simulation.
- Accessibility was checked by implementation review plus keyboard-reachable controls; no automated axe audit or screen-reader session was run.
- Mobile was tested in an emulated viewport, not on physical devices. 3D scenes were tested with SwiftShader software WebGL.

## Known limitations
- Europe PMC latency varies (from under 1 s to more than 30 s observed). Requests use long timeouts and a retry, and results are cached, but some first loads are slow.
- Research-activity counts by country use free-text affiliation matching and are approximate (documented in the UI).
- "Trending topics" uses a fixed watch-list rather than automatic topic discovery.
- MedlinePlus summaries appear only when the topic title matches the disease name, so rare diseases often have none.
- Workspace data is per browser (localStorage), as specified. Uploaded document passages expire after 7 days.
- jsPDF's built-in fonts are Latin-1, so Greek letters and some symbols are transliterated in PDF exports (DOCX keeps them).
