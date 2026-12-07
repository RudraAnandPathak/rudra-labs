# Known limitations
## Data
- Goods trade only; services (a large share of some economies) are not included. Values are current US$, not inflation-adjusted.
- Partners stored for 2000, 2005, 2010, 2015, 2020 and the latest year only. Latest year differs by country (mostly 2023).
- Bilateral values are by reporter. No bilateral product detail. Product groups are 16 HS groups: "Fuels" combines crude, refined products, gas and coal; electronics are inside "Machinery and electronics".
- 27 economies have no WITS trade record. Dominican Republic and a few others report product/partner sums up to ~13% above their total.
- Food, energy and core inflation are not in WDI. Government debt is central government only (~109 countries). External debt covers low/middle-income economies.
- WITS does not publish its own methodology notes through the API; the site states the unit, coverage and classification it documents.
## Models
- Simplified first-round arithmetic. No feedback, no policy response, no time path beyond what is stated. Defaults for elasticities and pass-through are placeholders.
- Oil shock uses the whole fuels group as an oil proxy. The recession model's historical β uses annual data from 1990 and can be weak (R² is shown and warned about).
- Foreign-currency debt exposure uses total external debt as an upper bound.
## Product
- No "economic vulnerability" score: none is shown because no published, transparent method has been chosen. Country profiles show the underlying indicators instead.
- No major-industry breakdown beyond agriculture/industry/services value added and trade product groups.
- Timeline has 11 events; pre-1960 events have no World Bank statistics.
- Bundle ~736 kB (220 kB gzip); code-splitting not done.
- The live check works only when deployed. UI tests run in jsdom; layout was checked in Chrome at 1360 px and 390 px (no horizontal overflow on 11 pages).

## 3.0
- **Gemini analyst**: all tests used a mocked Gemini; no real-API test has been run. The answer check is a filter (invented percentages still matched by chance 7.0% in a measured test) and cannot verify reasoning. The model id default should be confirmed at deployment. The in-function rate limit is per instance; add a Cloudflare rule.
- **Risk monitor**: no composite score by design. Foreign-currency debt share, reserves, debt maturity, exchange-rate regime and banking-sector data are not available (total external debt is a proxy, low- and middle-income countries only). Central government debt covers about 109 countries. Positions are relative to reporting countries and depend on who reports.
- **Insights** are pattern descriptions from fixed thresholds; they are not explanations or forecasts.
- **Reports**: PDF is English only (standard fonts); use the HTML export for other languages. Charts are static line charts. AI narrative is English only and needs the key.
- **Comparison**: ratios need both parts in the trade year (or one year earlier). Trade is goods only; GDP is nominal.
- **Dashboard**: risk highlights rank single indicators among economies above $10 billion GDP; the freshness note reflects the downloaded snapshot, not live data.
- **Dependencies**: dev-tool audit findings remain (see SECURITY.md). react-router-dom was upgraded to v7.
- **Performance**: main bundle about 731 kB (218 kB gzip) after lazy-loading pages; jsPDF (390 kB) loads only on PDF export.
- **Accessibility**: an axe-core scan (WCAG 2.0/2.1 A and AA rules) of six pages (overview, compare, reports, risk, analyst, country) found three issues, since fixed, and now reports no violations. Automated scans catch only part of the problems; no screen-reader test was done.

## Visual redesign
- The globe is a 2D canvas projection, not WebGL. It is lighter and works without GPU support, but has no tilt, terrain or zoom.
- Globe arcs join country centroids and are drawn only for countries with partner-level trade data (about 190 reporters); partners are limited to the top five per direction.
- The redesign is dark only. Printing and the exported report HTML/PDF use a light layout.
- The globe code is part of the main bundle (about +25 kB, gzip +8 kB); it is not lazy-loaded.
- Visual checks were done in headless Chrome at 1440x900 and 390x844 plus axe-core (WCAG A/AA); no real-device or Safari/Firefox testing.
