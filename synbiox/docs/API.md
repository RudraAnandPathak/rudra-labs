# SynBioX API

Base path `/api`. JSON responses only. Errors use this shape:

```json
{ "error": { "code": "invalid_input | not_found | upstream_error | rate_limited | ai_not_configured | …", "message": "Human-readable text", "source": "Upstream name, if relevant" } }
```

Every data response includes `retrievedAt` (ISO time the upstream was queried; cached responses keep the original time) and source metadata.

**Rate limits** (per client IP hash): data endpoints 120 per minute (in-memory per isolate); AI endpoints 12 per minute and uploads 8 per 10 minutes (D1-backed, so they hold across isolates). Exceeding a limit returns `429 rate_limited`.

**Caching**: two layers, an in-memory LRU and the D1 `api_cache` table. TTLs: searches 3–6 h, records 1–3 days, WHO data 1 day, AI results 30 days (keyed by a hash of the input). `Cache-Control` headers allow edge caching.

**Validation**: all parameters are length-limited and stripped of control characters. Identifiers are checked against strict patterns (NCT, PMID, UniProt, Ensembl, EFO/MONDO, ChEMBL, PDB). Non-GET requests from another origin are rejected (`403 forbidden_origin`).

## Meta
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Bindings present and whether AI is configured |
| GET | `/stats` | Live counts: Europe PMC total and year-to-date, ClinicalTrials.gov total and recruiting, UniProt reviewed entries. Only complete results are cached; a null value means that source was unreachable |

## Publications
| Method | Path | Parameters |
|---|---|---|
| GET | `/publications/search` | `provider=europepmc\|pubmed`, `q`, `title`, `author`, `from`, `to` (YYYY[-MM[-DD]]), `type` (research, review, systematic_review, meta_analysis, clinical_trial, case_report, preprint), `category` (oncology, neuroscience, immunology, infectious, cardiovascular, genetics, metabolic, pharmacology, microbiology, public_health; Europe PMC only, MeSH-based), `oa=1`, `sort=relevance\|date\|cited`, `pageSize` 5–25, `cursor` (Europe PMC cursorMark) or `page` (PubMed) |
| GET | `/publications/filters` | Category and type definitions, including the exact query each category adds |
| GET | `/publications/get?id=MED:31634902` | Full Europe PMC record (`SRC:ID`) |
| GET | `/publications/related?term=…&size=6` | Newest title/keyword matches |
| GET | `/publications/trending` | Watch-list topics: 90-day window ending 30 days ago vs the same window a year earlier (method included in the response) |
| GET | `/publications/recent` | Newest research articles with abstracts in major MeSH areas |

## Diseases
| GET | `/diseases/search?q=` | Open Targets disease search |
|---|---|---|
| GET | `/diseases/get?id=MONDO_0004979` | Ontology definition, synonyms, therapeutic areas, parents, HPO phenotypes, top 25 associated targets with evidence-type scores, drugs/clinical candidates with max stage, MedlinePlus consumer summary split into overview, causes, risk, symptoms, diagnosis, treatment and prevention (only when the topic title matches), and recent publications |

## Genes and proteins
| GET | `/genes/search?q=&organism=human\|mouse\|rat\|zebrafish\|fly\|yeast` | NCBI Gene (exact symbol first) |
|---|---|---|
| GET | `/genes/get?id=7157` | NCBI summary, location and aliases; Ensembl lookup; UniProt proteins for the gene; Open Targets target (function, GO processes, Reactome pathways, diseases, drugs; human only); related publications |
| GET | `/proteins/search?q=&organism=&reviewed=0\|1` | UniProtKB search |
| GET | `/proteins/get?id=P04637` | Function, location, GO biological processes with evidence codes, disease involvement, PDB entries, AlphaFold, Reactome and cited PMIDs |

## Clinical trials
| GET | `/trials/search` | `condition`, `intervention`, `title`, `term`, `location`, `status` (comma list of RECRUITING, NOT_YET_RECRUITING, ACTIVE_NOT_RECRUITING, ENROLLING_BY_INVITATION, COMPLETED, SUSPENDED, TERMINATED, WITHDRAWN, UNKNOWN), `phase` (EARLY_PHASE1, PHASE1…PHASE4, NA), `sort=relevance\|updated\|start`, `pageSize` 5–50, `pageToken` |
|---|---|---|
| GET | `/trials/get?id=NCT…` | Full record including locations, eligibility and outcomes |
| GET | `/trials/updates` | Most recently updated recruiting interventional studies |

## Drugs
| GET | `/drugs/search?q=` | openFDA labels (deduplicated) and ChEMBL molecules (Open Targets) |
|---|---|---|
| GET | `/drugs/get?name=&label=&chembl=` | Best-matching FDA label (single-ingredient prescription labels preferred) with indications, boxed warning, warnings, contraindications, label adverse reactions, interactions and mechanism; Drugs@FDA applications; FAERS totals, serious count and top 15 reaction terms **with a causality caveat**; ChEMBL mechanisms, indications by max stage, regulatory warnings; related publications |

## Knowledge graph
| GET | `/graph/search?q=` | Diseases, targets and drugs (Open Targets); a UniProt accession resolves to a protein and an NCT id to a trial |
|---|---|---|
| GET | `/graph/expand?type=disease\|gene\|protein\|drug\|trial\|process\|pathway&ref=` | Returns `{center, nodes, edges, notes}`. Each edge has `type`, `label`, `evidence` (text explaining the record) and `provenance {name,url}`. Relationship types: associated_with, encodes, targets, indicated_for, studies, tests, involved_in, participates_in, mentions. Literature `mentions` edges are explicitly co-occurrence. A `disease` ref of the form `name:<text>` is resolved by name search, which is noted in `notes` |

## Observatory
| GET | `/observatory/indicators` | 17 verified WHO GHO indicators with definitions, units and direction |
|---|---|---|
| GET | `/observatory/data?indicator=CODE` | Country-level points (both sexes / total where applicable), years, WHO last-modified date. Projections beyond the current year are excluded |
| GET | `/observatory/research?year=` | Europe PMC publication counts by author-affiliation country (40 countries, alias-aware) with the method and its caveats |

## Structures, molecules and pathways
| GET | `/structures/pdb?id=1TUP` | PDB (or mmCIF for large entries) file plus entry metadata |
|---|---|---|
| GET | `/structures/alphafold?id=P04637` | AlphaFold model file plus pLDDT, labelled as a prediction |
| GET | `/molecules?name=caffeine` | PubChem properties and 3D SDF (2D fallback, labelled) |
| GET | `/pathways?q=` | Reactome human pathway search with diagram export URLs |

## AI (Gemini)
All AI endpoints are POST with JSON, rate-limited, and return `503 ai_not_configured` when no key is set.

| Path | Body | Returns |
|---|---|---|
| `/ai/analyze` | `{paper:{id,title,authors,journal,year,doi,url,abstract,fullTextExcerpt?}, mode:"beginner"\|"research", focus?}` | Structured analysis: summary, objectives, methodology, key findings with supporting results, author interpretations, statistics explained, limitations (stated vs inferred), terminology, uncertainty, consensus note. Returns `422` if the record has no usable abstract |
| `/ai/explain` | `{term, context?, mode}` | Definition, explanation, related terms, common misconception (labelled general knowledge) |
| `/ai/compare` | `{papers:[2–5], mode}` | 8-dimension matrix, agreements, disagreements with possible reasons, methodological differences, synthesis, caveats |
| `/ai/chat` | `{question, history?, mode, useLiterature?, paperIds?, docIds?, documents?}` | Answer with `[P#]`/`[D#.#]` citations; `citations` (only labels that were retrieved), `retrieved`, `removedCitations`, `notes` |

Prompt-injection defences: all supplied text is wrapped in `<source>`/`<document>` tags, attempts to close those tags are neutralised, and the system prompt states that embedded instructions are data. Citations are validated after generation.

## Documents
| Method | Path | Notes |
|---|---|---|
| POST | `/documents/upload` | multipart `file`: PDF, DOCX, TXT or MD, at most 10 MB. Magic bytes are checked against the extension. DOCX is read as XML from the zip, with only `word/document.xml` inflated and an inflated-size cap. PDF text comes from unpdf (pdf.js), nothing is executed. Returns metadata, a preview, and `chunks` when D1 is unavailable. Passages expire after 7 days |
| DELETE | `/documents/delete?id=` | Removes passages and the R2 object |
