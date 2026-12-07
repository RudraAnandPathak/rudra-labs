# NeuroScope

**Discover Knowledge. Connect Ideas. Explore Science.**
A Rudra Labs product (Project #7): a research discovery platform that combines search, a knowledge graph, citation analysis, trend statistics, paper comparison, a retrieval-grounded assistant and sourced report export, over real open scholarly data.

NeuroScope helps you find and read the literature. It does not decide what is true. Every paper is shown as *what its authors report*, never as established fact.

## What is in the box

| Module | Page | Summary |
|---|---|---|
| Dashboard | `/dashboard` | Only real indexed counts, with global OpenAlex figures labelled separately |
| NeuroSearch | `/search` | Keyword (BM25), semantic (LSA) and hybrid search, filters, “why was this returned” |
| Paper Intelligence | `/paper/:id` | Metadata and seven structured sections taken verbatim from the abstract; “not stated” when absent |
| Knowledge Graph | `/graph` | Papers, authors, institutions and topics; citation, similarity and attribute edges; PNG/JSON/CSV export |
| Citation Explorer | `/citations` | Cited-by, references, citation tree, lineage, timelines |
| Field Intelligence | `/fields` | 13 disciplines with a transparent classification rule |
| Trend Detection | `/trends` | Share-based growth statistics from global OpenAlex counts |
| Comparison Lab | `/compare` | Side-by-side abstracts; cautious “possible disagreement” detection |
| Concept Explorer | `/concepts` | 26 concepts with Wikipedia summaries and an evidence-status note |
| Timeline | `/timeline` | 38 landmark papers, each DOI verified against Crossref/OpenAlex |
| Research Assistant | `/assistant` | Answers only from retrieved abstracts, with citations; retrieval fallback |
| Report Studio | `/reports` | Sourced report to PDF, Word or Markdown, with a traceability check |
| Data Observatory | `/observatory` | Sources, licences, validation results, completeness, live DOI/OpenAlex lookup |
| Methodology | `/methodology` | How everything works and where it falls short |

Read [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) and [docs/RELEASE_AUDIT.md](docs/RELEASE_AUDIT.md) before relying on anything.

## Quick start

Requires Node 22.22.2 (see `.nvmrc`).

```bash
npm ci
npm run dev          # http://localhost:5173 (static data only; /api needs `npm run pages:dev`)
npm run build        # type-check + production build into dist/
npm run pages:dev    # serve dist/ with the Functions locally (wrangler)
npm run test:all     # type-check, unit tests, data tests
```

The data (about 87 MB, 555 files) ships inside the release ZIP's `dist/data`. `npm run dev|build|test` restore `public/data` from it automatically (`scripts/ensure-data.mjs`). To regenerate the data from the public APIs see [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

## Deploy

Cloudflare Pages only. You deploy; nothing here publishes automatically. Steps and settings: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documents

[ARCHITECTURE](docs/ARCHITECTURE.md) · [DATA_SOURCES](docs/DATA_SOURCES.md) · [API](docs/API.md) · [SEARCH_METHODOLOGY](docs/SEARCH_METHODOLOGY.md) · [GRAPH_METHODOLOGY](docs/GRAPH_METHODOLOGY.md) · [TREND_METHODOLOGY](docs/TREND_METHODOLOGY.md) · [REPORTS](docs/REPORTS.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) · [TESTING](docs/TESTING.md) · [KNOWN_LIMITATIONS](docs/KNOWN_LIMITATIONS.md) · [RELEASE_AUDIT](docs/RELEASE_AUDIT.md)

## Licences

Code: yours to use under your own terms (add a licence file before publishing). Data: OpenAlex CC0; arXiv metadata CC0; Europe PMC records under their open-access terms; Wikipedia summaries CC BY-SA 4.0 (attribution shown in the app). Details in the Data Observatory and DATA_SOURCES.
