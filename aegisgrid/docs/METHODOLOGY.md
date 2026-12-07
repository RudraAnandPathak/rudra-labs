# Methodology

The in-app Methodology page (`/methodology`) is the user-facing version. This file records the same rules for developers.

## Pipeline

- Sources are fetched over HTTPS with three retries, exponential backoff and a 12-hour disk cache. If a fetch fails and a cached copy exists, the stale copy is used and the failure is recorded in `catalog.json → fetch_failures`.
- World Bank indicators come from `api.worldbank.org/v2/country/all/indicator/{code}?date=1990:2025`. Country rows are kept only for the 217 economies in the WB country list. Published aggregates (WLD and the seven regions) are kept separately and never recomputed.
- OWID columns come from the energy-data CSV. The OWID `World` row is used as the WLD aggregate.
- Plausibility bounds apply to country values only. Removed values are counted and disclosed as a validation warning. Two bounds were widened after inspection so that genuine extremes are kept:
  - Net electricity imports: −1000 to 100% of demand. Paraguay and Bhutan are large net exporters.
  - CO₂ per person: 0–250 t. Palau's published values exceed 100 t.
- Validation checks run on the data:
  - country coverage
  - value ranges
  - duplicate country–year pairs
  - temporal completeness
  - recent coverage (the last 5 years)
  - stale latest year
  - for points: coordinate range, null island, duplicate IDs and names
  - for projects: known status values and closing date not before approval
  - recency of the latest approval
- Filters applied:
  - Power plants ≥10 MW (21,338 of 34,936; 99.1% of listed capacity).
  - Airports: large and medium only.
  - Railways at scalerank ≤8, simplified to 0.01°.
  - Roads: Major Highway or Beltway at scalerank ≤7.
  - Cities ≥750,000 people.
  - Dams 15–400 m tall with coordinates.
- Projects:
  - Source: all World Bank projects approved since 2015-01-01, plus the current pipeline.
  - Classified as energy, transport, water, digital or urban from WB sector names. Where no sector is published, the project name is used, and `classified_by` records which method applied.
  - Projects classed as non-infrastructure (1,345) or unclassified (501) are excluded and counted.

## Analysis

| Feature | Method |
|---|---|
| Map / ranking value | Latest value ≤ selected year and ≥ year − 5 |
| Accessibility index | Weighted mean of 0–100 scores over *available* indicators (missing values excluded, not zero); LPI rescaled (v−1)/4×100; ≥4 of 6 indicators required; coverage = available weight share; confidence high (≥80% coverage and all inputs ≤3 yrs old), medium (≥60%), low |
| Correlation | Latest X, Y per country within the window; pairs > 3 years apart dropped; Pearson, Spearman (average ranks), t-test p-values; OLS with internally studentised residuals, leverage and Cook's D; outlier if \|r*\| > 2.5 or D > 4/n |
| Trends | OLS slope with lag-1 autocorrelation-adjusted effective n; CAGR; % change; centred moving average; Pettitt change point; Welch comparison of halves |
| Reports | First and last reported values inside the period; change = difference; observations computed (highest, lowest, largest change, missing, differing years) |
| Assistant | BM25 over explainers, world facts, dataset descriptions and country fact sheets → prompt with numbered evidence → answers citing non-existent evidence are rejected → fallback to retrieved records |

All statistical functions are tested against SciPy, NumPy or the Python pipeline (see TESTING.md).

## Annotations

The Historical Explorer annotates only three events, each verified against its source page during development:

- WHO characterises COVID-19 as a pandemic, 11 March 2020 (WHO).
- 2030 Agenda adopted, 25–27 September 2015 (UN).
- Fukushima Daiichi accident, 11 March 2011 (IAEA).
