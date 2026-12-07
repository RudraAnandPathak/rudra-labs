# Deployment (Cloudflare Pages + D1)

Nothing has been deployed from this repository, and no deployment is claimed. These steps are what to run.

1. `npx wrangler login`
2. `npx wrangler d1 create civicresolve` and put the returned `database_id` into `wrangler.toml` (it ships with a placeholder).
3. `npm run db:migrate:remote`
4. Secrets (never commit them): `npx wrangler pages secret put GEMINI_API_KEY --project-name civicresolve`. Without it the app still works; the assistant returns verified facts only.
5. Optional variables in `wrangler.toml` or the dashboard: `GEMINI_MODEL`, `MAX_UPLOAD_BYTES` (default 6 MB, max 10 MB), `ALLOWED_ORIGINS`.
6. `npm run deploy` (builds, then `wrangler pages deploy out`).
7. Verify: `GET /api/health` should return `status: healthy`, the dataset counts, `ai.configured` and `database: ok`.

Environment reference: see `.dev.vars.example` and `functions/_lib/env.ts`.

R2 is not used: uploaded PDFs are read in memory and discarded.
