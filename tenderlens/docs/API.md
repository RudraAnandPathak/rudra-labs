# API

All endpoints are under `/api`. Every endpoint except `/api/health` requires the header `x-workspace-key` (32–128 URL-safe characters). JSON errors look like `{"ok":false,"error":{"code":"...","message":"..."}}`. Browsers must call from the same origin unless `ALLOWED_ORIGINS` lists the origin.

| Method and path | Purpose | Notes |
|---|---|---|
| `GET /health` | Version and which services are configured | No auth, no secrets |
| `GET /documents[?deleted=1]` | List tenders (or recently deleted) | Up to 500 |
| `POST /documents` | Upload | `multipart/form-data`: `file` + `pages` (JSON `[{n,text}]`). 415 on type mismatch, 413 too large, 422 no readable text. Returns `duplicateOf` when the same file already exists |
| `GET /documents/:id` | One tender with its analysis | |
| `PATCH /documents/:id` | `tenderStatus`, `notes`, `name`, `restore` | |
| `DELETE /documents/:id[?permanent=1]` | Soft delete, or purge files and rows | |
| `GET /documents/:id/file[?inline=1]` | Original file | Attachment; inline only for PDFs |
| `GET /documents/:id/text` | Stored page text | |
| `PUT /documents/:id/analysis` | Save the analysis | Body `{analysis}` validated by `AnalysisSchema` |
| `GET`/`PUT /documents/:id/checklist` | Read / replace the checklist | PUT is one batch, last write wins |
| `GET`/`POST /documents/:id/reports` | List / store a report | POST body is the file; `?format=pdf|docx|csv`; magic bytes checked |
| `GET /reports/:id` | Download a stored report | |
| `GET`/`PUT /profile` | Company profile | |
| `GET /stats` | Real counts and recent activity | |
| `GET /workspace/export` | JSON export of the workspace | |
| `DELETE /workspace` | Delete everything | Body `{"confirm":"DELETE ALL"}` |
| `POST /ai/extract` | Gemini extraction, verified | Body `{documentId, consent:true}`; returns `{extraction, discarded, truncated, model}` |
| `POST /ai/ask` | Question answering | Body `{documentId, question, consent:true, history?}`; returns `{answer, model}` |
| `POST /ai/summary` | Executive summary | Body `{documentId, consent:true}` |

AI endpoints return 400 `consent_required` without `consent:true`, 503 `ai_not_configured` without a key, 429 when limits are hit, and 502/504 with generic messages if Gemini fails (upstream details are never returned).
