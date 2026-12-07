# Architecture

## Shape

A static single-page app. No backend, no database, no accounts. Data reaches the browser two ways:

1. **Snapshots** — JSON files in `public/data/`, produced offline by the Python pipeline and shipped with the site.
2. **Live calls** — the vulnerability explorer queries NIST NVD (REST 2.0) and FIRST EPSS directly from the browser.

```
 public sources ──► scripts/data (Python, stdlib) ──► public/data/*.json ──┐
                                                                           ├─► React SPA (Vite) ──► Cloudflare Pages
 NVD API 2.0, FIRST EPSS  ───────────── live, in the browser ─────────────┘
```

## Frontend

Vite 5 · React 18 · TypeScript (strict) · Tailwind 3.4 · Recharts · d3-geo/topojson (world map) · react-router 7 (HashRouter).
Fonts are self-hosted (@fontsource). `vite.config.ts` splits `react`, `charts` and `map` chunks.

| Layer | Path | Role |
|-------|------|------|
| Pages | `src/pages/*` | One per module; lazy-loaded |
| Components | `src/components/*` | Badges (verification/confidence/severity), Panel/Stat/Notice UI, Charts, WorldMap, CveRow, Quiz, Layout, ErrorBoundary |
| Content | `src/content/*` | Glossary, lessons, defensive guides, phishing scenarios, scorecard questions (authored text, all cited) |
| Logic | `src/lib/*` | Pure, unit-tested: `nvdLive`, `vulnData`, `analyst`, `search` (BM25), `phishScore`, `scorecard`, `cvss`, `stats`, `format`, `data` (fetch hooks) |

### Provenance model
Every record carries `source, url, published, retrieved, verification, confidence`.
Verification: `OFFICIAL · REPORTED · COMMUNITY · EDITORIAL · EDUCATIONAL`. Confidence: `HIGH · MEDIUM · LOW`.
`validate_data.py` rejects any record missing these, and the UI renders them through shared badges.

### Live NVD client (`lib/nvdLive.ts`)
* Sliding-window queue: 5 requests / 30 s (the public key-less limit).
* 15-minute memory + sessionStorage cache; 25 s timeout.
* Typed errors: `rate-limited, unavailable, network, timeout, bad-response, not-found`.
* On failure the explorer shows a banner and falls back to the snapshot — it never shows an empty page silently.
* NVD returns oldest-first with no sort parameter, so the client probes `resultsPerPage=1` for the total, then reads the last
  window of 200 (`liveWindow`) and offers "Load N older". Sort and filter then run client-side over what was loaded.
* Enrichment: EPSS from api.first.org; the KEV/ransomware flag from the shipped KEV file.

### AI security analyst (`lib/analyst.ts`)
Deliberately **not** a generative model: no API key, no hallucination surface. It classifies the question (refusal, compare,
explain-CVE, advisory, define, defend, KEV stats, latest-critical, news, generic BM25 search), retrieves from the shipped datasets
(or live NVD for an unknown CVE), and composes the answer from templates. Each answer lists numbered sources with verification
and confidence, and a "How this answer was made" trace. Harmful phrasing (first-person or imperative requests for attacks) is
refused and redirected to defence.

### Scoring
* Phishing: 3 points for the right verdict + up to 2 for the share of clues found − 0.5 per false flag (floor 0). 5 per scenario, 65 total.
* Scorecard: 18 questions, domain weights passwords 20, MFA 22, updates 18, recovery 10, devices 15, backups 15; 0–3 per option.
  Overall 0–100; actions ranked by score impact.

## Data pipeline (`scripts/data/`)

| File | Role |
|------|------|
| `cwlib.py` | HTTP (retry/backoff, UA), provenance helper, JSON IO |
| `nvd.py`, `kev.py`, `certin.py`, `feeds.py`, `incidents.py` | One fetcher/parser per source |
| `editorial.py` | Hand-curated milestones and notable CVEs (each with a source URL) |
| `build_data.py` | Offline: raw → `public/data/*.json` (no network) |
| `validate_data.py` | Schema, provenance, URL and date checks |
| `update.py` | Orchestrator: fetch → build to staging → validate → collapse check → atomic promote |

## Security posture
CSP restricts `connect-src` to self, NVD and FIRST. No inline scripts. `nosniff`, `frame-ancestors 'none'`, strict referrer policy.
No secrets exist in the repo or the bundle. All text from external feeds is rendered as text (never HTML). `npm audit --omit=dev`: 0.
