# SynBioX: Where Science Connects

*A Rudra Labs product, project 15.*

SynBioX is a biomedical research platform for education and research. It connects publications, diseases, genes, proteins, drugs, clinical trials and public-health data, and its signature feature is an interactive knowledge graph in which every relationship links to its evidence. It includes a Gemini-powered research analyst and an assistant that answers from retrieved sources.

> For scientific education and research only. SynBioX does not provide diagnosis, treatment or personal medication advice.

## What is in the box

| Area | Route | Live sources |
|---|---|---|
| Landing page (3D helix, live stats, live search preview) | `/` | Europe PMC, ClinicalTrials.gov, UniProt |
| Dashboard (recent research, trending topics, trial updates, your activity) | `/dashboard/` | Europe PMC, ClinicalTrials.gov |
| Research explorer (keyword/title/author/date/type/category filters, sort, pagination, save, compare) | `/research/` | Europe PMC, PubMed (NCBI E-utilities) |
| Publication page + **AI research analyst** (beginner / research modes, term explainer) | `/research/paper/?id=MED:…` | Europe PMC + Gemini |
| Research comparison engine (metadata table + AI matrix, agreements, disagreements) | `/compare/` | Gemini |
| Disease intelligence | `/diseases/` | Open Targets (EFO/MONDO, HPO), MedlinePlus, Europe PMC, ClinicalTrials.gov |
| Gene & protein explorer | `/genes/` | NCBI Gene, Ensembl, UniProtKB, Open Targets (GO, Reactome) |
| Drug intelligence | `/drugs/` | openFDA labels, Drugs@FDA, FAERS; ChEMBL via Open Targets |
| Clinical trial explorer (search, filter, compare up to 4, full record) | `/trials/` | ClinicalTrials.gov API v2 |
| **Biomedical knowledge graph** (Cytoscape.js) | `/graph/` | Open Targets, ChEMBL, UniProt, GO, Reactome, ClinicalTrials.gov, Europe PMC |
| AI research assistant (PDF/DOCX/TXT upload, retrieval-grounded Q&A, checked citations) | `/assistant/` | Europe PMC + your documents + Gemini |
| Knowledge library (33 editorial topics, 28 glossary terms, live research per topic) | `/library/` | Editorial + Europe PMC |
| Global observatory (world map, trends, rankings; research output by country) | `/observatory/` | WHO GHO, Europe PMC |
| Visual lab (DNA, cell, neuron, mitosis models; real PDB/AlphaFold/PubChem/Reactome data) | `/visual-lab/` | RCSB PDB, AlphaFold DB, PubChem, Reactome |
| Reports (PDF, DOCX, CSV) | `/reports/` | Your workspace |
| Personal workspace (saved, collections, notes, history, BibTeX/CSV/JSON export, import) | `/workspace/` | Browser localStorage |

## Architecture

```
Browser ──► Cloudflare Pages (static Next.js 16 export: React 19, Tailwind 4, R3F, Cytoscape, Recharts, 3Dmol)
        └─► /api/*  Cloudflare Pages Functions (Workers runtime) ── functions/api/[[route]].ts → server/routes.ts
                     ├─ D1 (DB):   API cache, AI result cache, durable rate limits, uploaded-document passages
                     ├─ R2 (FILES): original uploaded documents (7-day expiry metadata)
                     └─ upstream:  Europe PMC · NCBI · UniProt · Ensembl · Open Targets · ClinicalTrials.gov · openFDA · WHO GHO · RCSB · AlphaFold · PubChem · Reactome · MedlinePlus · Gemini
```

Why Pages + Functions: it is the same Cloudflare deployment model as your other Rudra Labs sites. Functions run on the Workers runtime, so this satisfies "backend on Cloudflare Workers", with one deploy command for frontend and API. See `docs/ARCHITECTURE.md`.

Key design rules:
- **Secrets never reach the browser.** All third-party calls, including Gemini, happen in the Function. The Gemini key is sent in the `x-goog-api-key` header, never in a URL.
- **No fabricated data.** Every module shows its source and retrieval time. Missing annotations are shown as missing. Graph edges carry evidence text and a provenance link. AI citations are checked server-side against what was actually retrieved, and unknown labels are removed.
- **Graceful degradation.** Each upstream is wrapped with a timeout and one retry. Partial pages render with a clear note when one source is down. AI endpoints return `503 ai_not_configured` if no key is set, and every data feature still works.
- **Colour semantics.** Cyan marks live data and actions. Violet is reserved for AI-generated content.

## Local development

Requirements: Node 20+ (tested on Node 22) and a Cloudflare account for deployment.

```bash
npm install
cp .env.example .dev.vars            # add GEMINI_API_KEY to enable AI locally
npm run db:migrate:local             # creates local D1 tables
npm run build                        # static export to ./out
npm run pages:dev                    # http://localhost:8788 (frontend + API + local D1/R2)
npm run smoke                        # 21 live API checks against the running server
```

`npm run dev` (Next dev server) serves the UI only. The API needs `pages:dev`.

## Deploying to Cloudflare

```bash
npx wrangler login
npx wrangler d1 create synbiox-db                 # copy database_id into wrangler.toml
npx wrangler r2 bucket create synbiox-files
npm run db:migrate:remote
npx wrangler pages project create synbiox --production-branch main
npx wrangler pages secret put GEMINI_API_KEY --project-name synbiox
npm run deploy                                    # build + wrangler pages deploy out
```

Optional secrets: `NCBI_API_KEY`, `NCBI_EMAIL` and `OPENFDA_API_KEY` raise upstream rate limits. `GEMINI_MODEL` is a plain variable in `wrangler.toml` (default `gemini-3.5-flash`; it falls back to `gemini-flash-latest` if that model is unavailable). After deploying, run `node scripts/api-smoke.mjs https://synbiox.pages.dev`.

If you deploy from the dashboard instead, bind D1 as `DB` and R2 as `FILES` under *Settings → Functions*, set the build command to `npm run build` and the output directory to `out`.

## Scripts

| Script | Purpose |
|---|---|
| `npm run typecheck` | TypeScript for the frontend and the Functions/server code |
| `npm run lint` | ESLint (Next + TypeScript + React hooks rules) |
| `npm test` | Vitest unit tests (32) |
| `npm run build` | Static export to `out/` |
| `npm run pages:dev` | Full local stack with Wrangler |
| `npm run smoke [url]` | Live API checks |

## Documentation

- `docs/API.md`: every endpoint, its parameters, sources, caching and errors
- `docs/ARCHITECTURE.md`: structure, data-integrity rules, security, caching and rate limits
- `docs/ENVIRONMENT.md`: environment variables and bindings
- `docs/TESTING.md`: what was tested, how and with what result, plus known limitations
- `schema.sql` / `migrations/`: D1 schema

## Project layout

```
functions/api/[[route]].ts   Pages Function entry (router, origin guard, error boundary)
server/                      Workers-side code: core (fetch/cache/rate limit), validate, ai, documents, graph, routes
server/sources/              One module per upstream (publications, opentargets, genes, trials, drugs, medlineplus, who, structures)
src/app/                     Next.js routes; (app)/ holds the signed-out app shell pages
src/components/              UI kit, shell, cards, 3D scenes, viewers, map
src/lib/                     API client, hooks, workspace store, report exporters, library content
migrations/                  D1 migrations
tests/                       Vitest unit tests + fixtures
scripts/api-smoke.mjs        Live API smoke test
```
