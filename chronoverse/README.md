# ChronoVerse

**Explore the Past. Understand the Present.** — Rudra Labs, Project 017.

An interactive history platform: choose a period, see the world as recorded for that moment, and follow links between civilisations, people, events, monuments, documents and the evidence behind them.

## What works in v0.2

| Module | Status |
|---|---|
| Home: hero, 3D globe (drag to rotate), search, Today in History, featured civilisations, timeline strip, personalities, discoveries, recently explored, collections, "History Is Not a Straight Line" turning points | Working |
| Global search: autocomplete, category filters, result previews, related topics | Working |
| Interactive timeline: horizontal and vertical views, zoom, era presets, region/civilisation/category filters, event details with previous/next and related events, period comparison | Working |
| Historical atlas: year selector + slider, region/civilisation/event filters, layer toggles, location search, reset; civilisations shown as approximate cores with uncertainty rings, never invented borders | Working (preview of Phase 2) |
| Civilisation explorer: 61 records, filters, full 12-part profiles for all 61 (plus period, location, capitals, rulers, extent note, people, events, interpretations, sources) | Working |
| Personalities (57) and events (69), with cross-links and interpretations | Working |
| Indian history: eras, dynasties timeline, freedom-movement timeline, kingdom map, monuments, constitutional history, personalities | Working |
| Wars & conflicts, monuments (13), document archive (9), discoveries (12), sources & method | Working |
| Civilisation comparison (2–4), with overlap, distance, table, timeline and map | Working |
| Challenges: guess the year, chronology, match rulers with empires, identify the civilisation, identify the monument, locate cities — difficulty, scores, progress | Working |
| ChronoVerse AI (Gemini): server-side retrieval over the ChronoVerse records, numbered citations, labelled claims | Working once deployed with `GEMINI_API_KEY` |
| Today in History: local records always; live Wikipedia "On this day" feed through the server proxy | Live feed works once deployed |

## Run locally

```bash
npm install
npm run dev          # http://localhost:5174 (AI and live Today feed show "server not available")
npm test             # schema, cross-reference, date, search and source tests
npm run build        # typecheck + build into dist/
```

With the server functions: `npm run build`, put `GEMINI_API_KEY=...` in `.dev.vars` (never commit it), then `npx wrangler pages dev dist`.

## Deploy to Cloudflare Pages

```bash
npx wrangler login
npx wrangler pages project create chronoverse --production-branch main
npm run build
npx wrangler pages deploy dist --project-name chronoverse
npx wrangler pages secret put GEMINI_API_KEY --project-name chronoverse
npx wrangler pages deploy dist --project-name chronoverse   # redeploy so the secret is picked up
```

Check `https://<site>.pages.dev/api/health` → `"ai": true`. Optional variable `GEMINI_MODEL` (default `gemini-3.6-flash`). No database is needed in this version.

See `docs/` for architecture, data model, progress tracker, API, testing and known issues.
