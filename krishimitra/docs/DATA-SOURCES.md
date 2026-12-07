# Data sources and honesty notes
| Data | Source | Status |
|---|---|---|
| Weather, ET0 | Open-Meteo forecast API (free tier is for non-commercial use; a commercial deployment needs a paid plan) | Live, time and source shown |
| Place search | Open-Meteo geocoding | Live |
| Mandi prices | AGMARKNET through data.gov.in | **Not activated**: needs your API key and the exact resource URL. CSV import works without it |
| Maps | OpenStreetMap tiles via Leaflet (see tile usage policy before heavy traffic) | Live |
| Crop and soil reference ranges | Compiled from public references (FAO-56, Soil Health Card critical limits, ICAR/state material) | Compiled, **not verified line by line**; each result names its range source |
| Schemes | PM-KISAN, PMFBY, KCC, Soil Health Card, PMKSY, AIF, compiled from public descriptions (`compiled: 2026-12`) | **Not live-checked**; state schemes excluded; amounts only where stable |
| Alerts | Rules over the forecast (heat 40°C, cold 4°C, rain 64.5 mm, wind 40 km/h, 7 dry days) | Not IMD warnings; IMD is not integrated |
| AI | Google Gemini, server-side | Not tested against the live API in this build |

Nothing is shown as "verified". No restricted site is scraped.
