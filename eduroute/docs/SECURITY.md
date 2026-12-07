# Security and privacy audit (1.1)

Scope: code in this repository. Not covered: Cloudflare account settings, a live deployment, penetration testing.

| Area | Finding | Evidence |
|---|---|---|
| Gemini key | Only in `GEMINI_API_KEY` (Cloudflare secret / `.dev.vars`). Sent only in the `x-goog-api-key` header from the server. Never in a URL, log, error or response. | `tests/server/api.test.ts` (key never in any response; header only) |
| Request validation | zod schemas on every endpoint; JSON-only; 16 kB body cap; question 2–800 chars; at most 8 history turns; search `q` 1–120 chars. | API tests: 400 / 413 / 415 |
| SQL | Bound parameters for every request-dependent query. The only dynamic-SQL helper takes constant strings. No string-built SQL from input. | grep of `prepare(`; SQL-injection input test |
| Rate limiting | 12 requests / 60 s per hashed client key in D1, in-memory fallback if D1 fails. Hash only; no address stored. | API tests |
| XSS | No `dangerouslySetInnerHTML`, `innerHTML`, `eval`. Counselor markdown renders with raw HTML skipped; `javascript:` links are not rendered as links. | `tests/ui/markdown.test.tsx` |
| CSP and headers | `public/_headers`: `script-src 'self'` (no inline, no eval), `object-src 'none'`, `frame-ancestors 'none'`, nosniff, referrer and permissions policies. Verified served by `wrangler pages dev`; all browser tests pass under it. `style-src` allows `'unsafe-inline'` because React and the chart library set inline style attributes. | `curl -I`, 56 browser tests |
| Input sanitisation | Counselor output validated: unknown citations, uncited answers, unlisted figures, promises/predictions and figures in general guidance are rejected. In open scope the labelled general-knowledge section is not figure-checked (see KNOWN_LIMITATIONS). Spreadsheet formulas are neutralised in every CSV export. | tests |
| localStorage | Every key is namespaced and parsed through a zod schema, falling back to defaults on corrupt data. Nothing sensitive beyond what the user enters. | `tests/lib/planner.test.ts`, UI tests |
| Sensitive academic data | Stays in the browser. Only counselor questions leave it (disclosed on the Privacy page). The profile is not sent. | `src/pages/Privacy.tsx` |
| Error exposure | Server logs only the error name; responses carry fixed messages. Google's error text is not forwarded. | `functions/api/_lib/http.ts`, `gemini.ts` |
| Dependencies | `npm audit --omit=dev`: 2 moderate (react-router 6: open redirect via backslash paths; SSR hydration). Not reachable here (no SSR; links built from ids). Fix is a major upgrade to react-router 7, **not made without your approval**. | `npm audit` |

## Privacy features
Privacy page lists what is stored and its size, states what is sent to Google Gemini, and offers **Delete all local data** with confirmation.

## Residual risks
- A very long-lived browser profile could hold stale planner data until the user deletes it.
- CSP `style-src 'unsafe-inline'` (see above).
- Prompt injection through dataset text is mitigated by validation, not eliminated.
- The Gemini model id is unconfirmed (see Known limitations).
