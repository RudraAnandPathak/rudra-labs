# Known issues and technical debt

## Not verified
- Gemini live behaviour, quota and the default model name (`gemini-3.8-flash`): only a stand-in service was used.
- Real Cloudflare deployment: never run. Local runs use Wrangler's local D1 and R2.
- Encrypted/password-protected PDFs: error handling exists in code but was not tested with a real encrypted file.
- Browsers other than Chrome (Chromium via Playwright, system Chrome) were not tested. Safari and Firefox are untested.

## Limitations
- No OCR: scanned documents are refused with an explanation.
- Extraction quality on real-world tenders is unmeasured (no labelled real corpus was available, and no live tender data is used by design).
- Checklist saves are last-write-wins; two browser tabs editing one checklist can overwrite each other.
- The workspace key lives in `localStorage`; clearing site data makes the workspace unreachable. There is no recovery by design (no accounts).
- The server trusts the browser's extracted text for its own workspace (see Architecture).
- No expiry or retention job for abandoned workspaces.
- Eligibility and bid views are rule-based aids; they cannot weigh exceptions that are only in prose.
- 3D hero is skipped on narrow screens, without WebGL, and (animation) with reduced motion.

## Lint
`npm run lint` reports 0 errors and a handful of warnings (React 19 "setState in effect" advice on data-loading hooks and unused-expression noise). They do not affect behaviour.

## Suggested next steps
1. Run 5–10 real tenders you are allowed to use through Analyse and note misses; tune `lib/core/rules.ts` against them (add them as fixtures after removing personal data).
2. Do the Gemini smoke test in `docs/DEPLOYMENT.md`.
3. Add OCR if scanned tenders are common for your users.
