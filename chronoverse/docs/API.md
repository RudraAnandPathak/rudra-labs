# API

| Method | Path | Response |
|---|---|---|
| GET | `/api/health` | `{ ok, ai, model }` |
| POST | `/api/ai` | body `{ question (≤2000 chars), mode, history[] (≤6) }` → `{ text, model, sources[] }`; 503 without key, 413 if body > 40 kB, 429 passed through |
| GET | `/api/today?md=MM-DD` | Wikipedia "On this day" items `{ kind, year, text, url }`, cached 6 h |

Modes: explain, compare, timeline, context, person, civs, document, sources, related, summary.
Environment: `GEMINI_API_KEY` (secret), `GEMINI_MODEL` (optional).
