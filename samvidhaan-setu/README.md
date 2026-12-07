# Samvidhaan Setu

A Rudra Labs project: Indian constitutional literacy, legal information and civic data in plain language, with sources and honest provenance labels. **General information only; not legal advice.**

Stack: React 18 + TypeScript + Vite, custom CSS, Cloudflare Pages + one Pages Function (`/api/ask`) using the Workers AI binding. No third-party services, no accounts, no analytics.

## Quick start

```bash
npm install
npm run build:data      # merges curated data, builds the retrieval corpus, regenerates docs/MODULE_STATUS.md
npm run validate:data   # integrity checks (exits non-zero on failure)
npm test                # vitest: 52 tests
npm run typecheck
npm run build           # build:data + tsc + vite build -> dist/
npm run preview         # wrangler pages dev dist --ai AI  (AI binding needs a Cloudflare login and incurs usage)
```

For development with the answer API: run `npx wrangler pages dev dist` in one terminal and `npm run dev` in another (Vite proxies `/api` to port 8788).

## Refreshing data

| Command | What it does | Source |
|---|---|---|
| `node scripts/fetch-raw.mjs` | Fetches raw Constitution text (not redistributed) | GitHub mirrors |
| `node scripts/build-constitution.mjs` | Parses text into `public/data/constitution.json` | raw text |
| `node scripts/build-amendments.mjs` | Builds the amendment list | Wikipedia API |
| `npm run update:officeholders` | Rebuilds office-holder data (~10 min, throttled) | Wikipedia API |
| `npm run build:data` | Curated data -> `public/data/*`, corpus, status docs | `data/curated/*` |

## Deploying (Cloudflare Pages)

Nothing is published automatically. See `docs/DEPLOYMENT.md`. Build command `npm run build`, output directory `dist`. Add the Workers AI binding named `AI` in the Pages project settings (Settings → Bindings). Without it the site works and Samvidhaan Says shows source passages only.

## Documentation

`docs/ARCHITECTURE.md`, `docs/DATA_SOURCES.md`, `docs/METHODOLOGY.md`, `docs/MODULE_STATUS.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/DEPLOYMENT.md`, `docs/RELEASE_AUDIT.md`.
