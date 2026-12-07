# Trend methodology

## Data

OpenAlex yearly publication counts 2010–2025 for each tracked topic (102 in Physics, similar elsewhere) and each discipline's total per year. These are **global counts from OpenAlex**, fetched at build time and kept separate from the index. The index is a stratified sample, so time series computed from it would measure the sampling, not the science.

## Method

For each topic:

1. `share(year) = topic count / discipline total`. This removes the general growth in publishing.
2. Theil–Sen slope of the share, Mann–Kendall trend test (tie-corrected normal approximation with continuity correction, two-sided, α = 0.05) and Kendall's tau.
3. Share ratio = mean share of the last three years ÷ mean share of the first three years. Count ratio, CAGR of counts and Theil–Sen slope of counts are shown too.

## Labels

| Label | Rule |
|---|---|
| rapid growth | significant rising trend and share ratio ≥ 2 |
| growing | significant rising trend and share ratio ≥ 1.25 |
| declining | significant falling trend and share ratio ≤ 0.8 |
| stable | none of the above |
| too small to classify | under 300 works a year on average over the last three years |
| insufficient data | fewer than six years |

“Emerging” in the interface means *rapid growth* with a count ratio ≥ 3. These are statements about **publication volume**. They do not say a topic is a breakthrough, correct, accepted or important, and the page says so.

## Rising keywords

Compares OpenAlex counts of a keyword in 2016–2020 with 2021–2025, with the discipline's total as the baseline. Small early counts produce large ratios; the interface shows both counts and excludes keywords whose two periods total under 1,000 works or that have no early count.

## Field connections

Relative change in the share of one discipline's works that also carry topics of another between the two periods. This measures topic overlap in OpenAlex's classification, not collaboration.

## Known weakness: retroactive classification

OpenAlex assigns topics with an automatic classifier applied to all years. A topic that is new as a *category* can show a very large share ratio (for example 133.9× for “Adversarial Robustness in Machine Learning”) partly because the category is new, not only because activity grew. Treat the largest ratios with caution.

## Tests

`tests/app/trends.test.ts` (synthetic series with known answers, including “growth that only tracks the discipline is stable”, a tiny topic, short and all-zero series) and `tests/app/trends_scipy.test.ts` (Kendall tau-b, Theil–Sen slope and intercept equal SciPy's `kendalltau` and `theilslopes` on eight series to 9 decimals).
