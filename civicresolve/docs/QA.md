# QA record (run on 2026-12-01)

Everything below was executed, not assumed.

| Check | Command | Result |
|---|---|---|
| Typecheck (app + functions) | `npm run typecheck` | clean |
| Lint | `npm run lint` | 0 errors, 7 warnings (React-compiler style `set-state-in-effect` hints in `lib/client/gfx.ts`, `lib/client/store.tsx`, two pages; behaviour verified by e2e) |
| Dataset integrity | `npm run data:validate` | 0 errors, 0 warnings (18 services, 6 schemes, 16 departments, 9 grievance routes, 56 sources) |
| Unit and API tests | `npm test` | **59 passed** in 5 files |
| Production build | `npm run build` | success, 37 static pages |
| D1 migrations | `wrangler d1 migrations apply civicresolve --local` | 0001–0003 applied (181 statements) |
| End-to-end (real Chrome 153 against `wrangler pages dev` with D1) | `npm run test:e2e` | **35 passed** |
| Accessibility | axe WCAG 2.0/2.1 A+AA on 15 pages | no serious or critical violations |

## What the tests cover
- **Search:** natural-language English, exact names, misspellings, Hindi and Hinglish, no-result, category filter and limit.
- **Eligibility:** all-pass (needs official verification when rules are incomplete), complete rule set gives potentially eligible, hard fail, exception fail, missing info, conflicting answers, strict schema.
- **Checklist / guide / compare:** verified vs unverified services, readiness %, progress, "does not submit" notice, PDF and text export (PDF bytes checked, English and Hindi).
- **Grievance:** classification (English, Hinglish, fallback), complaint built only from the person's words, missing fields listed, `submitted:false`.
- **Assistant:** no data → fixed answer and **no AI call**; no consent → verified facts, no AI call; consent → Gemini reply accepted; invented phone number → rejected and replaced; Gemini 500 → verified facts; follow-up vs unrelated question.
- **Form explainer:** text PDF, scanned PDF (no text layer), scanned with consent, wrong MIME, wrong bytes, corrupt, oversized, bad base64, AI without consent.
- **API:** validation, CORS (foreign / same / listed origin), rate limit (429), health with no secrets, security headers, no stack traces.
- **UI:** hero copy, buttons, favicon served, 8 category nodes each labelled, WebGL fallback, reduced motion, Hindi toggle, no horizontal overflow at 375px on all pages, tracker persistence across reload, settings and data deletion, keyboard skip link.

## Bugs found by these tests and fixed
1. Mobile top bar overflowed at 375px (14px horizontal scroll on every app page).
2. The assistant answered an **unrelated** question with the previous topic's facts (history leaked into retrieval). Now only genuine follow-ups use history.
3. The assistant guard response echoed the rejected invented number back to the client; now only a count is returned.
4. The first 3D network label rendered empty (drei `Html` mount race); labels now mount after the first frame.
5. Hero 3D city was clipped into oversized blocks; camera and scale corrected after viewing screenshots.

## Known limitations (honest list)
- **Thin verified dataset.** 18 services; many fees, timelines, document lists and helplines are "Not verified" because the official pages could not be opened or do not state them. This is by design, but it limits usefulness until more pages are verified.
- **Eligibility** is "needs official verification" for most services because their rule sets are not complete.
- **Gemini was not called live.** No API key was available; the live path was exercised only against a stubbed `fetch` (response validation, guard, fallbacks). Model name `gemini-3.5-flash-lite` is configurable.
- **Scanned-PDF reading** (Gemini `inlineData`) is tested only with the stub, not against the real API.
- **Encrypted PDF** error mapping exists but has no automated test (pdf-lib cannot create an encrypted fixture).
- `npm run data:check-links` was written but could not run in the sandbox (outbound network is blocked there).
- **Not deployed.** No Cloudflare deployment was made or verified; `wrangler.toml` has a placeholder D1 id.
- 3D scenes were verified in Chrome with software WebGL (SwiftShader); real-GPU performance on low-end phones is untested. Narrow screens use the static fallback.
- Hindi text was written for this app and has not been reviewed by a native-speaker editor; legal and official terms should be reviewed before launch.
- Only Chrome was tested.
