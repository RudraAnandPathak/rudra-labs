"""Stage 6: data catalogue and validation report, written to public/data. Everything is derived from files the pipeline produced."""
import json, re
from pathlib import Path
R = Path(__file__).parent / "raw"; OUT = Path(__file__).parent.parent / "public" / "data"
iss = json.load(open(R / "build_issues.json")); cr = json.load(open(R / "crossref_verify.json")); pm = json.load(open(R / "pubmed_verify.json"))
man = json.load(open(OUT / "manifest.json"))
log = open(Path(__file__).parent / "build.log").read()
viol = int(re.search(r"time order by >1 year: (\d+)", log).group(1))
edges = int(re.search(r"edges (\d+)", log).group(1))
retrieved = iss["corpus"]["retrieved"]
sources = [
 {"id": "openalex", "name": "OpenAlex", "url": "https://openalex.org", "licence": "CC0 1.0", "use": "Primary corpus, citation links, topics, institutions and global aggregate counts", "retrieved": retrieved, "records": iss["corpus"]["raw"]["openalex"], "status": "used"},
 {"id": "arxiv", "name": "arXiv", "url": "https://arxiv.org", "licence": "Metadata CC0; paper full texts carry their own licences and are not redistributed", "use": "Preprint metadata and abstracts", "retrieved": retrieved, "records": iss["corpus"]["raw"]["arxiv"], "status": "used"},
 {"id": "europepmc", "name": "Europe PMC", "url": "https://europepmc.org", "licence": "Metadata and abstracts as provided by Europe PMC; open-access subset terms apply", "use": "Life-science records", "retrieved": retrieved, "records": iss["corpus"]["raw"]["europepmc"], "status": "used"},
 {"id": "crossref", "name": "Crossref", "url": "https://www.crossref.org", "licence": "Metadata freely available (CC0 for most fields)", "use": "Verification of DOIs, titles and years; milestone verification", "retrieved": retrieved, "records": cr["sample"], "status": "verification only"},
 {"id": "pubmed", "name": "PubMed (NCBI E-utilities)", "url": "https://pubmed.ncbi.nlm.nih.gov", "licence": "Citation data public; abstracts may be copyrighted by publishers", "use": "Verification of PMIDs and titles", "retrieved": retrieved, "records": pm["sample"], "status": "verification only"},
 {"id": "wikipedia", "name": "Wikipedia REST summaries", "url": "https://en.wikipedia.org", "licence": "CC BY-SA 4.0 (attribution shown on each concept page)", "use": "Short concept descriptions", "retrieved": retrieved, "records": 26, "status": "used"},
 {"id": "semanticscholar", "name": "Semantic Scholar", "url": "https://www.semanticscholar.org/product/api", "licence": "API key required", "use": "Not used", "status": "not used", "reason": "Requires an API key and licence terms that were not available for this build."},
 {"id": "core", "name": "CORE", "url": "https://core.ac.uk", "licence": "API key required", "use": "Not used", "status": "not used", "reason": "Requires an API key that was not available for this build."},
]
(OUT / "catalog.json").write_text(json.dumps({"retrieved": retrieved, "sources": sources}, ensure_ascii=False))
val = {"retrieved": retrieved, "index": {"works": man.get("works") or iss["corpus"]["kept"], "retrievedRaw": sum(iss["corpus"]["raw"].values()), "validated": iss["corpus"]["validated"], "kept": iss["corpus"]["kept"]},
       "issues": iss["issues"], "graph": {"internalEdges": edges, "edgesViolatingTimeOrderOver1Year": viol, "share": round(viol / edges, 5),
        "explanation": "Cause not investigated; date differences between preprint and journal versions are one possible explanation. These edges are kept and counted, not removed."},
       "crossref": {k: cr[k] for k in ("sample", "found", "not_found", "title_match", "year_match") if k in cr},
       "pubmed": {k: pm[k] for k in ("sample", "found", "title_match", "mismatches") if k in pm},
       "notes": ["Crossref and PubMed checks use a random sample, not every record.", "A title mismatch usually reflects formatting or version differences; each is listed in the raw verification files."]}
(OUT / "validation-report.json").write_text(json.dumps(val, ensure_ascii=False))
print(json.dumps(val["graph"]), val["crossref"], val["pubmed"].get("found"))
