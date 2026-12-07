# Data sources and methodology

All data retrieved 24–25 Nov 2026. Each dataset appears in the register on `/data` with the fields below.

| Dataset | Source | Verification / confidence | Records |
|---------|--------|---------------------------|---------|
| NVD snapshot (last 30 days, CVSS v3 CRITICAL/HIGH) | NIST NVD API 2.0 | OFFICIAL / HIGH | 400 |
| Notable CVEs | NVD, curated list | OFFICIAL / HIGH | 19 |
| NVD monthly counts | NVD API (totalResults per month) | OFFICIAL / HIGH | 60 months |
| CISA Known Exploited Vulnerabilities | cisa.gov KEV JSON | OFFICIAL / HIGH | 1,795 |
| MITRE CWE | cwe.mitre.org XML | OFFICIAL / HIGH | 984 |
| CERT-In advisories | cert-in.org.in (scraped HTML) | OFFICIAL / HIGH | 180 |
| Security news | 12 publisher RSS/Atom feeds | REPORTED / MEDIUM (official feeds flagged) | 207 stories |
| Data breaches | Have I Been Pwned public breach list | COMMUNITY / MEDIUM | 958 |
| Notable incidents | Wikidata SPARQL | COMMUNITY / LOW | 203 |
| Timeline | Editorial, each entry with a source URL, plus KEV/Wikidata | EDITORIAL / MEDIUM | 296 |
| EPSS | FIRST api.first.org (live) | OFFICIAL / HIGH | per CVE |

## Rules
1. No figure is typed in by hand. Counts are computed in `build_data.py` from kept raw files.
2. Every record has `source, url, published, retrieved, verification, confidence`; the validator fails the build otherwise.
3. News is clustered by canonical URL and title similarity; the original publisher is kept and other outlets are listed as "also reported by".
4. "Reported" means a publisher said so; "official" means the vendor, government or standards body said so. The two are never merged.
5. Maps and rankings state their bias: public datasets over-represent large, English-language, consumer-facing events. A country with no records is a gap in the data, not a safe country.
6. Wikidata incidents are LOW confidence because the class is incompletely populated.
7. HIBP: breaches flagged fabricated or sensitive by HIBP are excluded from the public dataset (the counts dropped are recorded in the manifest).

## Historical records
`history.json` records one row per data refresh (counts and KEV release) so growth can be charted over time; `trends.json` holds 60 months of NVD counts; KEV carries `dateAdded` for every entry; CERT-In
advisories reach back to 2024; the timeline begins in 1988.
