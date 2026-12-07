# Methodology
General: no interpolation, filling or substitution; missing means missing. Common reference year for rankings. Values stored with 8 significant digits. Charts connect points with straight lines.

## Three kinds of number
Observation (published, with year) · Assumption (set by the user or a labelled default) · Model result (calculated by the formulas below). The scenario pages label each row. **Scenario results are simplified first-round calculations, not forecasts.** Published forecasts (for example IMF WEO) are not used.

## Trade measures
- Share of a partner = partner value ÷ the country's own reported world total.
- Not attributed = world total − sum of country partners (aggregates, unspecified, re-exports).
- HHI = Σ (partner share × 100)² over attributed partners, 0–10,000. Measures concentration, not risk.
- Mirror ratio = exports reported by A to B ÷ imports from A reported by B.
- Annualised growth = (end ÷ start)^(1/years) − 1.

## Comparison modes
Index: each series divided by its value in the first year where all selected countries have data, × 100. Per person: nominal GDP ÷ population of the same year.

## Scenario models (all in `shared/scenarios.ts`, tested against hand-computed values)
**Oil price shock**: M₁ = M₀(1+Δp)(1−eΔp); X₁ = X₀(1+Δp) (fuel group, HS 27); price pressure (pp) = k × ΔM ÷ GDP × 100.
**Currency depreciation**: f = 1/(1−d) − 1; price pressure = φ × (Imports/GDP) × f × 100; real depreciation = max(0, 100d − price pressure); X₁ = X₀(1+εx·r/100); M₁ = M₀(1−εm·r/100); external debt₁ = debt₀(1 + s·f). Export and import prices fixed in US$.
**Interest rates**: extra interest (%GDP) = Δr/100 × debt/GDP × s; growth₁ = growth₀ − θΔr; level gap = −θΔr·n; UIP identity: expected depreciation ≈ Δr per year.
**Global recession**: country shock = β × world shock, with β either from OLS of the country's growth on world growth (≥15 overlapping years from 1990; R² shown) or entered; X₁ = X₀(1+ε·demand shock/100) where demand shock is export-share-weighted regional shocks; M₁ = M₀(1+ε·country shock/100); commodity exports (fuels, minerals, metals) use εc; unemployment₁ = unemployment₀ − okun × country shock (floored at 0).
**Trade disruption**: lost = flow × loss share; replaced = lost imports × s at premium p; M₁ = M − lost + replaced(1+p); X₁ = X − lost exports(1 − redirect); HHI recomputed with replacement spread over remaining suppliers pro rata.

## Uncertainty
Elasticities, pass-through, growth sensitivity and substitution shares are uncertain and differ by country and time; defaults are placeholders, labelled as assumptions, not estimates. Models omit feedback effects, policy responses and timing.

# 3.0 methods
## Risk monitor (`shared/risk.ts`)
No composite score: an economy's condition cannot be reduced to one number without hiding trade-offs, and no published, transparent weighting is adopted. Each of 19 indicators has a value, an observation year or window, and a basis. **Exposure position** = mid-rank share of reporting real countries with a less exposed value ((below + 0.5 x equal) / n x 100), direction-adjusted (higher-is-more-exposed or lower-is-more-exposed); indicators with direction "none" (real interest rate, external debt as currency proxy, change in average inflation) are context only. A category statement "k of n comparable indicators in the highest-exposure quartile (position >= 75)" appears only when at least 3 are comparable. Stale: last observation older than 5 years before the reference year (the latest year with at least 100 reporting countries, or half the peak count for thin series). Missing reasons: no data, stale, too few observations. Windows: 10-year debt change (+/-2 years), 15-year inflation standard deviation (>= 10 obs), 20-year growth volatility, share of years above 10% inflation, contraction years, worst year, 10-year mean growth (>= 8 obs); fuel import share and import HHI come from WITS.
## Insights (`shared/insights.ts`)
Seven rules with fixed thresholds (text in `THRESHOLDS`): inflation vs previous 10 years (>= 2 pp and >= 1.5 sd), growth vs previous 5 years (>= 2 pp), growth volatility (ratio >= 1.5 or <= 2/3 and >= 0.5 pp), import concentration (>= 25% and >= 150 HHI points), trade balance share (>= 5 pp or sign change), debt (>= 5 pp over ~5 years), current account (>= 3 pp). Ranked by standardised strength. Each insight lists observations, comparison period, magnitude, source, explanation and a no-causation caveat.
## Comparison (`shared/compare.ts`)
Rows carry a value basis. Per-person trade = goods value / population; relative to GDP = goods value / nominal GDP, both for the trade year or one year earlier if missing (years shown). Rank = order within the selection, high to low, with ties sharing a rank. World position = mid-rank share of reporting economies (within 2 years of the reference year, at least 50 economies). Real GDP index(t) = index(t-1) x (1 + growth(t)/100), 100 in the base year, chain stops at a gap; base = earliest year giving every country an unbroken chain of more than 10 years.
## Reports (`shared/report.ts`)
Every table, chart and figure comes from the snapshot and the engines above; nothing is typed in. Inflation purchasing power uses the CPI index over 20 years (or the available span). Chart notes flag when an extreme value flattens other lines. An AI narrative, if added, is a separate labelled block that passed the analyst's validation against the same context; it never feeds the tables.
