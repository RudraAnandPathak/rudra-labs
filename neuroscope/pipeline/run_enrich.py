"""Stage 5: Wikipedia summaries and OpenAlex concept records for the concept explorer; verification of the milestone list."""
import json, re, urllib.parse
from pathlib import Path
from neuroscope_pipeline import http, curated
from neuroscope_pipeline.text import tokenize
RAW = Path(__file__).parent / "raw"
OA = "https://api.openalex.org"

def jacc(a, b):
    a, b = set(tokenize(a)), set(tokenize(b)); return len(a & b) / max(1, len(a | b))

concepts = []
for key, label, disc, query, wiki, oa_q, status, note in curated.CONCEPTS:
    try: w = http.get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(wiki, safe="()_"), {}, ttl_days=365)
    except RuntimeError as e: print("wiki failed", key, e, flush=True); w = None
    c = http.get(f"{OA}/concepts", {"search": oa_q, "per-page": 1})
    cr = ((c or {}).get("results") or [None])[0]
    entry = {"key": key, "label": label, "discipline": disc, "query": query, "status": status, "note": note,
             "wiki": {"title": w.get("title"), "extract": w.get("extract"), "url": (w.get("content_urls") or {}).get("desktop", {}).get("page"), "description": w.get("description")} if w else None,
             "openalex": None}
    if cr:
        entry["openalex"] = {"id": cr["id"].rsplit("/", 1)[-1], "name": cr["display_name"], "description": cr.get("description"), "works": cr.get("works_count"),
                             "related": [{"name": r["display_name"], "score": round(r["score"], 1)} for r in (cr.get("related_concepts") or [])[:8]],
                             "ancestors": [a["display_name"] for a in (cr.get("ancestors") or [])],
                             "byYear": {str(x["year"]): x["works_count"] for x in (cr.get("counts_by_year") or []) if 1990 <= x["year"] <= 2025}}
    concepts.append(entry)
    print("concept", key, bool(w), bool(cr), flush=True)
(RAW / "concepts.json").write_text(json.dumps({"retrieved": http.today(), "concepts": concepts}))

ms, dropped = [], []
for doi, title, ev, why, disc in curated.MILESTONES:
    enc = urllib.parse.quote(doi, safe="")
    m = None
    r = http.get(f"https://api.crossref.org/works/{enc}", {})
    if r:
        mm = r["message"]; t = (mm.get("title") or [""])[0]
        yr = ((mm.get("issued") or {}).get("date-parts") or [[None]])[0][0]
        authors = [f"{a.get('given','')} {a.get('family','')}".strip() for a in mm.get("author", [])][:4]
        venue = (mm.get("container-title") or [""])[0]
        if t and jacc(t, title) >= 0.6: m = {"provider": "Crossref", "title": t, "year": yr, "authors": authors, "venue": venue, "n_authors": len(mm.get("author", []))}
    if m is None:
        r = http.get(f"{OA}/works/doi:{doi}", {"select": "id,title,publication_year,authorships,primary_location"})
        if r and r.get("title") and jacc(r["title"], title) >= 0.6:
            m = {"provider": "OpenAlex", "title": r["title"], "year": r["publication_year"], "authors": [a["author"]["display_name"] for a in r["authorships"][:4]],
                 "venue": ((r.get("primary_location") or {}).get("source") or {}).get("display_name") or "arXiv", "n_authors": len(r["authorships"])}
    if m is None: dropped.append(doi); print("DROPPED", doi, flush=True); continue
    ms.append({"doi": doi, "title": m["title"], "year": m["year"], "eventYear": ev, "authors": m["authors"], "nAuthors": m["n_authors"], "venue": m["venue"], "why": why,
               "discipline": disc, "verifiedBy": m["provider"]})
ms.sort(key=lambda x: (x["eventYear"] or x["year"] or 0, x["year"] or 0))
(RAW / "milestones.json").write_text(json.dumps({"retrieved": http.today(), "milestones": ms, "dropped": dropped}))
print("milestones", len(ms), "dropped", dropped, flush=True)
