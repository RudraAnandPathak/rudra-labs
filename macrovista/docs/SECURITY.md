# Security notes (3.0)
## Secrets
- `GEMINI_API_KEY` exists only as a Cloudflare Pages secret, read as `env.GEMINI_API_KEY` in `functions/api/analyst.ts` and sent only in the `x-goog-api-key` header. It is never in frontend code, HTML, public config, API responses or logs (tests scan source and the built bundle).
- `.dev.vars` and `.env` are git-ignored. No other secrets exist.
## `/api/analyst`
- Same-origin check, `application/json` only, POST only, body <= 8,000 characters, question 3-500 characters, strict topic schema (ISO3 codes, known indicator ids, scenario values inside `RANGE`), history <= 4 messages of 800 characters, control characters stripped, model id pattern-checked.
- Context is built on the server from the site's own data files. The browser cannot add facts. Only the needed context (<= 14,000 characters) is sent to Gemini, and no user identifiers are sent.
- Rate limit: 8/minute and 120/hour per IP **in memory per Worker instance**. Several instances or isolate restarts weaken it. Add a Cloudflare rate-limiting rule (DEPLOYMENT.md step 5); that is the effective control.
- Timeouts (20 s), output cap (800 tokens), 1 h cache for single-turn answers, graceful failure with a fact sheet.
- Logs contain only an error class and HTTP status.
- Model output is rendered by a small safe renderer (paragraphs, lists, bold); it is never inserted as HTML. Prompt injection from the user's question is limited by the fact that the model has no tools and no private data; the answer is validated against the context before display, but this does not guarantee correctness.
## Browser
- CSP: `default-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'`. Report previews are `iframe sandbox=""` `srcdoc` (no scripts). Exported HTML has no scripts and makes no requests. Report text from users (the objective) is escaped and length-limited.
## Dependencies
- `npm audit --omit=dev`: 0 vulnerabilities (react-router-dom was upgraded 6 -> 7.18.7 for this). `npm audit` including dev tools reports 13 findings (3 moderate, 8 high, 2 critical) in build and test tooling (vitest/tinypool, vite, wrangler/miniflare, esbuild and related). They are not shipped to users; fixes need breaking major upgrades (vitest 5, wrangler 4) and were not applied without approval.
- New runtime dependency in 3.0: `jspdf` 4.2.1 (loaded only when a PDF is made).
