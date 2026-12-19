# Deploying TerraPulse to Cloudflare Pages

TerraPulse is a static site (`dist/`) plus Pages Functions (`functions/`). Nothing is published automatically.

| Setting | Value |
|---|---|
| Framework preset | None (or Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | 20 or newer (`NODE_VERSION=22` env var recommended) |
| Root directory | repository root |

The data snapshots in `public/data/` are committed and copied into `dist/` by the build, so Cloudflare does **not** need Python.

## Option A — Git integration (recommended)

1. Push this folder to a GitHub repository (private is fine).
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → choose the repository.
3. Enter the build settings above → **Save and Deploy**.
4. `functions/` is detected automatically; `/api/*` routes become Pages Functions.

## Option B — Direct upload with Wrangler

```bash
npm install
npm run build
npx wrangler login
npx wrangler pages deploy dist --project-name terrapulse --branch main
```

`--branch main` publishes to production (terrapulse-67y.pages.dev); without it Wrangler may create a preview deployment.

`wrangler.toml` (already included) sets `pages_build_output_dir = "dist"`, the compatibility date, the `GEMINI_MODEL` variable and the optional Workers AI fallback binding.

## AI Research Assistant (Google Gemini, Workers AI fallback)

The assistant tries three ways to answer, in order:

1. **Google Gemini** (primary): needs the `GEMINI_API_KEY` secret.
2. **Cloudflare Workers AI** (fallback): used only if Gemini fails (quota, timeout, invalid answer). Needs the `AI` binding, which `wrangler.toml` already declares.
3. **Retrieved evidence without AI**: always available.

When an earlier step fails, the answer shows a short notice naming the provider and the reason (for example *HTTP 429: Gemini quota or rate limit reached*), never Google's raw error text or the key.

**Set up Gemini**

1. Create a key in Google AI Studio: <https://aistudio.google.com/apikey>.
2. Store it as a Pages secret (paste it when prompted; never put it in code, `wrangler.toml` or chat):
   ```bash
   npx wrangler pages secret put GEMINI_API_KEY --project-name terrapulse
   ```
   Or: dashboard → Pages project → Settings → Variables and Secrets → add `GEMINI_API_KEY` as a **Secret** (type *Encrypt*).
3. Redeploy. `/api/status` should show `live_ai` as *operational* with "Gemini configured".

**Model.** `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`, a stable model that Google recommends for new projects. Google renames and retires models regularly. If answers fall back with *HTTP 404: the Gemini model was not found*, set `GEMINI_MODEL` in `wrangler.toml` to a current id from <https://ai.google.dev/gemini-api/docs/models> and redeploy.

**Free tier and privacy.** Free-tier limits apply per Google Cloud project (not per key), vary by model and are shown in AI Studio (<https://aistudio.google.com/rate-limit>); daily quotas reset at midnight Pacific time. When the quota runs out, Workers AI takes over. On the free tier, Google may use prompts and responses to improve its products. TerraPulse sends only the visitor's question and the retrieved public data, and the Methodology and Assistant pages say so.

**Limits in TerraPulse.** One Gemini call per question; 20 s timeout per provider; `maxOutputTokens` 1200 (covers any model "thinking" tokens); temperature 0.2; per-visitor rate limit 10 burst, 6 per minute. `/api/status` checks configuration only and never spends quota.

**Workers AI fallback.** Optional variable `AI_MODEL` (default `@cf/google/gemma-4-26b-a4b-it`). Workers AI usage is billed per "neuron" beyond a daily free allocation (<https://developers.cloudflare.com/workers-ai/platform/pricing/>). Remove the `[ai]` block from `wrangler.toml` to drop the fallback and keep Workers AI cost at zero.

### Ask TerraPulse (general chat panel)

A floating chat on every page, served by `POST /api/chat`. It uses the same `GEMINI_API_KEY` secret and `GEMINI_MODEL` variable; nothing else to configure. Without the key the panel shows "not configured".

- **Free tier:** Google's free Gemini tier has low, model-dependent rate limits, and Google may use free-tier prompts to improve its products (the panel says questions are sent to Google Gemini). When the quota is hit the panel shows a "busy, try again in a minute" message.
- **Rate limit:** the built-in limiter is in-memory per Cloudflare isolate, so it is best effort. To enforce a hard limit, add a Cloudflare WAF rate-limiting rule on `/api/chat` (dashboard → Security → WAF → Rate limiting rules) or move the limiter to a KV namespace.
- **No live web search:** answers come from the model's training plus TerraPulse evidence for environmental questions.

## Student Mode and Space Observatory (1.3.0)

- Student Mode explanations use the same `GEMINI_API_KEY`. Without it, explanations are written from the numbers by code and everything else works.
- **Optional:** a free NASA API key raises the asteroid feed's limit (DEMO_KEY allows about 30 requests an hour per IP; the 6-hour edge cache keeps use low). Get one at https://api.nasa.gov and run:
  `npx wrangler pages secret put NASA_API_KEY --project-name terrapulse`
- APOD, NOAA SWPC and CelesTrak need no key.

## Optional features

### NASA FIRMS point-level fire detections

The daily fire map works without a key (served by NASA GIBS). Country-level detection queries need a free MAP_KEY:

1. Request a key: <https://firms.modaps.eosdis.nasa.gov/api/map_key/>
2. `npx wrangler pages secret put FIRMS_MAP_KEY --project-name terrapulse` (or dashboard → Settings → Variables and Secrets → add as **Secret**).
3. Redeploy. The Data Observatory "Live services" card should switch from *Awaiting credentials* to *Operational*.

FIRMS allows 5,000 transactions per 10 minutes per key; TerraPulse caches each area query for 30 minutes and rate-limits users.

## Environment variables & secrets

| Name | Kind | Required | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Secret | Recommended | Gemini API key – primary AI provider for the assistant |
| `GEMINI_MODEL` | Variable | No | Gemini model id (default `gemini-3.5-flash-lite`, set in `wrangler.toml`) |
| `AI` | Workers AI binding | No | Fallback AI provider |
| `AI_MODEL` | Variable | No | Workers AI fallback model id |
| `FIRMS_MAP_KEY` | Secret | No | NASA FIRMS area queries |
| `NODE_VERSION` | Build variable | Recommended | e.g. `22` |

There are **no** frontend secrets. `.env.example` documents the same list. Never commit `.dev.vars`.

## Routing, headers and caching

- **SPA routing:** there is no top-level `404.html`, so Cloudflare Pages serves `index.html` for unknown paths and React Router handles them (deep links and refreshes work; unknown routes show the in-app 404 page). Verified with `wrangler pages dev`.
- **Security headers / CSP:** `public/_headers` (CSP allows only self plus `gibs.earthdata.nasa.gov` and `storage.googleapis.com` for imagery). API responses add their own headers.
- **Caching:** `/assets/*` immutable for a year; `/data/*` 1 hour with stale-while-revalidate; live APIs use the edge Cache API (CO₂ 6 h, point climate 24 h, air quality 30 min, FIRMS 30 min, status 5 min).
- **Abuse protection:** Functions include a best-effort per-isolate rate limiter. For production, add a WAF **Rate limiting rule** for `/api/*` (e.g. 60 requests / minute / IP) under Security → WAF.

## Local development with Functions

```bash
npm run build
npx wrangler pages dev dist
```

With the `[ai]` block present, Wrangler connects to your Cloudflare account for AI calls (this incurs usage). To test locally without AI, temporarily rename `wrangler.toml` and run `npx wrangler pages dev dist --compatibility-date 2026-11-01`.

## Refreshing data

```bash
cd pipeline
pip install -r requirements.txt
python3 -m terrapulse_pipeline.build      # writes ../public/data
python3 -m pytest -q tests
cd .. && python3 scripts/gen_data_report.py && npm run build
```

Commit the updated `public/data/` and redeploy. A scheduled refresh can be added with a GitHub Action running the same commands (not included, to avoid automatic publishing).

## Post-deployment checklist

1. Open `/data` → *Live services*: NOAA, NASA POWER, CAMS and GIBS should be Operational.
2. Open `/explorer`, click a land point → climate and air-quality panels load.
3. Refresh a deep link such as `/climate` → the page loads.
4. If configured: `/wildfires` → choose a country → detections appear; `/assistant` → answers labelled "AI summary of retrieved data".
