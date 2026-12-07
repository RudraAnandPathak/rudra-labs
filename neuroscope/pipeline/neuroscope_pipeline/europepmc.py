"""Europe PMC REST API (https://europepmc.org/RestfulWebService). Open-access subset only."""
from __future__ import annotations
from . import http

API = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
QUERIES = [("cancer immunotherapy", "medicine"), ("Alzheimer's disease", "medicine"), ("type 2 diabetes", "medicine"),
           ("long COVID", "medicine"), ("mRNA vaccine", "medicine"), ("neural circuits", "medicine"),
           ("gut microbiome", "biology"), ("antimicrobial resistance", "biology"), ("single-cell RNA sequencing", "biology"),
           ("CRISPR", "biology"), ("plant stress tolerance", "biology"), ("protein structure", "biology")]


def fetch(per_query: int = 100) -> list[dict]:
    out = []
    for kw, disc in QUERIES:
        q = f'("{kw}") AND OPEN_ACCESS:y AND HAS_ABSTRACT:y AND LANG:eng AND SRC:MED AND FIRST_PDATE:[2024-01-01 TO 2026-11-27]'
        d = http.get(API, {"query": q, "format": "json", "resultType": "core", "pageSize": per_query, "sort": "CITED desc"})
        for r in (d or {}).get("resultList", {}).get("result", []):
            out.append({
                "pmid": r.get("pmid"), "pmcid": r.get("pmcid"), "doi": r.get("doi"), "title": (r.get("title") or "").rstrip("."),
                "abstract": r.get("abstractText") or "", "authors": [a.get("fullName") for a in (r.get("authorList") or {}).get("author", []) if a.get("fullName")],
                "journal": ((r.get("journalInfo") or {}).get("journal") or {}).get("title"), "date": r.get("firstPublicationDate"),
                "cited_by": r.get("citedByCount"), "license": r.get("license"), "discipline": disc, "query": kw, "pub_type": r.get("pubType"),
            })
        print("europepmc", kw, len(out), flush=True)
    return out
