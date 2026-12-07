# Deploying OrbitWatch to Cloudflare Pages

Prerequisites: Node 20+, a Cloudflare account, a Gemini API key from Google AI Studio (free tier).

```bash
npm install
npx wrangler login
```

## 1. Create the KV namespace (one time)
```bash
npx wrangler kv namespace create ORBIT_KV
```
Copy the printed `id` into `wrangler.toml` in place of `REPLACE_WITH_YOUR_KV_NAMESPACE_ID`.

## 2. Create the Pages project and deploy
```bash
npx wrangler pages project create orbitwatch --production-branch main
npm run deploy            # builds, then: wrangler pages deploy dist --project-name orbitwatch
```

## 3. Add the Gemini key as a secret
```bash
npx wrangler pages secret put GEMINI_API_KEY --project-name orbitwatch
```
Paste the key when asked, then run `npm run deploy` once more so the new deployment picks it up.

Optional: set `GEMINI_MODEL` in `wrangler.toml` `[vars]` to pin a model your key can use.

## 4. Check it
- `https://<your-subdomain>.pages.dev/api/health` → `"kv": true, "ai": true`
- Open the site. The first visit fetches CelesTrak (a few seconds); later visits are served from the cache.
- `https://<your-subdomain>.pages.dev/s/25544` should show "ISS (ZARYA) — live on OrbitWatch".

## Do NOT set in production
`CELESTRAK_BASE` — it exists only for the local mock server and only accepts localhost addresses.
