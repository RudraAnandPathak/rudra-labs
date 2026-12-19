# Known limitations

## Not verified in this release environment
- **NASA FIRMS live queries** – the FIRMS host was unreachable from the build sandbox and no MAP_KEY was available. The Function, CSV parser, validation and "awaiting credentials" behaviour are unit-tested with mocked responses; the real call must be checked after deployment with a key.
- **Google Gemini and Workers AI** – no Gemini key or Cloudflare account was available in the build environment, so no real AI answer was generated. The request format, response parsing, error handling, provider order and output validation are unit-tested with mocked responses; retrieval-only mode was tested end-to-end. Answer quality from the real models needs review after deployment.
- **Real mobile devices** – mobile/tablet layouts were tested in headless Chrome with mobile viewports and touch emulation, not on physical phones. WebGL ran in a software renderer (SwiftShader).
- **Production Cloudflare edge** – everything was tested in `wrangler pages dev` (workerd, Cloudflare's runtime), not on a deployed `*.pages.dev` URL.

- **Ask TerraPulse chat** – same situation as above: tested with mocked and fake-key calls and in a browser with a mocked `/api/chat`, never with a real Gemini key. Its per-visitor limiter is in-memory per instance (best effort), and the free tier is low and may be used by Google to improve products.

## Data
- Snapshots are refreshed only when the pipeline is re-run; there is no scheduled job. Each dataset shows its collection date.
- Several country datasets arrive via Our World in Data or the World Bank, which aggregate and redistribute the original data (stated on every chart).
- The sea-level compilation ends in 2020; ocean pH is a single station; Mauna Loa is a single station.
- Tree cover loss is not deforestation. A permanent vs temporary split by driver needs Global Forest Watch's driver dataset (API key), which is not integrated; only the fire-driven share is shown.
- No consistent country-level flood indicator is integrated, so flood hazard is absent from the risk index (flood imagery is shown on maps).
- Natural Earth 1:110m omits small island states, so some countries with data cannot be mapped or searched.
- Satellite layers depend on NASA GIBS availability; some products keep only a rolling window (e.g. TROPOMI NO₂: a few days).
- At global zoom, GIBS renders fire detections as enlarged dots, which visually exaggerates burned extent; zoom in for accurate footprints.

## Analysis
- The environmental pressure index is relative and unvalidated; default weights are judgement calls.
- Trend confidence intervals use a simple lag-1 autocorrelation correction; Welch tests assume independence (stated in the UI).
- Retrieval for the assistant is keyword-based (BM25) over TerraPulse's own data and ~20 explainer notes; it does not search the scientific literature.

## Engineering
- The MapLibre chunk is ~1 MB (295 KB gzip) and the ECharts chunk ~650 KB (216 KB gzip); both are lazy-loaded only on pages that use them.
- The Function rate limiter is per-isolate and best-effort; use a Cloudflare WAF rate-limiting rule for real protection.
- No analytics or error monitoring is included (by design: no third-party services).

## Post-release fix (26 Nov 2026)
- The original default model `@cf/meta/llama-3.1-8b-instruct` had been retired by Cloudflare (30 May 2026), so AI answers failed on the first deployment and the assistant fell back to retrieval. The default is now `@cf/google/gemma-4-26b-a4b-it`, and the response parser accepts all current Workers AI response formats. Override with the `AI_MODEL` variable if Cloudflare retires this model too.

## 1.1.0 – Gemini analyst (28 Nov 2026)
- **Why:** on the live site (checked 28 Nov 2026) the Workers AI binding was present but every question returned "AI service did not return a usable answer". The cause was not visible because the old notice hid the reason.
- **Change:** the assistant now uses Google Gemini (`gemini-3.5-flash-lite` by default) first, then Workers AI, then retrieved evidence. Fallback notices now state each provider's failure reason.
- **Free-tier quota:** Gemini free-tier limits are per Google Cloud project and not published as fixed numbers. A busy day can exhaust them; Workers AI then answers, and if that also fails, retrieval-only answers are shown.
- **Data sent to Google:** each AI answer sends the visitor's question and the retrieved public data to Google. On the free tier Google may use them to improve its products. This is stated on the Assistant and Methodology pages.
- **Status check is configuration-only:** `/api/status` reports whether a Gemini key and the Workers AI binding are configured. It does not prove that the key is valid or that quota remains, because a real call would spend quota every 5 minutes. A rejected key shows up as a notice on the first answer.
- **Rate limiting** is still per isolate and best-effort. A WAF rate-limiting rule on `/api/assistant` protects the Gemini quota better.


## 1.3.0 – Student Mode and Space Observatory (19 Dec 2026)
- Only the Student Mode parts are in Hindi (explanations, glossary, quizzes, space notes and the Student Hub). The rest of the site, chart titles and NASA's APOD text stay in English.
- The number guard checks numbers, not meaning. An AI sentence with correct numbers can still be worded imperfectly; the note under each explanation says it was written by AI.
- Explanations compare the first and latest values. For noisy monthly series (for example monthly temperature) the first-to-latest change can differ from the long-term trend shown in the stats row.
- The upstream space APIs (NASA APOD, NeoWs, NOAA SWPC, CelesTrak) could not be called from the build environment. Their parsers are tested against real responses captured on 19 Dec 2026, and the pages were tested in a browser with those responses. Check `/space` after deploying.
- Satellite positions use public orbital elements and SGP4; they are accurate to a few kilometres, which is enough for a world map but not for spotting a satellite by eye.
