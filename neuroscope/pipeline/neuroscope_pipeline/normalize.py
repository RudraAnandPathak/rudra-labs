"""Normalisation, validation and de-duplication of scholarly records from several providers into one schema."""
from __future__ import annotations
import re, html
from collections import Counter
from .config import discipline_of
from .openalex import invert, short
from .text import norm_name

DOI_RE = re.compile(r"^10\.\d{4,9}/\S+$")
TAG_RE = re.compile(r"<[^>]+>")
MAX_ABSTRACT = 3500
MIN_ABSTRACT = 80
SRC_PRIORITY = {"openalex": 0, "europepmc": 1, "arxiv": 2}


def norm_doi(d: str | None) -> str | None:
    if not d: return None
    d = d.strip().lower()
    d = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", d); d = re.sub(r"^doi:\s*", "", d)
    return d if DOI_RE.match(d) else None


def clean_text(s: str | None) -> str:
    s = html.unescape(TAG_RE.sub(" ", s or ""))
    s = re.sub(r"\s+", " ", s).strip()
    return re.sub(r"^(?:abstract|summary)\s*[:.\-]?\s+", "", s, flags=re.I)


def title_key(title: str, year: int | None) -> str:
    return re.sub(r"[^a-z0-9]", "", norm_name(title)) + (f"|{year}" if year else "")


def pick_authors(auth: list) -> list:
    if len(auth) <= 30: return auth
    return auth[:29] + [auth[-1]]


def from_openalex(w: dict) -> dict | None:
    pt = w.get("primary_topic") or {}
    disc = discipline_of(short((pt.get("field") or {}).get("id")), short((pt.get("subfield") or {}).get("id")))
    loc = w.get("primary_location") or {}
    src = loc.get("source") or {}
    oa = w.get("open_access") or {}
    authors = []
    for a in w.get("authorships") or []:
        au = a.get("author") or {}
        authors.append({"name": au.get("display_name") or a.get("raw_author_name") or "", "id": short(au.get("id")),
                        "insts": [{"id": short(i.get("id")), "name": i.get("display_name"), "cc": i.get("country_code")} for i in a.get("institutions") or [] if i.get("id")]})
    ids = {}
    if (w.get("ids") or {}).get("pmid"): ids["pmid"] = w["ids"]["pmid"].rsplit("/", 1)[-1]
    return {
        "src": "openalex", "oaid": short(w["id"]), "doi": norm_doi(w.get("doi")), "title": clean_text(w.get("title") or w.get("display_name")).rstrip("."),
        "abstract": clean_text(invert(w.get("abstract_inverted_index"))), "year": w.get("publication_year"), "date": w.get("publication_date"),
        "type": w.get("type") or "article", "venue": src.get("display_name") or ("OpenAlex" if not src else ""), "cites": w.get("cited_by_count"), "cites_provider": "OpenAlex",
        "authors": pick_authors([a for a in authors if a["name"]]), "author_count": len(w.get("authorships") or []),
        "disc": disc, "topic": pt.get("display_name"), "topic_id": short(pt.get("id")),
        "topics": [t["display_name"] for t in (w.get("topics") or [])[:5]],
        "keywords": [k["display_name"] for k in (w.get("keywords") or [])[:8]],
        "concepts": [[c["display_name"], round(c["score"], 2)] for c in (w.get("concepts") or []) if c.get("score", 0) >= 0.4][:8],
        "refs": [short(r) for r in (w.get("referenced_works") or [])], "nref": w.get("referenced_works_count"),
        "oa": bool(oa.get("is_oa")), "license": loc.get("license"), "url": oa.get("oa_url") or loc.get("landing_page_url"), "ids": ids,
        "retracted": bool(w.get("is_retracted")), "language": w.get("language"), "stratum": w.get("_stratum"),
    }


def from_arxiv(r: dict) -> dict:
    doi = norm_doi(r.get("doi")) or f"10.48550/arxiv.{r['arxiv_id'].lower()}"
    return {
        "src": "arxiv", "oaid": None, "doi": doi, "title": clean_text(r["title"]).rstrip("."), "abstract": clean_text(r["abstract"]),
        "year": int(r["published"][:4]) if r.get("published") else None, "date": r.get("published"), "type": "preprint",
        "venue": f"arXiv ({r['primary_category']})", "cites": None, "cites_provider": None,
        "authors": [{"name": a, "id": None, "insts": []} for a in pick_authors(r.get("authors") or [])], "author_count": len(r.get("authors") or []),
        "disc": r["discipline"], "topic": None, "topic_id": None, "topics": [r["primary_category"]], "keywords": [], "concepts": [],
        "refs": None, "nref": None, "oa": True, "license": None, "url": f"https://arxiv.org/abs/{r['arxiv_id']}", "ids": {"arxiv": r["arxiv_id"]},
        "retracted": False, "language": "en", "stratum": "supplement",
    }


def from_epmc(r: dict) -> dict:
    ids = {k: r[k] for k in ("pmid", "pmcid") if r.get(k)}
    link = f"https://europepmc.org/article/MED/{r['pmid']}" if r.get("pmid") else None
    return {
        "src": "europepmc", "oaid": None, "doi": norm_doi(r.get("doi")), "title": clean_text(r["title"]).rstrip("."), "abstract": clean_text(r["abstract"]),
        "year": int(r["date"][:4]) if r.get("date") else None, "date": r.get("date"), "type": "review" if "review" in (r.get("pub_type") or "").lower() else "article",
        "venue": r.get("journal") or "Europe PMC", "cites": r.get("cited_by"), "cites_provider": "Europe PMC" if r.get("cited_by") is not None else None,
        "authors": [{"name": a, "id": None, "insts": []} for a in pick_authors(r.get("authors") or [])], "author_count": len(r.get("authors") or []),
        "disc": r["discipline"], "topic": None, "topic_id": None, "topics": [r["query"]], "keywords": [], "concepts": [],
        "refs": None, "nref": None, "oa": True, "license": r.get("license"), "url": link, "ids": ids, "retracted": False, "language": "en", "stratum": "supplement",
    }


def validate(rec: dict, retrieved: str, issues: Counter) -> dict | None:
    """Returns the cleaned record or None; every rejection reason is counted for the validation report."""
    if rec.get("retracted"): issues["rejected: retracted"] += 1; return None
    if not rec["title"] or len(rec["title"]) < 8: issues["rejected: missing or too short title"] += 1; return None
    if rec["disc"] is None: issues["rejected: no discipline mapping"] += 1; return None
    y = rec["year"]
    if not isinstance(y, int) or y < 1900 or y > int(retrieved[:4]): issues["rejected: invalid publication year"] += 1; return None
    if rec.get("date") and rec["date"] > retrieved: issues["rejected: publication date after retrieval date"] += 1; return None
    if rec.get("language") not in (None, "en"): issues["rejected: not English"] += 1; return None
    ab = rec["abstract"]
    if len(ab) < MIN_ABSTRACT: issues["rejected: abstract missing or shorter than 80 characters"] += 1; return None
    if len(ab) > MAX_ABSTRACT:
        cut = ab[:MAX_ABSTRACT]; cut = cut[:cut.rfind(". ") + 1] if ". " in cut else cut
        rec["abstract"] = cut; rec["abstract_truncated"] = True; issues["note: abstract truncated to 3,500 characters"] += 1
    if rec.get("doi") is None and rec["src"] != "arxiv": issues["note: no valid DOI"] += 1
    if rec["cites"] is not None and rec["cites"] < 0: rec["cites"] = None
    return rec


def dedupe(records: list[dict], issues: Counter) -> list[dict]:
    """Keep one record per work. Matching keys, in order: DOI, OpenAlex id, PMID, arXiv id, normalised title + year (±1 year, title of 25+ characters)."""
    records = sorted(records, key=lambda r: (SRC_PRIORITY[r["src"]], -(r["cites"] or 0)))
    by_key: dict[str, dict] = {}
    kept: list[dict] = []
    for r in records:
        keys = []
        if r["doi"]: keys.append("doi:" + r["doi"])
        if r["oaid"]: keys.append("oa:" + r["oaid"])
        if r["ids"].get("pmid"): keys.append("pmid:" + r["ids"]["pmid"])
        if r["ids"].get("arxiv"): keys.append("arxiv:" + r["ids"]["arxiv"].lower())
        tk = title_key(r["title"], None)
        tkeys = [f"t:{tk}|{r['year'] + d}" for d in (-1, 0, 1)] if len(tk) >= 25 else []
        hit = next((by_key[k] for k in keys + tkeys if k in by_key), None)
        if hit is not None:
            how = "DOI" if any(k.startswith("doi:") and k in by_key for k in keys) else ("title and year" if any(k in by_key for k in tkeys) else "identifier")
            issues[f"duplicate removed ({how}): {r['src']} record matched an existing {hit['src']} record"] += 1
            continue
        kept.append(r)
        for k in keys: by_key[k] = r
        if len(tk) >= 25: by_key[f"t:{tk}|{r['year']}"] = r
    return kept
