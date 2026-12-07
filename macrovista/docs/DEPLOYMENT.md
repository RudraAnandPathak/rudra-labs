# Deployment (Cloudflare Pages)
1. `npm ci && npm test && npm run build`
2. Dashboard: Workers & Pages -> Create -> Pages -> connect Git (build command `npm run build`, output `dist`), or `npx wrangler pages deploy dist --project-name macrovista`.
3. `functions/` deploys with the project. `public/_headers` sets a strict CSP (`default-src 'self'`, `connect-src 'self'`); the site loads nothing from other hosts. The CSP was exercised in Chrome with report previews and downloads.
4. **Secrets and variables (analyst only)**
   - `npx wrangler pages secret put GEMINI_API_KEY --project-name macrovista` (or Dashboard -> Settings -> Variables and Secrets, type Secret, Production and Preview).
   - Optional plain variable `GEMINI_MODEL` (default `gemini-3.5-flash-lite`). Confirm the model is available to your key; set another model id if not.
   - Never commit keys. `.dev.vars` and `.env` are git-ignored; `.dev.vars.example` shows the format for `wrangler pages dev`.
   - Without the key everything except the analyst works; the analyst page reports "not configured" and shows verified facts.
5. **Add a rate-limiting rule** for `/api/analyst` (Security -> WAF -> Rate limiting rules, for example 20 requests per minute per IP). The in-function limiter is per instance and is a second line, not the first.
6. The `public/data` snapshot (~9 MB) ships with the site. To refresh: `npm run fetch:data && npm run build:map && npm run fetch:trade`, run tests, redeploy.
7. **First real test after deploying with a key** (not done in this build): ask "How is India's economy performing?" on `/analyst`; expect `verified` and a "Data behind this answer" list. Then ask something the data cannot answer and expect a plain statement that it is not available.
`npx wrangler pages dev dist` serves the site and functions locally with `.dev.vars`.
