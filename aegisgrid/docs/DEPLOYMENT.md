# Deployment (Cloudflare Pages)

AegisGrid is **not published automatically**. The project owner runs these steps.

## Requirements

- **Node.js 22.22.2 or newer within Node 22** (`>=22.22.2 <23`). This is enforced by `engines` in `package.json` (with `engine-strict` in `.npmrc`), pinned in `.nvmrc` and `.node-version`, and is the lowest version the locked dependencies support: jsdom 31 needs `^22.22.2`, Wrangler 4 `>=22.12`, undici 8 `>=22.19`, Vitest 5 `^22.12`, Vite 8 `>=22.12`. On Node 20, `npm ci` stops with `EBADENGINE`. Node 24 is not supported by this release because it has not been tested.
- npm 10 or newer (ships with Node 22).
- A Cloudflare account and `wrangler login`.

With `nvm`: `nvm install && nvm use` (reads `.nvmrc`). With Volta or fnm the same file works.

**Git-connected Pages builds.** Cloudflare's Pages build image reads `.node-version` / `.nvmrc` from the repository root, so the pin above applies automatically (its default Node is 22.x). Build command `npm run build`, output directory `dist`. You can also set `NODE_VERSION=22.22.2` under Settings → Environment variables. This release was verified with direct upload (`wrangler pages deploy`), not with a Git-connected build.

## First deployment

```bash
npm ci                     # use `npm install` only if you intend to change dependencies
npm run build
npx wrangler login                                     # once
npx wrangler pages project create aegisgrid --production-branch main
npx wrangler pages deploy dist --project-name aegisgrid --branch main
```

- `--branch main` makes this a production deployment and avoids wrangler's "git HEAD" and production-branch prompts.
- `wrangler.toml` declares `pages_build_output_dir = "dist"`, the Workers AI binding `AI` and `AI_MODEL`. Wrangler uploads the Functions in `functions/` together with `dist/`.
- After deploying, check `https://<project>.pages.dev/api/status`: it should show `"ai":{"configured":true…}` and 53 operational sources.

## Updates

Run `npm run build` again, then the same `wrangler pages deploy` command. The ZIP already contains a current `dist/`, so for an unchanged release you can skip the build and run only the deploy command. To refresh the data first, run `npm run data && python3 scripts/gen_data_sources.py`.

## Optional hardening

- **WAF rate limiting.** In the Cloudflare dashboard, go to Security → WAF → Rate limiting rules. Add a rule for `/api/assistant` (for example 20 requests per minute per IP) and one for `/api/live/*`. In-code limits are per isolate and best effort.
- **Custom domain.** Pages project → Custom domains.
- **Without AI.** Remove the `[ai]` block. The assistant keeps working in retrieval mode.

## Checking a deployment locally

```bash
mv wrangler.toml /tmp/  # wrangler pages dev cannot emulate the AI binding offline
npx wrangler pages dev dist --port 8790 --compatibility-date 2026-11-01
python3 tests/e2e/browser_test.py http://127.0.0.1:8790
mv /tmp/wrangler.toml .
```

`bash scripts/verify_release.sh` performs the whole sequence (clean install, audit, type check, all tests, build, local Pages server and browser suites) and writes logs to `test-results/logs/`.
