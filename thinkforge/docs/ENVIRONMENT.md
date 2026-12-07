# Environment variables, secrets and bindings

No credential or key is hardcoded anywhere in the code. Secrets are supplied through Wrangler secrets in production and `api/.dev.vars` locally. Both `.dev.vars` and `.env.local` are git-ignored.

## API Worker (`api/`)

| Name | Kind | Required | Description |
|---|---|---|---|
| `DB` | D1 binding | yes | The `thinkforge` database. Configured in `wrangler.toml` under `[[d1_databases]]`. |
| `ASSETS_BUCKET` | R2 binding | yes | The `thinkforge-assets` bucket for uploaded images. Configured under `[[r2_buckets]]`. |
| `ALLOWED_ORIGINS` | var | yes | Comma-separated list of frontend origins allowed by CORS, e.g. `https://thinkforge.pages.dev,https://thinkforge.example.com`. Anything else gets no CORS headers. |
| `ENVIRONMENT` | var | no | Informational (`development` / `production`). |
| `ADMIN_PASSWORD_HASH` | **secret** | yes | Publisher password as `pbkdf2_sha256$100000$<salt>$<hash>`. Generate with `node scripts/hash-password.mjs`. The plain password is never stored. |
| `SESSION_SECRET` | **secret** | yes | 32+ random characters. Signs publisher session tokens (HMAC-SHA256) and salts the hashed rate-limit keys. Rotating it signs everyone out. |

If either secret is missing, publisher endpoints return `503 auth_not_configured`; the public site keeps working.

### Local development: `api/.dev.vars`

```dotenv
ADMIN_PASSWORD_HASH='pbkdf2_sha256$100000$…$…'
SESSION_SECRET='a-long-random-string-of-at-least-32-characters'
```

Use **single quotes** around the hash: it contains `$` characters, which double quotes may treat as variable expansion.

## Frontend (`web/`)

| Name | Kind | Where | Description |
|---|---|---|---|
| `VITE_API_BASE` | build-time var | `web/.env.local` (dev), `web/.env.production.local` or Pages build variables (prod) | Base URL of the API Worker, no trailing slash. Compiled into the bundle. It is also used by `scripts/write-headers.mjs` to put the API origin into the Content-Security-Policy (`connect-src`, `img-src`). |
| `API_ORIGIN` | Pages Functions var | `web/wrangler.toml` `[vars]` | API URL used server-side by `functions/problem/[num].ts` (page titles and descriptions) and `functions/sitemap.xml.ts`. Without it, pages still work, just without per-problem metadata. |

## Publisher settings (stored in D1, editable in the dashboard)

| Key | Default | Meaning |
|---|---|---|
| `submissions_open` | `1` | Accept answers. |
| `leaderboard_enabled` | `1` | Show the public leaderboard. |
| `daily_auto_rotation` | `1` | Choose a daily challenge automatically when none is set. |
| `daily_repeat_window_days` | `90` | A problem is not reused as the daily challenge within this many days, while other candidates exist. |
| `daily_utc_offset_minutes` | `0` | Time zone of the daily reset, e.g. `330` for UTC+5:30. |
| `site_announcement` | empty | One-line notice on the homepage. |
| `session_epoch` | `1` | Incremented by "Sign out everywhere" to revoke all publisher tokens. |
