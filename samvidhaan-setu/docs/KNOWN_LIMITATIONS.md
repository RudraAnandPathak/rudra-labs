# Known limitations

## Must read
1. **Not legal advice.** The curated legal content has not been reviewed by a lawyer.
2. **Live AI path untested.** `env.AI.run` was never executed against Workers AI during the build (no credentials). The model name is taken from Cloudflare's documented free-plan list and may need changing (`AI_MODEL` variable). Response shapes `{response}` and `{choices[0].message.content}` are handled; a different shape triggers the safe sources-only fallback.
3. **Office-holder data is secondary and partly unverified.** No District/Block/Gram Panchayat/municipal data. Madhya Pradesh, Odisha and Punjab assembly lists were withheld by the quality gate. Some assemblies show counts slightly above sanctioned strength (e.g. Assam 130/126, Tripura 62/60), probably from by-election or list-timing effects.
4. **Constitution text** is PDF-derived; ~30 minor fragments remain. Compare with the official text.

## Functional gaps
* No Bare Act texts; no full case-law database; 49 judgments only.
* No Hindi or other languages.
* No boundary map (tile map instead).
* 105th/106th Amendment text is not merged into Articles.
* Law Change Monitor is hand-curated, not automated.
* Legal Aid page has no district directory.
* No OCR for scanned PDFs; browser file-upload path not tested end to end.
* Retrieval is keyword-based; broad questions (e.g. "reservation") may surface Articles that are not the best fit.
* Accessibility: no automated or assistive-technology audit run.
* 60 of 106 amendment titles have no verified Act year.

## Operational
* The rate limit is per Cloudflare isolate. Add a WAF rate-limiting rule.
* Workers AI free tier: 10,000 Neurons/day; heavy use will exhaust it and the site falls back to source passages.
* `officeholders.json` is ~1.9 MB uncompressed; consider splitting by State if it grows.


## 2.0 Wave 1
- The live Gemini call has NOT been tested (no key in the build environment). Request/response handling is tested only against mocked `fetch`, built from Google's documentation. Requests use `systemInstruction`, `generationConfig.responseMimeType` and `responseSchema` (confirmed in Google's API reference only for `responseMimeType`; the schema field's current status was ambiguous on the page). If Google returns 400, the provider retries once in plain-JSON mode, and the output is still fully validated.
- Hindi retrieval uses a hand-written keyword map over an English corpus; unusual Hindi phrasing may be refused. Hindi answer quality depends on the model and is not human-reviewed.
- Rate limiting is still per-isolate best effort.
- Waves 2 to 5 of the 2.0 spec are not implemented in this build.
