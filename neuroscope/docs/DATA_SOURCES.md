# Data sources

Retrieved 2026-11-27. The same table is generated into `public/data/catalog.json` and shown on the Data Observatory.

| Source | Role | Licence / terms | Used for |
|---|---|---|---|
| OpenAlex | primary corpus and global aggregates | CC0 | 17,888 indexed works (from 18,000 retrieved), citation links, topics, institutions, global counts |
| arXiv | preprint metadata and abstracts | metadata CC0; full texts keep their own licences and are not redistributed | 1,967 indexed works |
| Europe PMC | life-science records | metadata and abstracts as provided; open-access subset terms apply | 937 indexed works |
| Crossref | verification | metadata freely available (CC0 for most fields) | DOI/title/year checks on a 400-record sample; milestone verification; live DOI lookup |
| PubMed (NCBI E-utilities) | verification | citation data public; abstracts may be copyrighted | PMID/title checks on a 120-record sample |
| Wikipedia REST summaries | concept descriptions | CC BY-SA 4.0 (attribution shown on each concept page) | 26 concept summaries |
| Semantic Scholar | not used | API key required | – |
| CORE | not used | API key required | – |

## What the index is

A **stratified sample**, not a census: for each of 13 disciplines, topics chosen by volume and growth plus topics named in the brief; for each topic the most-cited works, recent works, other works and a supplementary pass (strata sizes: top-cited 6,972, other 5,434, recent 5,482, supplement 2,904). Only English, open-access works with an abstract of at least 80 characters are kept. Retracted works are dropped.

Result: 20,792 works, 75,669 authors, 10,611 institutions, 70,822 vocabulary terms, 41,191 in-index citation edges (8,952 references point outside the index).

## Pipeline

```
run_fetch.py       OpenAlex topics + works, arXiv, Europe PMC       → pipeline/raw/
run_supplement.py  extra works for brief-named topics
run_enrich.py      Wikipedia + OpenAlex concepts; milestone DOI verification (Jaccard title ≥ 0.6 against Crossref/OpenAlex)
run_verify.py      random Crossref/PubMed spot checks
run_build.py       normalise, validate, dedupe, index, LSA, clusters, graph, shards → public/data/
run_catalog.py     catalog.json + validation-report.json
```

`npm run data` runs fetch, supplement and build. The ZIP omits `pipeline/raw/works_openalex.json` (338 MB); re-fetching reproduces it (results will differ as OpenAlex changes).

## Validation (see validation-report.json)

Rejections are counted by reason (retracted, short title, bad year, future date, not English, short abstract, no discipline mapping). Duplicates are merged on DOI, OpenAlex id, PMID, arXiv id, or normalised title+year; the OpenAlex record wins, then Europe PMC, then arXiv. Citation edges that run backwards in time by more than a year: 69 of 41,191 (0.17%); cause not investigated.

Independent spot checks: Crossref sample 400 and PubMed sample 120; counts of found/matching titles and years are in the report. Samples are small and random; they indicate quality, they do not guarantee it.

## Update procedure

Re-run the pipeline, then `npm run build`; `manifest.json` carries the retrieval date shown across the app.
