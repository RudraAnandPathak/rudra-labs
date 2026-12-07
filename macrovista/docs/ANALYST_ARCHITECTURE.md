# Gemini Economic Analyst (3.0)
Principle: the platform produces every number; the model only writes about them.

```
question -> POST /api/analyst -> validate + rate limit -> resolveTopic -> context builder (reads /data files server-side)
         -> analytical engines (stats, trade, risk, scenarios) -> AnalystContext (facts with origin and year, formulas, warnings, sources, missing)
         -> Gemini (generateContent, x-goog-api-key header) -> validateAnswer -> [one regeneration] -> verified answer | limited (fact sheet only)
```
- **Browser sends** only the question (3-500 characters), a topic selector (country codes, indicator id, scenario inputs checked against `RANGE`) and up to 4 earlier messages. It cannot supply facts.
- **Topics**: auto (deterministic country and intent detection, including Hindi names), country, compare, indicator, trade, risk, scenario.
- **Prompt rules** (`ANALYST_RULES`): use only the supplied facts; never call a scenario a forecast; separate observation, assumption and model result; state missing data; keep units and years; no causal claims the data cannot support.
- **Validation** (`validateAnswer`): statistics (decimals, |n| > 10, numbers with %/pp/scale words or a currency symbol) must match a context fact within tolerance, including scaled forms and a small derived set (latest vs first, latest vs previous, consecutive steps, max vs min); years must match exactly; source names not in the context, URLs not supplied, and non-negated forecast wording are rejected. It is a filter: in a measured test an invented percentage still matched by chance 7.0% of the time, and it cannot prove that reasoning is right.
- **Failure handling**: fail once -> regenerate with the problems listed; fail twice -> `status: "limited"` with the verified fact sheet and no model text. Key missing -> 503 `not_configured` (fact sheet returned); Gemini 401/403 -> 503 `upstream_auth`; 429 -> 429 with Retry-After; timeout (20 s) -> 504; blocked or empty -> 200 `limited`; other upstream errors -> 502.
- **Cost controls**: context <= 14,000 characters, `maxOutputTokens` 800, temperature 0.2, single-turn answers cached 1 h, 8 requests/minute and 120/hour per IP (in memory per instance; see SECURITY.md).
- **Logging**: error class and HTTP status only. Questions, answers and context are never logged.
- **Model**: `GEMINI_MODEL` (default `gemini-3.5-flash-lite`; must match a plain model-id pattern). Confirm the model is available to your key at deployment; change the variable if not.
Files: `shared/analyst-context.ts`, `shared/context-build.ts`, `functions/api/analyst.ts`, `src/lib/analyst.ts`, `src/components/Analyst.tsx`, `src/pages/Analyst.tsx`.
