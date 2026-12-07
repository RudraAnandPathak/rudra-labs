# Deployment (Cloudflare Pages)

Prerequisites: Node 22 (`.node-version`; the minimum is 22.12 because Vite 8 requires it, and the test tooling needs 22.22.2 or newer), a Cloudflare account, `npx wrangler login`.

1. **Create the database:** `npx wrangler d1 create eduroute`. Put the returned `database_id` in `wrangler.toml` (replace `REPLACE_WITH_YOUR_D1_DATABASE_ID`).
2. **Set the Pages build runtime:** in the Pages project, Settings, Environment variables, add `NODE_VERSION=22` (production and preview). Build command `npm run build`, output directory `dist`. Without this, Cloudflare may build with an older Node and fail.
3. **Build locally:** `npm ci && npm run build`.
4. **Migrate and seed the remote database** (applies `migrations/0001` to `0004`; `0003` adds verification and scholarship columns, `0004` adds featured entries, profile facts and programme details): `npm run db:migrate:remote && npm run db:seed:remote`.
5. **Create the Pages project and deploy:** `npm run deploy` (project name `eduroute`; edit the script to change it).
6. **Bind D1 in the dashboard** if it is not picked up from `wrangler.toml`: Pages project, Settings, Bindings, D1, variable name `DB`.
7. **Enable the AI counselor (optional):** `npx wrangler pages secret put GEMINI_API_KEY --project-name eduroute` (key from Google AI Studio). Optionally set `GEMINI_MODEL`.
8. **Verify:** open `/api/health`. Expect `ok: true`, `universities: 208`, and `ai.configured: true` if the key is set.

## Security headers
`public/_headers` ships a strict Content-Security-Policy and other headers; Cloudflare Pages applies it automatically. After deploying, check `curl -I https://<your-site>/` for `content-security-policy`. Never put `GEMINI_API_KEY` in `wrangler.toml` or any committed file.

## Status of this archive
Nothing in this archive has been deployed. A deployment is only successful once `/api/health` and the pages load on your Cloudflare URL.

## Important notes
- `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. That id was not confirmed against a successful live response. Check Google's current model list and set `GEMINI_MODEL` if needed. A wrong id only triggers the records-only fallback with a notice.
- Check Gemini free-tier limits and pricing for your key before launch. EduRoute adds its own per-client limit but cannot raise Google's.
- Updating data: edit `data/seed/*.json`, run `npm run build`, then `npm run db:seed:remote` (the seed is idempotent) and redeploy.
- CI: `npm run typecheck && npm test`. Browser tests need a running `pages:dev`.
