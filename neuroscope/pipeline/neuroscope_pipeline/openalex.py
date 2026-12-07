"""OpenAlex ingestion (https://api.openalex.org). Data is CC0. Only documented parameters are used:
filter, group_by, sort, sample, seed, select, per-page, page. No key is required for this volume."""
from __future__ import annotations
import re
from . import http
from .config import DISCIPLINES, SEED_TOPIC_QUERIES, TREND_YEARS, TOPICS_PER_DISCIPLINE, STRATA, SLUGS, discipline_of

API = "https://api.openalex.org"
WORK_TYPES = "article|preprint|review"
WORK_SELECT = ("id,doi,title,publication_year,publication_date,type,cited_by_count,abstract_inverted_index,authorships,"
               "primary_location,open_access,primary_topic,topics,keywords,concepts,referenced_works,referenced_works_count,"
               "language,is_retracted,ids")


def short(i: str | None) -> str | None:
    return i.rsplit("/", 1)[-1] if i else None


def group_by(filter_: str, key: str, per_page: int = 200) -> list[dict]:
    d = http.get(f"{API}/works", {"filter": filter_, "group_by": key, "per-page": per_page})
    return d["group_by"] if d else []


ANY_TOPIC = {
    "physics": "topics.field.id:31", "astronomy": "topics.subfield.id:3103", "mathematics": "topics.field.id:26",
    "chemistry": "topics.field.id:16", "biology": "topics.field.id:13|11|24", "computer-science": "topics.field.id:17",
    "ai": "topics.subfield.id:1702|1707", "earth-sciences": "topics.field.id:19", "materials": "topics.field.id:25",
    "engineering": "topics.field.id:22|15", "medicine": "topics.field.id:27|28|30", "environment": "topics.field.id:23",
    "economics": "topics.field.id:20"}


def fetch_global() -> dict:
    """Real OpenAlex aggregates (all works of the selected types, not only the indexed subset)."""
    out = {"retrieved": http.today(), "years": TREND_YEARS, "work_types": WORK_TYPES, "disciplines": {}, "pairs": {}}
    for d in DISCIPLINES:
        base = f"{d['filter']},type:{WORK_TYPES}"
        yearly = {g["key"]: g["count"] for g in group_by(base, "publication_year") if g["key"].isdigit() and 1990 <= int(g["key"]) <= 2025}
        topics: dict[str, dict] = {}
        for y in TREND_YEARS:
            for g in group_by(f"{base},publication_year:{y}", "primary_topic.id"):
                t = topics.setdefault(short(g["key"]), {"name": g["key_display_name"], "counts": {}})
                t["counts"][str(y)] = g["count"]
        inst = [{"id": short(g["key"]), "name": g["key_display_name"], "works": g["count"]}
                for g in group_by(f"{base},publication_year:2020-2025", "authorships.institutions.id")[:25]]
        kw = {}
        for label, yr in (("early", "2016-2020"), ("late", "2021-2025")):
            for g in group_by(f"{base},publication_year:{yr}", "keywords.id"):
                kw.setdefault(short(g["key"]), {"name": g["key_display_name"]})[label] = g["count"]
        out["disciplines"][d["slug"]] = {"yearly": yearly, "topics": topics, "institutions": inst, "keywords": kw}
        print("global", d["slug"], len(topics), "topics", flush=True)
    skip = {frozenset(("physics", "astronomy")), frozenset(("ai", "computer-science"))}
    for a in DISCIPLINES:
        for b in DISCIPLINES:
            if a["slug"] == b["slug"] or frozenset((a["slug"], b["slug"])) in skip: continue
            gs = group_by(f"{a['filter']},{ANY_TOPIC[b['slug']]},type:{WORK_TYPES},publication_year:2010-2025", "publication_year")
            out["pairs"][f"{a['slug']}>{b['slug']}"] = {g["key"]: g["count"] for g in gs if g["key"].isdigit()}
        print("pairs", a["slug"], flush=True)
    return out


def choose_topics(glob: dict) -> list[dict]:
    """Per discipline: the largest topics by recent volume + the fastest-growing sizeable topics, plus the brief's named topics."""
    chosen: dict[str, dict] = {}
    for d in DISCIPLINES:
        topics = glob["disciplines"][d["slug"]]["topics"]
        def avg(t, ys): return sum(t["counts"].get(str(y), 0) for y in ys) / len(ys)
        scored = [(tid, t["name"], avg(t, range(2022, 2026)), avg(t, range(2015, 2019))) for tid, t in topics.items()]
        vol = sorted(scored, key=lambda x: -x[2])[:TOPICS_PER_DISCIPLINE["volume"]]
        vol_ids = {v[0] for v in vol}
        picked = list(vol)
        grow = sorted([s for s in scored if s[2] >= 800 and s[3] >= 150 and s[0] not in vol_ids], key=lambda x: -(x[2] / x[3]))
        picked += grow[:TOPICS_PER_DISCIPLINE["growth"]]
        for tid, name, late, early in picked:
            chosen[tid] = {"id": tid, "name": name, "discipline": d["slug"], "why": "volume" if tid in vol_ids else "growth",
                           "recent_avg": round(late), "early_avg": round(early)}
    for q in SEED_TOPIC_QUERIES:
        d = http.get(f"{API}/topics", {"search": q, "per-page": 3, "select": "id,display_name,works_count,field,subfield"})
        for r in (d or {}).get("results", [])[:1]:
            tid = short(r["id"])
            if tid not in chosen:
                disc = discipline_of(short(r["field"]["id"]), short(r["subfield"]["id"]))
                if disc: chosen[tid] = {"id": tid, "name": r["display_name"], "discipline": disc, "why": f"named in brief: {q}", "recent_avg": None, "early_avg": None}
    return list(chosen.values())


def invert(idx: dict | None) -> str:
    if not idx: return ""
    pos = {}
    for w, ps in idx.items():
        for p in ps: pos[p] = w
    return " ".join(pos[i] for i in sorted(pos))


def fetch_topic_works(topic: dict) -> list[dict]:
    base = f"primary_topic.id:{topic['id']},is_oa:true,has_abstract:true,language:en,is_retracted:false,type:{WORK_TYPES}"
    out: list[dict] = []
    for stratum, extra, params in (
        ("top_cited", "", {"sort": "cited_by_count:desc", "per-page": STRATA["top_cited"]}),
        ("recent", ",publication_year:2023-2025", {"sample": STRATA["recent"], "seed": 7, "per-page": 100}),
        ("other", ",publication_year:2000-2022", {"sample": STRATA["other"], "seed": 7, "per-page": 100}),
    ):
        d = http.get(f"{API}/works", {"filter": base + extra, "select": WORK_SELECT, **params})
        for w in (d or {}).get("results", []):
            w["_stratum"] = stratum; w["_topic_seed"] = topic["id"]; w["_discipline_seed"] = topic["discipline"]
            out.append(w)
    return out


def fetch_works_by_ids(ids: list[str]) -> list[dict]:
    out = []
    for i in range(0, len(ids), 100):
        chunk = ids[i:i + 100]
        d = http.get(f"{API}/works", {"filter": "openalex:" + "|".join(chunk), "per-page": 100,
                                       "select": "id,doi,title,publication_year,cited_by_count,primary_topic,type"})
        out += (d or {}).get("results", [])
    return out
