"""Stage 3: verify a random sample of records against independent providers (Crossref, PubMed). Results feed the validation report."""
import json, random, re
from pathlib import Path
from neuroscope_pipeline import http, corpus
from neuroscope_pipeline.text import tokenize
RAW = Path(__file__).parent / "raw"
docs, issues, meta = corpus.load_corpus()
rng = random.Random(1)

def jacc(a, b):
    a, b = set(tokenize(a)), set(tokenize(b)); return len(a & b) / max(1, len(a | b))

with_doi = sorted([d for d in docs if d["doi"] and d["src"] == "openalex"], key=lambda d: d["doi"])
cr_sample = rng.sample(with_doi, 400)
cr = {"retrieved": http.today(), "sample": len(cr_sample), "found": 0, "not_found": 0, "title_match": 0, "year_match": 0, "cites_pairs": [], "mismatches": []}
for d in cr_sample:
    r = http.get("https://api.crossref.org/works/" + d["doi"].replace("/", "%2F").replace("<", "%3C"), {}, ttl_days=365)
    if not r: cr["not_found"] += 1; continue
    m = r["message"]; cr["found"] += 1
    t = (m.get("title") or [""])[0]; j = jacc(t, d["title"])
    yr = ((m.get("issued") or {}).get("date-parts") or [[None]])[0][0]
    if j >= 0.8: cr["title_match"] += 1
    else: cr["mismatches"].append({"doi": d["doi"], "ours": d["title"][:120], "crossref": t[:120], "jaccard": round(j, 2)})
    if yr is not None and abs(yr - d["year"]) <= 1: cr["year_match"] += 1
    if m.get("is-referenced-by-count") is not None and d["cites"] is not None: cr["cites_pairs"].append([d["cites"], m["is-referenced-by-count"]])
(RAW / "crossref_verify.json").write_text(json.dumps(cr))
print("crossref", {k: v for k, v in cr.items() if k not in ("cites_pairs", "mismatches")}, len(cr["mismatches"]), flush=True)

pm = [d for d in docs if d["ids"].get("pmid")]
pm_sample = rng.sample(sorted(pm, key=lambda d: d["ids"]["pmid"]), min(120, len(pm)))
out = {"retrieved": http.today(), "sample": len(pm_sample), "found": 0, "title_match": 0, "mismatches": []}
for i in range(0, len(pm_sample), 40):
    chunk = pm_sample[i:i + 40]
    r = http.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi", {"db": "pubmed", "id": ",".join(d["ids"]["pmid"] for d in chunk), "retmode": "json"})
    res = (r or {}).get("result", {})
    for d in chunk:
        e = res.get(d["ids"]["pmid"])
        if not e or "title" not in e: continue
        out["found"] += 1
        j = jacc(e["title"], d["title"])
        if j >= 0.8: out["title_match"] += 1
        else: out["mismatches"].append({"pmid": d["ids"]["pmid"], "jaccard": round(j, 2)})
(RAW / "pubmed_verify.json").write_text(json.dumps(out))
print("pubmed", out, flush=True)
