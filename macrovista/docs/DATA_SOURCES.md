# Data sources
## World Bank WDI (Source ID 2) — indicators
API v2, CC BY 4.0, annual. 21 indicators in `shared/registry.json`, each with code link, unit, coverage, API-last-updated and download dates (Sources page). New in 2.0: external debt (DT.DOD.DECT.GN.ZS), gross capital formation (NE.GDI.TOTL.ZS), household consumption (NE.CON.PRVT.ZS).
## World Bank WITS TradeStats — trade
- Organisation: World Bank, World Integrated Trade Solution. Data source field: "WITS - UNSD Comtrade".
- API: `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/tradestats-trade/...` (SDMX-JSON, no key). Indicators `XPRT-TRD-VL` and `MPRT-TRD-VL`.
- Unit: US$ thousand, current prices. Goods only. Product groups: 16 WITS groups from HS 2-digit chapters.
- Stored: totals by year (1988–latest), 16 product groups by year, partners (countries only) for 2000, 2005, 2010, 2015, 2020 and each country's latest year.
- 190 reporters have data; 27 have none in WITS (e.g. Serbia, Romania, Puerto Rico, North Korea) and are shown as having none.
## Reachability tested from the build environment (2026-11-28)
World Bank WDI and WITS: reachable. IMF DataMapper, FRED: reachable (not used yet). UN Comtrade public preview API: reachable but returned empty or rate-limited results for the queries tried, so not used.
## Provenance fields
Every chart or table shows source organisation, source URL, unit, frequency, API last-updated or response-prepared date, and download date. Methodology text is the source's own definition; limitations are in `docs/KNOWN_LIMITATIONS.md` and on the Sources page.

## 3.0 derived file
`public/data/trade/concentration.json`: import and export partner concentration (HHI of attributed country partners) at each country's latest partner year, built from the WITS files by `scripts/build-trade-summary.mjs`; 190 rows. No new external source in 3.0 (Gemini is not a data source).
