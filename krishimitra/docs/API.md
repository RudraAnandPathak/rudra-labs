# API reference
All routes are under `/api`, JSON in and out, `Cache-Control: no-store`. Errors: `{ ok:false, error:{ code, message } }`. Input problems return 422, rate limits 429 (calculators 120 per 10 min, AI 40 per 10 min, per salted address hash).

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Service name, version, whether AI is configured, rate-limit store |
| `/api/farm/analyze` | POST | Validates a farm profile; area in acre, hectare and bigha with region note |
| `/api/crops/recommend` | POST | Season, state, soil and water suitability (no yield or income) |
| `/api/soil/analyze` | POST | Classifies soil values against stated ranges; missing is never zero |
| `/api/soil/extract` | POST | Gemini reads a soil report (image/PDF/text). Needs `consent:true` |
| `/api/plant/diagnose` | POST | Gemini plant-photo analysis; never definitive; pesticide doses and mixtures are stripped. Needs `consent:true` |
| `/api/weather` | GET | Open-Meteo forecast with ET0, alerts (simple rules, not IMD), source and time |
| `/api/weather/geocode` | GET | Place search via Open-Meteo geocoding |
| `/api/irrigation/calculate` | POST | FAO-56 water need with stated assumptions |
| `/api/fertilizer/calculate` | POST | Converts a user-supplied nutrient requirement to product kg; refuses if none supplied |
| `/api/market/prices` | GET | AGMARKNET via data.gov.in when configured; otherwise `configured:false` and no prices; stale cache marked |
| `/api/schemes` | GET | Central scheme data (compiled, dated) |
| `/api/schemes/check-eligibility` | POST | Preliminary eligibility guidance |
| `/api/calendar/generate` | POST | Crop task calendar from sowing date |
| `/api/economics/calculate` | POST | Cost/revenue/break-even from user inputs |
| `/api/assistant/chat` | POST | Gemini chat, Hindi/English; context limited to what the app sends; returns confidence, basis, needsOfficialCheck. Needs `consent:true` |
| `/api/reports/generate` | POST | CSV export (PDFs are built in the browser) |

Error codes for AI routes: `consent_required` (400), `ai_not_configured` (503), `ai_bad_output` (502), `ai_unavailable` (502), `ai_timeout` (504).
