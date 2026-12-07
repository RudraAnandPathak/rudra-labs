# BillSage

Intelligent utility bill analyzer by Rudra Labs. *Understand every rupee you pay.*

Upload an electricity, water, gas, internet or mobile bill (PDF, JPG, PNG). BillSage extracts it, lets you correct it, breaks it down, and checks the arithmetic with deterministic code. Gemini reads documents and explains results; it never does the calculations and never decides whether a provider is wrong.

## What the checks can and cannot say

Every finding is one of five classes: verified mathematical discrepancy, potential anomaly, missing information, unverified tariff discrepancy, no discrepancy found. BillSage never states that a provider overcharged you. A comparison against a tariff is always "unverified" because tariffs change and only your provider can confirm one.

## Architecture

- **Frontend:** Next.js 16 static export (`out/`), React 19, TypeScript, Tailwind 4, Recharts, Lucide.
- **API:** Cloudflare Pages Functions in `functions/api/*` (validation, Gemini calls, deterministic engines, rate limiting).
- **Browser-side work:** PDF text extraction (unpdf), rendering scanned pages to images, PDF report drawing (pdf-lib). This keeps Workers CPU time low and keeps files out of storage.
- **Storage:** none for bills. Bills, history, tariffs and settings live in the browser (`localStorage` key `billsage:v1`). D1 holds only salted-hash rate-limit counters. R2 is not used. Settings has "Delete everything".
- **Engines (`lib/`):** `verify`, `tariff`, `analytics`, `forecast` (moving average, trend, seasonal; method chosen by backtest; 80% range), `savings`, `complaint`, `report`.
- **Gemini:** REST `generateContent`, key in the `x-goog-api-key` header, server-side only. Output is validated with zod; extracted values are grounded against the document text and ungrounded values are blanked. Without a key, a heuristic text reader handles text PDFs.

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Status, AI configured?, rate-limit store |
| `POST /api/bills/upload` | Validate type, size and signature of a file |
| `POST /api/bills/extract` | Extract fields from text or page images |
| `POST /api/bills/verify` | Run the checks |
| `POST /api/bills/analyze` | Breakdown, verification and insights together |
| `POST /api/bills/forecast` | Next-period forecast |
| `POST /api/tariffs/compare` | Compare a bill with a user-configured tariff |
| `POST /api/tariffs/extract` | Draft a tariff from pasted document text |
| `POST /api/assistant/chat` | Explain results in plain language |
| `POST /api/reports/generate` | Report model (PDF is drawn in the browser) |
| `POST /api/complaints/generate` | Neutral complaint draft (never sent anywhere) |

## Privacy

No account. Files are not stored on the server. Scans, photos, tariff import and the assistant are sent to Google Gemini only after you allow it in Settings; the assistant context excludes name and account number. Logs contain no bill content. Uploads are limited by type, signature and size (default 6 MiB).

## Tariffs

No tariff rates ship with the app. You enter or import a tariff with its source and effective date; without one, the comparison is shown as unavailable.

## Develop

```bash
npm install
cp .dev.vars.example .dev.vars        # add GEMINI_API_KEY for AI features
npm run build
npx wrangler d1 migrations apply billsage --local
npm run pages:dev                     # http://localhost:8789
```

## Test

```bash
npm test               # 118 unit and API tests (Gemini stubbed)
npm run typecheck
npm run build
# end-to-end: start the stand-in and two servers, then:
npx tsx tests/e2e/gemini-stub.ts &                       # :8790
npx wrangler pages dev out --port 8789 --inspector-port 9230   # with GEMINI_BASE_URL set to the stand-in
npx wrangler pages dev out --port 8791 --inspector-port 9231   # without a key
npm run test:e2e       # 23 Playwright tests incl. axe accessibility
```

Re-running the suite several times within ten minutes can trip the extract rate limit (40 per 10 minutes); clear it with `npx wrangler d1 execute billsage --local --command "DELETE FROM rate_limits"`.

See `playwright.config.ts` and `tests/e2e/gemini-stub.ts` for the exact setup. The stand-in runs real OCR (tesseract) but is not Gemini: it proves the wiring, not Gemini's extraction quality.

## Deploy (Cloudflare Pages)

```bash
npx wrangler d1 create billsage                 # copy database_id into wrangler.toml
npx wrangler d1 migrations apply billsage --remote
npx wrangler pages project create billsage
npx wrangler pages secret put GEMINI_API_KEY --project-name billsage
npm run deploy
```

## Environment variables

| Name | Where | Default |
|---|---|---|
| `GEMINI_API_KEY` | secret | none (AI features return `ai_not_configured`) |
| `GEMINI_MODEL` | var | `gemini-3.5-flash-lite` |
| `MAX_UPLOAD_BYTES` | var | 6291456 (cap 10 MB) |
| `AI_DAILY_LIMIT` | var | 300 requests per client per day |
| `GEMINI_BASE_URL` | local tests only | Google endpoint |

Never commit `.dev.vars`.

## Limitations

- Live Gemini has not been tested; only the local stand-in was.
- Real-world extraction quality across Indian providers' layouts is unmeasured.
- Forecasts and savings are estimates; short history gives wide ranges or a refusal.
- Rate limiting is per client address; Workers Free plan CPU limits may affect large JSON.
- Browser-only storage means data does not sync across devices.
