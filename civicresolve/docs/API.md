# API

Base path `/api`. JSON in and out. Errors: `{ "ok": false, "error": { "code", "message" } }`. Same-origin only unless `ALLOWED_ORIGINS` lists the caller (otherwise `403 origin_not_allowed`). Requests need `content-type: application/json` (`415 unsupported_media_type`). Invalid bodies give `422 invalid_request` / `invalid_input`; too large `413`; rate limited `429`.

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/health` | | status, version, dataset counts, `ai.configured`, `database` |
| GET | `/services` | `?category=&state=` | service summaries |
| POST | `/services/search` | `{query, limit?, category?, state?}` | `results[]` (id, name, score, confidence, matched), related `schemes`, `suggestions`/`fallback` when nothing matches |
| GET | `/services/{id}` | | full record with department and sources |
| POST | `/eligibility/check` | `{serviceId, profile}` | `result` with status, per-rule checks, missing fields, conflicts, stated criteria |
| POST | `/documents/checklist` | `{serviceId, have[]}` | checklist, readiness %, "no verified list" note when unverified |
| POST | `/guides/generate` | `{serviceId, done[]}` | guide steps with sources, progress, "does not submit" notice |
| POST | `/assistant/chat` | `{messages[], lang, consent}` | `reply{answer, mode, sources, needsOfficialCheck}`; `mode` is `ai_with_verified_context`, `verified_data_only` or `no_verified_data` |
| GET | `/schemes` | `?id=` | schemes |
| GET | `/departments` | `?q=&state=&district=&level=` | departments with contact sources |
| POST | `/grievances/classify` | `{text}` | category, confidence, alternatives |
| POST | `/grievances/generate` | complaint fields | `complaint`, `submitted:false`, `stored:false` |
| POST | `/forms/explain` | `{fileName, mimeType, dataBase64, lang, consent, useAi}` | `status` `ok` / `no_text_layer` / `ok_scanned` / `unreadable`, analysis, optional AI explanation. Errors: `file_not_pdf` 415, `file_too_large` 413, `file_empty`, `file_unreadable`, `pdf_encrypted`, `pdf_corrupt` (422) |
| POST | `/applications/save` | application record | normalised record, `stored: "client_only"` |
| POST | `/reports/generate` | `{type, lang, format, ...}` | report document as JSON or text (PDFs are drawn in the browser) |
