# Deployment (Cloudflare Pages)

You deploy. Nothing in this package publishes itself.

## Option A: direct upload of the built folder (simplest)

```bash
unzip neuroscope-release.zip && cd neuroscope
npm ci
npx wrangler login
npx wrangler pages deploy dist --project-name neuroscope
```

`dist/` already contains the production build and the data. `functions/` is compiled by Wrangler at deploy time. `wrangler.toml` supplies the `GEMINI_MODEL` variable. The Gemini key is a secret you set separately.

If you change code: `npm run build` first (the `prebuild` hook restores `public/data` from `dist/data` when needed).

## Option B: Git integration

Build command `npm run build`, output directory `dist`, Node version 22.22.2 (environment variable `NODE_VERSION`). Commit `public/data` (87 MB, 555 files; under the 20,000-file and 25 MiB-per-file Pages limits).

## Settings

| Item | Value |
|---|---|
| Compatibility date | 2026-11-01 (in `wrangler.toml`) |
| `GEMINI_API_KEY` | secret (required for model answers): `npx wrangler pages secret put GEMINI_API_KEY --project-name neuroscope`. Create the key in Google AI Studio. Without it the assistant runs in retrieval-only mode |
| `GEMINI_MODEL` | var, default `gemini-3.5-flash-lite`. Google's models page recommends 3.5 Flash-Lite or 3.8 Flash for new projects. Check that the model is available to your key and tier |

Secrets can also be set in the dashboard: Workers & Pages → your project → Settings → Variables and Secrets. Redeploy afterwards.

## After deploying

1. Open `/api/status`: `assistant.modelConfigured` should be `true` and `provider` should read `Google Gemini`.
2. Ask the assistant a question; the answer should say “model” mode rather than “retrieval only”.
3. Check the response headers (CSP, nosniff, frame deny).
4. Add a **Cloudflare WAF rate-limiting rule** for `/api/*` (for example 30 requests per minute per IP). The in-app limiter is per isolate and best effort.
5. Add a custom domain if wanted; HSTS is already sent.

## Local testing of Functions

```bash
npm run build
npm run pages:dev          # http://127.0.0.1:8788
python3 tests/e2e/functions_check.py http://127.0.0.1:8788
```

If Wrangler complains about the `[ai]` binding without a login, run it with `--ai AI` after logging in, or temporarily move `wrangler.toml` aside (the assistant then uses retrieval mode); this is how the release was tested.

## Rollback

Pages keeps previous deployments; roll back from the dashboard.

## Cost

Static hosting and Functions on the free plan are enough for light use. The assistant is the only feature with a separate provider cost: Google's Gemini API has a free tier (limits vary by model, see Google AI Studio) and a paid tier. Google states free-tier prompts may be used to improve its products and paid-tier prompts are not. Enabling billing is your decision; nothing here enables it.
