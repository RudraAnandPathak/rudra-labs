# IITR · International Institute of Thing Research

**Rudra Labs Project 019.** A joke institute that studies Things, Nothing, and things that may or may not be things.
Budget: ₹0. Official research output: Nothing.

## Features
- **Thing Lab:** thingness probability calculator (4 sliders + "used to be a thing") and a classification into
  Definitely a Thing, Possibly a Thing, Formerly a Thing, Nothing, or the rare fifth category.
- **AI Thing Analyzer:** Google Gemini writes a mock-serious research abstract. Falls back to an offline abstract
  if the key is missing, the model is unavailable, or a visitor makes more than 8 requests a minute.
- **Repository of Documented Things:** public list of submitted things (newest 100), stored in Cloudflare KV.
- **The Blue Affair:** case file of the forged memo of 25 Dec 2026, on a genuine `#0000FF` background.
- **Office of Chromatic Auditing:** pick any colour, get a ruling. Runs in the browser, no API or storage used.
- **Certificate of Thing Recognition:** drawn in the browser, downloadable as PNG.
- **Admissions:** one-question entrance exam ("Is a thing a thing?"). Everyone is admitted.
- **The Button:** Do Absolutely Nothing, with a global counter.
- Own favicon (`public/favicon.svg`): a question mark wearing a graduation cap.

## Stack
Cloudflare Pages (static `public/`) + Pages Functions (`functions/api/`) + Workers KV. No other services except Gemini.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/analyze` | POST `{thing, score, category}` | Gemini abstract (or offline fallback) |
| `/api/things` | GET / POST `{thing, score, category, researcher}` | Repository read / submit |
| `/api/nothing` | GET / POST `{clicks}` | Global Nothing counter (clicks batched every 30 s) |

## Deploy (first time)
```bash
cd iitr
npx wrangler login
npx wrangler kv namespace create IITR_KV          # copy the id it prints
# paste that id into wrangler.toml -> [[kv_namespaces]] id
npx wrangler pages project create iitr --production-branch main
npx wrangler pages secret put GEMINI_API_KEY --project-name iitr
npx wrangler pages deploy
```
Local test: `npx wrangler pages dev` (uses a local KV; add `GEMINI_API_KEY=...` to a `.dev.vars` file to test Gemini).

In the rudra-labs monorepo, put this folder at `iitr/` and add it to the GitHub Actions deploy workflow
the same way as the other projects.

## Limits and known issues
- **KV free plan:** 1,000 writes/day and 1 write/second to the same key. Each repository submission is 1 write;
  the Nothing counter batches clicks, so it uses at most 1 write per visitor per 30 s. Past the daily limit,
  submissions fail politely until 00:00 UTC.
- **Concurrency:** the repository is one JSON array in one key, so two submissions in the same second can overwrite
  each other. Acceptable for a joke site; move to Durable Objects or a database if it gets real traffic.
- **Moderation:** submissions are length-limited and links are rejected, but there is no profanity filter.
  Entries can be removed by editing the `things:recent` key in the Cloudflare dashboard.
- **Rate limiting:** the Gemini limit is per-isolate and best-effort only. Consider a Cloudflare rate-limiting rule on
  `/api/analyze` if abuse appears.
- **Gemini model:** set by `GEMINI_MODEL` in `wrangler.toml` (default `gemini-3.5-flash-lite`), with an automatic
  retry on `gemini-2.5-flash` if that name is rejected. Check free-tier availability in Google AI Studio.

IITR is a joke and is not affiliated with IIT Roorkee, IISc, MIT, or any real institution.
