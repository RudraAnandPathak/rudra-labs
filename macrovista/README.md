# MacroVista 3.0: Global Risk Intelligence, Gemini Economic Analyst and Research Automation
A Rudra Labs project. Real World Bank and UN Comtrade (via WITS) data, with sources on every chart.
EXPLORE → UNDERSTAND TRADE → INVESTIGATE RISKS → SIMULATE → ANALYSE WITH AI → GENERATE REPORTS.

| Page | What it does |
|---|---|
| Overview (Dashboard 2.0) | Workflow entry points, data-freshness note, world totals, map, rankings, inflation overview, trade relationships, risk highlights, notable changes |
| Economy explorer | 21 indicators, up to six countries; values, index (start = 100) or per person; CSV |
| Country profiles | Indicators, structure, trends, rule-based noteworthy changes, trade partners; links into every other module |
| Inflation | Comparison, rankings, CPI vs deflator, purchasing-power calculator |
| Trade explorer | Goods exports/imports, partners, product groups, bilateral view, CSV |
| Relationship map | Force graph of a country's top partners |
| Scenario engine | Oil shock, currency depreciation, interest rates, global recession, trade disruption (not forecasts) |
| Risk monitor | 19 exposure indicators in five categories, with method, caveats and CSV. No composite score |
| Compare | Indicators, trade ratios, exposure positions and an oil scenario side by side, value basis stated on every row |
| Economic analyst | Questions answered by Gemini from server-built data context, checked before display (needs `GEMINI_API_KEY`) |
| Reports | Seven report types; PDF, CSV and print-ready HTML; optional labelled AI narrative |
| Timeline | 11 sourced events with statistics around them |

## Run
```
npm ci
npm run dev
npm test              # 294 tests (Gemini is mocked in all of them)
npm run build         # validate data + typecheck + production build -> dist/
npm run fetch:data && npm run build:map   # refresh World Bank WDI snapshot
npm run fetch:trade                       # refresh WITS trade snapshot (about 1 hour; resumable)
```
The site needs no login and no database. Only the Economic analyst needs a secret (`GEMINI_API_KEY`); without it the analyst page says so and shows the verified facts. See `docs/DEPLOYMENT.md` and `docs/SECURITY.md`. For local analyst testing copy `.dev.vars.example` to `.dev.vars`.
