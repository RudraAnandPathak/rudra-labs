# Data source catalogue

| Dataset | File | Source | Licence / status | Class | Retrieved |
|---|---|---|---|---|---|
| Constitution text (to 104th Amendment) | `constitution.json` | GitHub mirror `prince-mishra/the-constitution-of-india` (PDF-derived text of the official Constitution) | Mirror has no licence file. The Constitution is a Government of India publication; verify against legislative.gov.in. Raw text is not redistributed in the release. | verified-secondary | Nov 2026 |
| Cross-check (Preamble, Arts 1–35) | not shipped | `Yash-Handa/The_Constitution_Of_India` | MIT | cross-check only | Nov 2026 |
| Amendments list | `amendments.json` | Wikipedia "List of amendments of the Constitution of India" | CC BY-SA 4.0 | verified-secondary | 27 Nov 2026 |
| Office holders | `officeholders.json` | Wikipedia lists (Lok Sabha, Rajya Sabha, ministries, Governors, CMs, State assemblies, infobox offices) | CC BY-SA 4.0 | verified-secondary, unverified against ECI | 27 Nov 2026 |
| Judgment summaries | `judgments.json` | Written by Rudra Labs from published judgments | Own work; not the judgment text | curated-summary | 27 Nov 2026 |
| Explanations, rights, glossary, scenarios, quiz, institutions, services, Acts | `explanations.json` etc. | Written by Rudra Labs; official portals linked for services | Own work | curated-summary | 27 Nov 2026 |
| Law changes | `law-changes.json` | PRS Legislative Research and news reports, checked 27 Nov 2026 | Facts only | curated, time-sensitive | 27 Nov 2026 |
| Retrieval corpus | `corpus.json` | Derived from the above | derived | derived | build time |

Every record carries or inherits a source, a retrieval date and a data class. Wikipedia-derived files must retain attribution (CC BY-SA 4.0): the site shows source links and the About page states the licence.

## Sources considered and not used

* Wikidata "current holder" statements: stale open-ended statements made "current" results unreliable.
* ECI / Digital Sansad / LGD bulk data: no stable, openly licensed bulk download was relied on; the app links to them for verification. Using them is the recommended way to upgrade the office-holder data.
* India Code / Supreme Court full texts: not bulk-reproduced.
