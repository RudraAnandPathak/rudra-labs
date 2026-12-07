# KrishiMitra (Rudra Labs)

AI-powered agricultural intelligence for Indian farmers. *Smarter Farming. Better Decisions. Stronger Futures.*
Hindi and English, mobile-first, no account needed. Initial focus: Uttar Pradesh; usable for any state or UT.

## What it does
15 pages: Landing, Dashboard, Farm profile, Crop advisor, Soil intelligence, Plant health, Weather, Irrigation, Fertiliser calculator, Market prices, Schemes, Calendar, Economics, AI assistant, Reports (+ Settings and privacy).
All calculators are deterministic TypeScript. Gemini is used only for: soil-report reading, plant-photo analysis, and the assistant. See `docs/` for details.

## Stack
Next.js 16 static export, React, TypeScript, Tailwind v4, Recharts, Lucide, Framer Motion, React Three Fiber (hero and farm view), Leaflet + OpenStreetMap, pdf-lib (reports, built in the browser). Cloudflare Pages + Pages Functions (`/functions`), D1 for rate-limit counters and a public mandi-price cache only.

## Run locally
```bash
npm install
cp .dev.vars.example .dev.vars          # add GEMINI_API_KEY to use the AI features
npx wrangler d1 migrations apply krishimitra --local
npm run build
npx wrangler pages dev out --port 8789  # open http://localhost:8789
```

## Check it
```bash
npm run typecheck && npm run lint && npm test
npm run build
npx wrangler pages dev out --port 8789 &    # then:
npm run test:e2e
```

## Deploy (Cloudflare Pages)
1. `npx wrangler d1 create krishimitra`, put the returned id in `wrangler.toml`.
2. `npx wrangler d1 migrations apply krishimitra --remote`
3. `npx wrangler pages project create krishimitra`
4. `npm run build && npx wrangler pages deploy out --project-name krishimitra`
5. Secrets: `npx wrangler pages secret put GEMINI_API_KEY --project-name krishimitra` (and `MANDI_API_KEY` if used).
6. Check `https://<your-domain>/api/health`.

## Environment variables
| Name | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` (secret) | for AI features | Server-side only. Without it AI routes return 503 `ai_not_configured`; everything else works. |
| `GEMINI_MODEL` | no | Model name; set in `wrangler.toml`. Confirm the name against current Google documentation before deploying. |
| `MAX_UPLOAD_BYTES`, `AI_DAILY_LIMIT` | no | Upload size cap (max 10 MB) and AI limit setting. |
| `MANDI_API_URL`, `MANDI_API_KEY` (secret) | for live prices | https `*.data.gov.in` resource URL and your data.gov.in key. Unset means "not connected", never fake data. |
| `WEATHER_BASE_URL`, `GEOCODE_BASE_URL`, `GEMINI_BASE_URL` | tests only | Point at stand-in services. |
| `DB` (D1 binding) | recommended | Rate limits and mandi cache. Falls back to in-memory limits if absent. |

## Docs
`docs/API.md`, `docs/DATA-SOURCES.md`, `docs/ARCHITECTURE.md`, `docs/QA.md`, `docs/DESIGN.md`.
