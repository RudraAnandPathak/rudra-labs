# Deploying THINKFORGE to Cloudflare

THINKFORGE is deployed as two Cloudflare projects:

1. **`thinkforge-api`**: a Worker bound to a D1 database (`DB`) and an R2 bucket (`ASSETS_BUCKET`), with an hourly cron trigger.
2. **`thinkforge`**: a Pages project serving the built frontend, plus three small Pages Functions for SEO.

Everything below fits within Cloudflare's free plans. Check the current limits in the Workers, D1 and R2 pricing pages. The main ones to watch are D1 rows written per day (each submission writes a handful of rows) and Worker requests per day.

## Prerequisites

- A Cloudflare account and Node 20 or newer.
- `npm run install:all` from the repository root.
- Sign in once: `npx wrangler login` (from `api/` or `web/`).

## 1. Create the database and bucket

```bash
cd api
npx wrangler d1 create thinkforge
```

Copy the printed `database_id` into `api/wrangler.toml`, replacing the placeholder under `[[d1_databases]]`.

```bash
npx wrangler r2 bucket create thinkforge-assets
```

The bucket stays private: images are served through the Worker at `/api/assets/...`, so no public bucket access or custom R2 domain is needed.

## 2. Apply migrations

```bash
npx wrangler d1 migrations apply thinkforge --remote
```

This creates every table and index and seeds the ten initial fields and the default settings.

## 3. Set secrets

```bash
# From the repository root: prompts for a password (12+ characters) and prints a PBKDF2 hash
node scripts/hash-password.mjs

cd api
npx wrangler secret put ADMIN_PASSWORD_HASH     # paste the hash
npx wrangler secret put SESSION_SECRET          # paste e.g. the output of: openssl rand -base64 48
```

## 4. Configure allowed origins and deploy the API

Edit `[vars]` in `api/wrangler.toml`:

```toml
[vars]
ALLOWED_ORIGINS = "https://thinkforge.pages.dev,https://www.your-domain.com"
ENVIRONMENT = "production"
```

Use the exact origins (scheme + host, no trailing slash) where the frontend will be served. Pages preview URLs (`<hash>.thinkforge.pages.dev`) are not allowed unless you list them.

```bash
npx wrangler deploy
```

Note the Worker URL (for example `https://thinkforge-api.<your-subdomain>.workers.dev`) and check that it responds:

```bash
curl https://thinkforge-api.<your-subdomain>.workers.dev/api/health
```

## 5. Build and deploy the frontend

```bash
cd ../web
echo "VITE_API_BASE=https://thinkforge-api.<your-subdomain>.workers.dev" > .env.production.local
```

Set `API_ORIGIN` in `web/wrangler.toml` to the same URL. The Pages Functions use it to fetch problem titles for metadata and the sitemap.

```bash
npx wrangler pages project create thinkforge --production-branch main   # first time only
npm run build        # type-checks, builds, and writes dist/_headers with a CSP allowing your API origin
npm run deploy       # wrangler pages deploy (reads pages_build_output_dir from wrangler.toml)
```

`VITE_API_BASE` is compiled into the bundle, so rebuild whenever it changes.

### Deploying from Git instead (optional)

If you connect the repository to Pages in the dashboard, use:

| Setting | Value |
|---|---|
| Root directory | `web` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `VITE_API_BASE=https://…` |

Because `web/wrangler.toml` exists, Pages reads `API_ORIGIN` from that file rather than from dashboard variables.

## 6. First sign-in

Open `https://<your-site>/admin`, sign in with the password you hashed, and publish your first problem. If you want starter content:

```bash
API_URL=https://thinkforge-api.<your-subdomain>.workers.dev ADMIN_PASSWORD='…' node scripts/seed-sample.mjs
```

## Custom domains (recommended)

- Frontend: add a custom domain to the Pages project, for example `thinkforge.example.com`.
- API: add a Worker custom domain, for example `api.thinkforge.example.com`, under the Worker's settings.

Then update `ALLOWED_ORIGINS`, `VITE_API_BASE` and `API_ORIGIN`, redeploy the Worker, and rebuild and redeploy the frontend.

## Operations

| Task | Command |
|---|---|
| Change the publisher password | `node scripts/hash-password.mjs`, then `wrangler secret put ADMIN_PASSWORD_HASH` |
| Sign out every publisher session | Dashboard, Settings, Sign out everywhere (or rotate `SESSION_SECRET`) |
| Back up the database | `npx wrangler d1 export thinkforge --remote --output backup.sql` |
| Point-in-time restore | D1 Time Travel: `npx wrangler d1 time-travel restore thinkforge --timestamp=…` |
| Logs | `npx wrangler tail thinkforge-api` |
| Trigger the cron locally | `curl "http://localhost:8787/cdn-cgi/local/scheduled"` while `wrangler dev` runs |

## Alternative: a single Worker

Cloudflare also supports serving static assets directly from a Worker. If you prefer a single same-origin deployment, you can serve `web/dist` as Worker static assets and route `/api/*` to this API. CORS then becomes unnecessary. The code needs no changes beyond setting `VITE_API_BASE` to an empty string. The Pages Functions would need porting to Worker routes.
