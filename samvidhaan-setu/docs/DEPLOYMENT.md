# Deployment (Cloudflare Pages) – manual, nothing is auto-published

1. Unzip the release and run `npm install`, `npm test`, `npm run validate:data`, `npm run build`.
2. Inspect `dist/` locally with `npx wrangler pages dev dist`.
3. Create a Pages project (Direct Upload or Git). Build command `npm run build`; output `dist`; Node 20+.
4. In the Pages project settings add a **Workers AI binding** named `AI` (production and preview). Optionally set `AI_MODEL` to a model available on your plan.
5. Add a Cloudflare WAF rate-limiting rule for path `/api/ask` (for example 10 requests per minute per IP).
6. Publish only after reviewing `docs/RELEASE_AUDIT.md`. Publishing is a deliberate step: `npx wrangler pages deploy dist --project-name samvidhaan-setu`.
7. After deploy, test: `curl -X POST https://<your-site>/api/ask -H 'content-type: application/json' -d '{"question":"What does Article 21 protect?"}'` and confirm `mode` is `ai-grounded` (AI working) or `sources-only` (fallback).

Keep secrets out of the repository. The project needs no API keys.


## Samvidhaan Says 2.0: Gemini configuration (added in 2.0 Wave 1)

| Name | Kind | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | **Secret** | Google AI Studio key. Set with `npx wrangler pages secret put GEMINI_API_KEY --project-name samvidhaan-setu` or in the Pages dashboard (Settings > Variables and Secrets > Encrypt). Never in `wrangler.toml`, source or frontend. |
| `GEMINI_MODEL` | Variable | Gemini model code. Default `gemini-3.5-flash-lite`. Check Google's models page for current codes and deprecations before deploying. |
| `AI_PROVIDER_ORDER` | Variable | Default `gemini,workers-ai`. Use `workers-ai` to disable Gemini. |
| `AI_MODEL` | Variable | Workers AI fallback model. |
| `AI` | Binding | Workers AI binding (`[ai]` in `wrangler.toml`). |

Without a key, Gemini is skipped and Workers AI is used; without both, Samvidhaan Says shows source passages only.
Note: using Gemini sends the question and the retrieved source passages to Google. This departs from the Cloudflare-only convention and was requested in the 2.0 spec.
