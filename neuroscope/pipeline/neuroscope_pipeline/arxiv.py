"""arXiv API (https://info.arxiv.org/help/api). Metadata is CC0. Limit: one request per ~3 s, results capped per call."""
from __future__ import annotations
import re, xml.etree.ElementTree as ET
from . import http

API = "https://export.arxiv.org/api/query"
NS = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
# category -> discipline (documented in docs/DATA_SOURCES.md)
QUERIES = [("quant-ph", "physics"), ("cond-mat.mtrl-sci", "materials"), ("hep-th", "physics"), ("gr-qc", "physics"),
           ("astro-ph.CO", "astronomy"), ("astro-ph.GA", "astronomy"), ("astro-ph.EP", "astronomy"),
           ("math.NT", "mathematics"), ("math.PR", "mathematics"), ("cs.LG", "ai"), ("cs.CV", "ai"), ("cs.CL", "ai"),
           ("cs.CR", "computer-science"), ("cs.DS", "computer-science"), ("physics.ao-ph", "earth-sciences"),
           ("physics.chem-ph", "chemistry"), ("q-bio.NC", "biology"), ("q-bio.GN", "biology"), ("econ.EM", "economics"),
           ("eess.SP", "engineering"), ("physics.soc-ph", "physics")]


def fetch(per_query: int = 100) -> list[dict]:
    out = []
    for cat, disc in QUERIES:
        txt = http.get(API, {"search_query": f"cat:{cat}", "sortBy": "submittedDate", "sortOrder": "descending", "start": 0, "max_results": per_query}, kind="text")
        root = ET.fromstring(txt)
        for e in root.findall("a:entry", NS):
            idurl = e.findtext("a:id", "", NS)
            aid = re.sub(r"v\d+$", "", idurl.rsplit("/abs/", 1)[-1])
            doi = e.findtext("x:doi", None, NS)
            out.append({
                "arxiv_id": aid, "title": " ".join((e.findtext("a:title", "", NS) or "").split()),
                "abstract": " ".join((e.findtext("a:summary", "", NS) or "").split()),
                "authors": [a.findtext("a:name", "", NS) for a in e.findall("a:author", NS)],
                "published": (e.findtext("a:published", "", NS) or "")[:10], "doi": doi,
                "primary_category": (e.find("x:primary_category", NS).get("term") if e.find("x:primary_category", NS) is not None else cat),
                "journal_ref": e.findtext("x:journal_ref", None, NS), "discipline": disc, "query": cat,
            })
        print("arxiv", cat, len(out), flush=True)
    return out
