# Known issues and limitations

**Data**
- **No backend.** Data freshness equals the last `update.py` run plus whatever the browser fetches live (NVD, EPSS). A scheduled refresh (e.g. a GitHub Action running `update.py`, then redeploying) is the recommended next step; it was not authorised or built.
- **Snapshots age.** The footer shows the retrieval date; the Data page shows each dataset's age.
- **Geography is thin.** Only 45 of 203 Wikidata incidents carry a country; HIBP breaches are placed by the TLD of the breached domain, and generic country-code TLDs (.io, .co, .ai …) are excluded. The map states this bias. It is not a measure of where attacks happen.
- **Wikidata incidents are incomplete** (LOW confidence by design).
- **CERT-In is scraped HTML.** CERT-In publishes no API. The parser is tested on saved pages, but a site redesign would break it; `validate_data.py` and the collapse check in `update.py` would catch that before promotion. Coverage starts January 2024 (the 2023 and earlier archive was not fetched).
- **NVD snapshot only holds CVSS v3.x CRITICAL/HIGH.** The live explorer covers all of NVD. CVSS v4-only and unscored CVEs appear only in live results.
- **Live NVD limits.** Without an API key NVD allows 5 requests per 30 s; the client queues to respect this, so a burst of searches can feel slow. NVD occasionally returns 503; the explorer then falls back to the snapshot and says so.
- **NVD ordering.** NVD has no sort parameter, so "newest first" reads the last 200-record window and sorts client-side; very large result sets need "Load older".

**Links**
- CISA URLs return 403 to non-browser clients, so the pipeline could not machine-verify them; they are standard `cisa.gov` paths and open normally in a browser. `cybercrime.gov.in` was unreachable from the build sandbox and was not link-checked.

**Product**
- **The analyst is retrieval-based, not generative.** It answers only what the datasets support, and says "not found" otherwise. It cannot reason about a user's own environment.
- **Scorecard and phishing results are not stored or sent anywhere** (by design); they reset on reload.
- **Fictional phishing scenarios** teach patterns but cannot cover every real lure.
- English only.

**Tooling**
- `npm audit` (dev dependencies) still reports advisories in vitest's transitive `tinypool`; they affect the test runner only and are not in the shipped bundle. `npm audit --omit=dev` reports 0.
- The Playwright suite stubs NVD/EPSS, so it proves the integration logic and failure handling, not NVD's current availability. Parity of the live parser with the pipeline's parser is tested against real NVD records kept in `src/lib/__fixtures__`. Live NVD was not exercised from the browser suite; on 25 Nov 2026 a direct request confirmed both services return HTTP 200 with `access-control-allow-origin: *`, which is what browser access needs.
