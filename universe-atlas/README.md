# Universe Atlas — Explore Beyond What You Know.
Developed by Rudra Labs · Project 01 · v2.0

An interactive 3D atlas of the Solar System, Milky Way and Local Group, plus journeys, scale comparison, object explorer, exoplanet lab, observatory, mission control, time machine, quiz and tools.

## Run
```
npm install
npm run dev        # development
npm run build      # code-split build in dist/
npm run build:single  # one-file build
npm test           # unit tests (ephemeris, data integrity, parsers)
python3 tests/e2e.py http://localhost:8123 ./shots   # browser tests; serve dist/ first
```
Optional: `VITE_NASA_API_KEY` for a personal NASA API key (falls back to DEMO_KEY).

## Deploy (Cloudflare Pages)
Build command `npm run build`, output directory `dist`. Or `npx wrangler pages deploy dist --project-name universe-atlas`.

Docs: docs/ARCHITECTURE.md, docs/DATA-SOURCES.md, docs/TESTING.md, docs/CHANGELOG.md
