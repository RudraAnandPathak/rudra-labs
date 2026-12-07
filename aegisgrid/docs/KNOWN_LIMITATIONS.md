# Known limitations

## Data

- Most indicators are annual and lag 1–3 years. Values come from the provider's release on the collection date (26 Nov 2026) and may since have been revised.
- **Power plants**: the WRI GPPD v1.3 dataset (2021) is no longer maintained. Plants built after 2021 are missing, and retired plants may still be listed. Plants below 10 MW are omitted (0.9% of listed capacity).
- **Dams and cables** come from Wikidata and are partial (2,957 dams; 201 cables). Counts reflect Wikidata coverage, not reality.
- **Cable connections** are schematic arcs between capitals. Routes, landing stations and capacities are not shown, by design and for licensing reasons.
- **Rail and roads** come from Natural Earth and are generalised for small-scale maps. They show network shape, not length or condition. OSM extracts were unreachable during the build.
- **Data centres are not integrated**: no openly licensed, reasonably complete dataset exists (PeeringDB terms; commercial registries). This is the main gap in the Digital module.
- **IEA data is not used** because it is paid. Ember and the Energy Institute (via OWID) are used instead.
- **Projects**: World Bank financing only, located by country. 163 of 1,895 records are regional or multi-country operations and have no single country.
  - The public search API returned no approvals after 19 Dec 2024.
  - 322 projects are classified from their names, because no sector code is published (disclosed per project).
  - Commitment is World Bank financing, not total cost.
- Access indicators measure access, not reliability, affordability or quality. Several (JMP safely managed, clean cooking) are modelled and missing for many countries.
- Rail statistics stop in 2021 for most countries, and only about a third of countries have a recent value.

- **Seven territories drawn on the map have no data or profile**: Taiwan, Kosovo, Western Sahara, Somaliland, Northern Cyprus, the Falkland Islands and the French Southern Territories are not in the World Bank country index. They appear shaded as "no data" and the inspector says so.
- A missing data file returns the site's `index.html` with HTTP 200 (Cloudflare's single-page-app fallback). The app detects the wrong content type and shows an error with retry.

## Analysis

- **The Accessibility Index is experimental.** Weights are value judgements, and excluding missing indicators changes what is compared between countries.
- Correlation results are country-level and descriptive; they say nothing about causation.
- Trend, Welch and Pettitt p-values assume independence and are indicative only.

## Platform

- In-code rate limits are per Workers isolate. Add a Cloudflare WAF rule for hard limits.
- **The real Workers AI model has never been called by these tests.** Workers AI cannot run offline, so the configured-AI path is tested with a simulated binding through the real HTTP handler (success, custom model, failure, timeout, invalid citations). Check one question after deploying.
- The Workers AI path is tested with mocks only. The model can still phrase things imperfectly; answers citing non-existent evidence are rejected automatically, but other errors are possible.
- Maps need WebGL. Browsers without it see a message instead of the map; the rest of each page still works.
- MapLibre (~300 kB gzip) and ECharts (~216 kB gzip) are heavy on slow connections. They are lazy-loaded per page. Measured JavaScript per route (gzip): 93–99 kB for Methodology, Data Observatory and Assistant; about 300 kB for Correlation, History and Reports; about 380 kB for Dashboard and Atlas; about 595 kB for Energy, Transport, Water, Digital, Projects, Access and Country profiles (map + charts). The PDF libraries (about 330 kB gzip) load only when a PDF is exported.
- A country profile requests about 40 indicator files (about 1.4 MB gzip in total on first view); each file holds every country. Files are cached for an hour. Per-country slices would cut this but are a larger change than this release made.
- Timings in the repository tests (LCP, load time) come from software-rendered Chrome without a CDN and are indicative only.
- ESLint is not configured. `tsc` strict mode is the static check.
- There is no offline or PWA mode.
