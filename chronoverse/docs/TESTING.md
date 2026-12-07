# Testing

`npm test` — 23 Vitest tests, passing:
- every content file validated against its schema; unique ids; all cross-references resolve; collection references resolve;
- date formatting (BCE/CE, circa, centuries, ongoing, life dates), year arithmetic across the missing year 0, overlap and activity;
- search ranking and type filters; retrieval for the five example questions in the brief;
- source shorthand resolution; local Today-in-History lookups.

Browser checks (headless Chrome, 1440×900 and 390×844): every route, a missing-route page, autocomplete → profile navigation, timeline event selection and next/previous, vertical view, atlas marker panel and location search, three challenge types, comparison of three civilisations, India kingdom map. No page errors.

Not yet tested: live Gemini and Wikipedia calls (need a deployed environment).
