# Deployment (Cloudflare Pages)

These steps have **not** been run against a real Cloudflare account; they follow Cloudflare's documented Wrangler commands. If any command's output differs, trust Wrangler's message over this page.

## 1. Prerequisites

```bash
npm install
npx wrangler login
```

## 2. Create the database and bucket

```bash
npx wrangler d1 create tenderlens          # copy the database_id it prints
npx wrangler r2 bucket create tenderlens-files
```

Put the `database_id` in `wrangler.toml` (replace `REPLACE_WITH_YOUR_D1_DATABASE_ID`). R2 must be enabled on your account first (it asks for a payment method even though the free tier is generous; check Cloudflare's current pricing).

## 3. Apply migrations

```bash
npx wrangler d1 migrations apply tenderlens --remote
```

## 4. Build and create the Pages project

```bash
npm run build
npx wrangler pages project create tenderlens --production-branch main
npx wrangler pages deploy out --project-name tenderlens
```

`wrangler.toml` supplies the D1 and R2 bindings and the non-secret variables to Pages. If the dashboard shows the bindings missing, add `DB` (D1) and `BUCKET` (R2) under Settings → Bindings.

## 5. Gemini (optional)

1. Create an API key in Google AI Studio.
2. Check the current model list at <https://ai.google.dev/gemini-api/docs/models> and set `GEMINI_MODEL` in `wrangler.toml` if `gemini-3.8-flash` is not available to you.
3. Store the key as a secret (never in a file that gets committed):

```bash
npx wrangler pages secret put GEMINI_API_KEY --project-name tenderlens
```

4. Redeploy, then open `/api/health`: `services.ai` should be `true`.
5. Run one real document through Analyse with the Gemini box ticked and check the result by eye. This step was never done during development.

## 6. Smoke test after deploying

1. `GET /api/health` returns `database`, `storage` true.
2. Analyse the sample tender from the Analyse page; open it; tick a checklist item; reload; it stays ticked.
3. Download a PDF report.
4. Settings → Delete all my data, with the exact word.

## Local development

```bash
cp .dev.vars.example .dev.vars
npx wrangler d1 migrations apply tenderlens --local
npm run build && npm run pages:dev
```

## Custom domain and CORS

The app and API share one origin, so no CORS setup is needed. Only set `ALLOWED_ORIGINS` if a different site must call the API from a browser.

## Operations notes

- Rate-limit counters live in D1 and are pruned occasionally; no cron is needed.
- Anonymous workspaces are never expired by the app. Decide on a retention policy and, if needed, add a scheduled clean-up (not included).
- R2 objects are removed on permanent delete and on delete-all. Soft-deleted tenders stay until purged.
