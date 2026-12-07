# Environment variables and bindings

All values are server-side only (Pages Functions). Nothing is exposed to the browser bundle; the frontend talks only to same-origin `/api/*`.

| Name | Kind | Required | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | secret | For AI features | Google Gemini API key. Without it, `/api/ai/*` returns `503 ai_not_configured`; everything else works. |
| `GEMINI_MODEL` | var | No | Model id (default `gemini-3.5-flash`). On a 404 the server falls back to `gemini-3.5-flash`, then `gemini-flash-latest`. |
| `NCBI_API_KEY` | secret | No | Raises the NCBI E-utilities limit from 3 to 10 requests/second. |
| `NCBI_EMAIL` | var | No | Contact email sent with NCBI requests (NCBI etiquette). |
| `NCBI_TOOL` | var | No | Tool name sent to NCBI (default `synbiox`). |
| `OPENFDA_API_KEY` | secret | No | Raises openFDA daily limits. |
| `DB` | D1 binding | Recommended | Shared cache, durable AI/upload rate limits, uploaded-document passages. Without it, an in-memory cache is used and uploaded passages are kept in the browser and sent with each question. |
| `FILES` | R2 binding | Optional | Stores original uploaded documents. Without it, only extracted text is kept. |

Local development reads `.dev.vars` (copy `.env.example`). Production: `wrangler pages secret put <NAME> --project-name synbiox`.
