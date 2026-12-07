"""Stage 4 driver: builds every file under public/data from the raw provider files. Deterministic given the cache."""
import datetime as dt, json, math, shutil, sys, time
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
from neuroscope_pipeline import corpus, http, index as I, openalex
from neuroscope_pipeline.config import DISCIPLINES, SLUGS, TREND_YEARS
from neuroscope_pipeline.text import fnv1a, name_tokens, norm_name

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "data"
RAW = ROOT / "pipeline" / "raw"
t0 = time.time()
def log(*a): print(f"[{time.time() - t0:6.0f}s]", *a, flush=True)

if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir(parents=True)
docs, issues, cmeta = corpus.load_corpus()
retrieved = cmeta["retrieved"]
log("corpus", len(docs), dict(Counter(d["src"] for d in docs)))

# ---- tokens, LSA, clusters, map ---------------------------------------------------------------------------------------
ttoks, atoks = zip(*[I.weighted_tokens(d) for d in docs]); ttoks, atoks = list(ttoks), list(atoks)
vec, X, svd, D = I.build_lsa(docs, ttoks, atoks)
vocab = {t: i for i, t in enumerate(vec.get_feature_names_out())}
surface = I.surface_forms(docs, vocab)
log("lsa", D.shape, "explained", round(float(svd.explained_variance_ratio_.sum()), 3))
labels, cinfo = I.cluster(docs, D, X, vec, surface)
log("clusters", len(cinfo))
xy = I.umap_2d(D)
log("umap")

# ---- final order: discipline, cluster, citations -----------------------------------------------------------------------
order = sorted(range(len(docs)), key=lambda i: (SLUGS.index(docs[i]["disc"]), int(labels[i]), -(docs[i]["cites"] or 0), docs[i]["title"]))
docs = [docs[i] for i in order]; ttoks = [ttoks[i] for i in order]; atoks = [atoks[i] for i in order]
D = D[order]; X = X[order]; xy = xy[order]; labels = labels[order]
N = len(docs)
for i, d in enumerate(docs): d["i"] = i

# ---- graph -----------------------------------------------------------------------------------------------------------
oa2id = {d["oaid"]: d["i"] for d in docs if d["oaid"]}
refs_in: list[list[int]] = [[] for _ in range(N)]; ext_count = [0] * N; ext_ids: list[list[str]] = [[] for _ in range(N)]
ext_freq: Counter = Counter()
for d in docs:
    if d["refs"] is None: continue
    for r in set(d["refs"]):
        j = oa2id.get(r)
        if j is not None and j != d["i"]: refs_in[d["i"]].append(j)
        elif j is None: ext_freq[r] += 1
edges = [(i, j) for i in range(N) for j in refs_in[i]]
cites_in: list[list[int]] = [[] for _ in range(N)]
for i, j in edges: cites_in[j].append(i)
frontier = [r for r, c in ext_freq.most_common(9000) if c >= 2]
log("edges", len(edges), "external refs", len(ext_freq), "frontier", len(frontier))
fr_meta = {}
for w in openalex.fetch_works_by_ids(frontier):
    t = (w.get("title") or "").strip()
    if t: fr_meta[openalex.short(w["id"])] = [t[:200], w.get("publication_year"), (w.get("doi") or "").replace("https://doi.org/", "") or None, w.get("cited_by_count")]
frontier_set = set(fr_meta)
for d in docs:
    if d["refs"] is None: continue
    ext_count[d["i"]] = len(set(d["refs"])) - len(refs_in[d["i"]])
    ext_ids[d["i"]] = [r for r in dict.fromkeys(d["refs"]) if r in frontier_set][:80]
pr = I.pagerank(N, edges)
year_viol = sum(1 for i, j in edges if docs[i]["year"] < docs[j]["year"] - 1)
log("graph done; edges violating time order by >1 year:", year_viol)

# ---- text index (BM25 postings) --------------------------------------------------------------------------------------------
post: dict[str, list[tuple[int, int]]] = defaultdict(list); dl = [0] * N
for i in range(N):
    c = Counter()
    for t in ttoks[i]: c[t] += 3
    for t in atoks[i]: c[t] += 1
    dl[i] = sum(c.values())
    for t, f in c.items(): post[t].append((i, f))
term_shards: list[dict] = [dict() for _ in range(I.SHARDS["term"])]
for t, lst in post.items(): term_shards[fnv1a(t) % I.SHARDS["term"]][t] = I.posting(lst)
for s, tab in enumerate(term_shards): I.write_json(OUT / "index" / f"p-{s}.json", tab)
I.write_json(OUT / "index" / "dl.json", {"dl": dl, "avgdl": round(sum(dl) / N, 3)})
log("postings", len(post), "terms")

# ---- author / institution / DOI / identity indexes -------------------------------------------------------------------------
def card_authors(d):
    a = [x["name"] for x in d["authors"]]
    return a[:11] + [a[-1]] if len(a) > 12 else a
au_post: dict[str, list[int]] = defaultdict(list); in_post: dict[str, list[int]] = defaultdict(list)
inst_names: dict[str, tuple] = {}; inst_docs: dict[str, list[int]] = defaultdict(list); au_docs: dict[str, dict] = {}
for d in docs:
    cards_a = set(card_authors(d))
    for a in d["authors"]:
        if a["name"] in cards_a:
            for t in set(name_tokens(a["name"])): au_post[t].append(d["i"])
        if a["id"]:
            e = au_docs.setdefault(a["id"], {"n": a["name"], "d": []}); e["d"].append(d["i"])
        for ins in a["insts"]:
            for t in set(name_tokens(ins["name"] or "")): in_post[t].append(d["i"])
            inst_names[ins["id"]] = (ins["name"], ins["cc"]); inst_docs[ins["id"]].append(d["i"])
for prefix, tab, n in (("au", au_post, I.SHARDS["author"]), ("in", in_post, I.SHARDS["inst"])):
    shards = [dict() for _ in range(n)]
    for t, ids in tab.items(): shards[fnv1a(t) % n][t] = I.name_posting(ids)
    for s, tb in enumerate(shards): I.write_json(OUT / "index" / f"{prefix}-{s}.json", tb)
doi_shards = [dict() for _ in range(I.SHARDS["doi"])]
for d in docs:
    if d["doi"]: doi_shards[fnv1a(d["doi"]) % I.SHARDS["doi"]][d["doi"]] = d["i"]
for s, tb in enumerate(doi_shards): I.write_json(OUT / "index" / f"doi-{s}.json", tb)
I.write_json(OUT / "index" / "attrs.json", {
    "year": [d["year"] for d in docs], "disc": [SLUGS.index(d["disc"]) for d in docs], "cites": [(-1 if d["cites"] is None else d["cites"]) for d in docs],
    "source": [I.SOURCES.index(d["src"]) for d in docs], "oa": [1 if d["oa"] else 0 for d in docs], "type": [I.TYPES.index(d["type"]) if d["type"] in I.TYPES else 0 for d in docs]})

# ---- cards and details -----------------------------------------------------------------------------------------------
def snip(a): 
    s = a[:190]; return (s[:s.rfind(" ")] + " …") if len(a) > 190 and " " in s else s
cards = []
for d in docs:
    cards.append({"i": d["i"], "t": d["title"], "a": card_authors(d), "n": d["author_count"], "y": d["year"], "d": d["date"] or str(d["year"]), "v": d["venue"] or "",
                  "doi": d["doi"], "c": d["cites"], "k": SLUGS.index(d["disc"]), "s": I.SOURCES.index(d["src"]), "ty": I.TYPES.index(d["type"]) if d["type"] in I.TYPES else 0,
                  "oa": 1 if d["oa"] else 0, "sn": snip(d["abstract"]), "cl": int(labels[d["i"]])})
for s in range(0, N, I.SHARDS["card"]): I.write_json(OUT / "works" / f"c-{s // I.SHARDS['card']}.json", cards[s:s + I.SHARDS["card"]])
inst_index = {k: i for i, k in enumerate(sorted(inst_names))}
details = []
for d in docs:
    ids = {k: v for k, v in dict(d["ids"]).items() if k not in ("doi", "openalex")}
    details.append({"i": d["i"], "ab": d["abstract"], "au": [[a["name"], a["id"], [inst_index[x["id"]] for x in a["insts"]]] for a in d["authors"]],
                    "kw": d["keywords"], "tp": d["topics"], "cc": d["concepts"], "lic": d["license"], "url": d["url"], "oaid": d["oaid"], "ids": ids or 0, "nref": d["nref"], "vn": d["venue"] or ""})
for s in range(0, N, I.SHARDS["detail"]): I.write_json(OUT / "works" / f"d-{s // I.SHARDS['detail']}.json", details[s:s + I.SHARDS["detail"]])
I.write_json(OUT / "meta-institutions.json", [[k, inst_names[k][0], inst_names[k][1]] for k in sorted(inst_names)])
log("cards/details written")

# ---- graph shards -----------------------------------------------------------------------------------------------------
for s in range(0, N, I.SHARDS["graph"]):
    I.write_json(OUT / "graph" / f"refs-{s // I.SHARDS['graph']}.json", {str(i): {"r": refs_in[i], "x": ext_count[i], "e": ext_ids[i]} for i in range(s, min(N, s + I.SHARDS["graph"]))})
    I.write_json(OUT / "graph" / f"cites-{s // I.SHARDS['graph']}.json", {str(i): cites_in[i] for i in range(s, min(N, s + I.SHARDS["graph"])) if cites_in[i]})
I.write_json(OUT / "graph" / "external.json", fr_meta)
I.write_json(OUT / "graph" / "influence.json", {"pr": [round(float(x) * N, 4) for x in pr], "in": [len(c) for c in cites_in], "out": [len(r) for r in refs_in]})
nb, nbs = I.neighbours(D)
for s in range(0, N, I.SHARDS["graph"]):
    I.write_json(OUT / "graph" / f"sim-{s // I.SHARDS['graph']}.json", {str(i): [[int(nb[i, j]), int(nbs[i, j])] for j in range(nb.shape[1])] for i in range(s, min(N, s + I.SHARDS["graph"]))})
G = 32
for prefix, table in (("author", {k: v for k, v in au_docs.items()}), ("inst", {k: {"n": inst_names[k][0], "cc": inst_names[k][1], "d": v} for k, v in inst_docs.items()})):
    shards = [dict() for _ in range(G)]
    for k, v in table.items(): shards[fnv1a(k) % G][k] = v
    for s, tb in enumerate(shards): I.write_json(OUT / "graph" / f"{prefix}-{s}.json", tb)
topic_docs: dict[str, list[int]] = defaultdict(list); kw_docs: dict[str, list[int]] = defaultdict(list)
for d in docs:
    for t in set(d["topics"]): topic_docs[t].append(d["i"])
    for t in set(d["keywords"]): kw_docs[t].append(d["i"])
for prefix, table in (("topic", topic_docs), ("keyword", kw_docs)):
    shards = [dict() for _ in range(G)]
    for k, v in table.items(): shards[fnv1a(k) % G][k] = v
    for s, tb in enumerate(shards): I.write_json(OUT / "graph" / f"{prefix}-{s}.json", tb)
log("graph shards")

# ---- vectors & map -----------------------------------------------------------------------------------------------------
C = svd.components_.T.astype(np.float32)
scale_t = float(127 / np.abs(C).max())
(OUT / "vectors").mkdir()
(OUT / "vectors" / "terms.bin").write_bytes(np.round(C * scale_t).astype(np.int8).tobytes())
(OUT / "vectors" / "docs.bin").write_bytes(np.round(D * 127).astype(np.int8).tobytes())
I.write_json(OUT / "vectors" / "meta.json", {"vocab": list(vec.get_feature_names_out()), "idf": [round(float(x), 4) for x in vec.idf_], "k": I.LSA_K, "scaleTerm": round(scale_t, 4)})
(OUT / "map").mkdir()
(OUT / "map" / "points.bin").write_bytes(np.concatenate([xy.astype("<i2"), np.array([[SLUGS.index(d["disc"])] for d in docs], dtype="<i2")], axis=1).astype("<i2").tobytes())
I.write_json(OUT / "map" / "clusters.json", cinfo)
I.write_json(OUT / "map" / "surface.json", {s: surface[s] for s in vocab if s in surface and surface[s] != s})
log("vectors/map")

# ---- statistics derived ONLY from the indexed records -----------------------------------------------------------------
def share(f): return round(sum(1 for d in docs if f(d)) / N, 4)
disc_count = Counter(d["disc"] for d in docs)
by_year: dict[str, dict] = {s: Counter() for s in SLUGS}
for d in docs: by_year[d["disc"]][d["year"]] += 1
inst_count = sorted(((len(set(v)), k) for k, v in inst_docs.items()), reverse=True)
cross = [[0] * len(SLUGS) for _ in SLUGS]
for i, j in edges: cross[SLUGS.index(docs[i]["disc"])][SLUGS.index(docs[j]["disc"])] += 1
top_cited = sorted([d for d in docs if d["cites"] is not None], key=lambda d: -d["cites"])[:40]
stats = {
    "works": N, "byDiscipline": {s: disc_count[s] for s in SLUGS}, "bySource": dict(Counter(d["src"] for d in docs)), "byType": dict(Counter(d["type"] for d in docs)),
    "byYear": {s: {str(y): c for y, c in sorted(by_year[s].items())} for s in SLUGS},
    "topCited": [d["i"] for d in top_cited], "topInstitutions": [{"id": k, "name": inst_names[k][0], "cc": inst_names[k][1], "works": n} for n, k in inst_count[:40]],
    "crossCitations": cross,
    "completeness": {"doi": share(lambda d: d["doi"] and not d["doi"].startswith("10.48550/arxiv.")), "abstract": share(lambda d: bool(d["abstract"])), "authors": share(lambda d: bool(d["authors"])),
                     "institutions": share(lambda d: any(a["insts"] for a in d["authors"])), "venue": share(lambda d: bool(d["venue"])), "keywords": share(lambda d: bool(d["keywords"])),
                     "topics": share(lambda d: bool(d["topics"])), "licence": share(lambda d: bool(d["license"])), "openAccess": share(lambda d: d["oa"])},
    "citationCoverage": {"citedByCount": share(lambda d: d["cites"] is not None), "referenceList": share(lambda d: d["refs"] is not None and len(d["refs"]) > 0),
                          "linkedReferences": share(lambda d: len(refs_in[d["i"]]) > 0)},
    "graph": {"internalEdges": len(edges), "withInternalRefs": sum(1 for r in refs_in if r), "withInternalCitations": sum(1 for c in cites_in if c), "timeOrderViolations": year_viol},
    "strata": dict(Counter(d["stratum"] for d in docs)),
}
I.write_json(OUT / "stats.json", stats)

# ---- OpenAlex global aggregates (not limited to the index) ---------------------------------------------------------------
g = json.loads((RAW / "global.json").read_text())
gdir = OUT / "global"
summary = {"retrieved": g["retrieved"], "years": g["years"], "workTypes": g["work_types"], "yearly": {s: g["disciplines"][s]["yearly"] for s in SLUGS}, "pairs": g["pairs"]}
I.write_json(gdir / "summary.json", summary)
for s in SLUGS:
    dd = g["disciplines"][s]
    I.write_json(gdir / f"{s}.json", {
        "topics": [{"id": k, "name": v["name"], "counts": [v["counts"].get(str(y), 0) for y in g["years"]]} for k, v in dd["topics"].items()],
        "institutions": dd["institutions"], "keywords": [{"id": k, "name": v["name"], "early": v.get("early", 0), "late": v.get("late", 0)} for k, v in dd["keywords"].items()]})
log("global written")

# ---- issues and manifest -----------------------------------------------------------------------------------------------
manifest = {
    "version": "1.0.0", "built": dt.date.today().isoformat(), "retrieved": retrieved,
    "counts": {"works": N, "bySource": stats["bySource"], "withRefs": stats["citationCoverage"]["referenceList"], "internalEdges": len(edges), "externalFrontier": len(fr_meta),
               "authors": len(au_docs), "institutions": len(inst_names), "vocabulary": len(post)},
    "shards": I.SHARDS, "disciplines": [{"slug": d["slug"], "label": d["label"], "rule": d["rule"]} for d in DISCIPLINES],
    "sources": I.SOURCES, "types": I.TYPES, "years": [min(d["year"] for d in docs), max(d["year"] for d in docs)],
    "lsa": {"k": I.LSA_K, "vocab": len(vocab), "scaleTerm": round(scale_t, 4), "method": "TF-IDF + truncated SVD (latent semantic analysis)"}, "clusters": len(cinfo),
}
manifest["counts"]["withRefs"] = sum(1 for d in docs if d["refs"] is not None and len(d["refs"]) > 0)
I.write_json(OUT / "manifest.json", manifest)
I.write_json(RAW / "build_issues.json", {"issues": dict(issues), "corpus": cmeta, "variance": round(float(svd.explained_variance_ratio_.sum()), 4)})
size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
log("done", N, "works;", round(size / 1e6, 1), "MB in", sum(1 for f in OUT.rglob('*') if f.is_file()), "files")
