# CYBERWATCH — Digital Threat Intelligence & Cybersecurity Observatory

*Understand the threats. Protect the digital world.*

A static, defensive-only cybersecurity research and education platform. Every record shows where it came from, when it was
published, when it was retrieved, how it was verified and how far to trust it. Nothing is invented: figures are computed from named
public datasets, and where a dataset is thin the page says so.

## Modules

| # | Module | Route | Data |
|---|--------|-------|------|
| 1 | Global threat intelligence | `/threats` | HIBP breaches, Wikidata incidents, CISA KEV, NVD monthly counts |
| 2 | Vulnerability explorer | `/vulns`, `/vulns/:cve` | **Live** NIST NVD API 2.0, FIRST EPSS, CISA KEV join; offline snapshot fallback |
| 3 | Indian Cybersecurity Centre | `/india` | CERT-In advisories (cert-in.org.in), categorised and linked |
| 4 | Security news | `/news` | 12 publisher feeds, de-duplicated, original publisher kept, reporting vs official labelled |
| 5 | Phishing awareness lab | `/phishing` | 13 fictional scenarios (`.example` domains only), scored |
| 6 | Security scorecard | `/scorecard` | 18-question self-assessment, 6 weighted domains, top actions |
| 7 | Threat timeline | `/timeline` | Editorial milestones + KEV + Wikidata events |
| 8 | AI security analyst | `/analyst` | Retrieval-based (not generative); cited, refuses offensive requests |
| 9 | Learning centre | `/learn`, `/learn/:lesson` | 12 lessons with quizzes, 60+ term glossary, defensive guides |
| 10 | Data & transparency | `/data` | Dataset register, per-source provenance, methodology |

## Run it

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # type-check + production build into dist/
npm run preview
```

Requires Node 22+. The data pipeline needs Python 3.11+ (standard library only).

## Test it

```bash
npm run typecheck
npm test                # 117 unit tests (vitest)
npm run data:test       # 36 pipeline tests (python unittest)
npm run data:validate   # schema + provenance validation of public/data
python3 tests/e2e/smoke.py --shots out/shots   # Playwright, desktop + phone (needs: pip install playwright; playwright install chromium)
```

## Refresh the data

```bash
python3 -I scripts/data/update.py              # fetch all sources, build, validate, promote
python3 -I scripts/data/update.py --only nvd kev --no-promote
```

The updater builds in a staging directory, validates it, refuses to promote if a dataset shrinks by more than 30 %, and keeps the
previous data in `public/data.prev/`. Rebuild the site afterwards.

## Deploy (Cloudflare Pages)

Build command `npm run build`, output directory `dist`. `public/_headers` supplies the CSP and cache rules. The app uses
`HashRouter`, so no rewrite rules are needed. The browser calls two third-party APIs directly: `services.nvd.nist.gov` and
`api.first.org`; the CSP allows exactly those.

## Safety

Defensive education only. There is no scanning, exploitation, credential collection or malware anywhere in the product. The
analyst refuses offensive requests and redirects to defence. Phishing scenarios use invented brands and reserved `.example` domains.

See `docs/ARCHITECTURE.md`, `docs/DATA.md`, `docs/TESTING.md`, `docs/PROGRESS.md`, `docs/KNOWN_ISSUES.md`.
