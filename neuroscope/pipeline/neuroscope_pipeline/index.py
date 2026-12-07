"""Stage 4: tokenise, build LSA vectors, clusters, 2-D map, citation graph, search shards."""
from __future__ import annotations
import json, math, re
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from .config import DISCIPLINES, SLUGS
from .text import STOPWORDS, fnv1a, name_tokens, stem, strip_accents, tokenize

SHARDS = dict(card=500, detail=250, graph=500, term=64, author=32, inst=16, doi=32)
LSA_K = 96
CLUSTERS_PER_DISCIPLINE = 8
TYPES = ["article", "preprint", "review"]
SOURCES = ["openalex", "arxiv", "europepmc"]
_RAW = re.compile(r"[^a-z0-9]+")


def weighted_tokens(d: dict) -> tuple[list[str], list[str]]:
    return tokenize(d["title"]), tokenize(d["abstract"])


def build_lsa(docs: list[dict], ttoks: list[list[str]], atoks: list[list[str]]):
    inp = [t * 2 + a for t, a in zip(ttoks, atoks)]
    vec = TfidfVectorizer(analyzer=lambda x: x, min_df=3, max_df=0.35, max_features=24000, sublinear_tf=True, norm="l2", dtype=np.float32)
    X = vec.fit_transform(inp)
    svd = TruncatedSVD(n_components=LSA_K, n_iter=7, random_state=0)
    D = svd.fit_transform(X).astype(np.float32)
    D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9)
    return vec, X, svd, D


def surface_forms(docs: list[dict], vocab: dict[str, int]) -> dict[str, str]:
    c: dict[str, Counter] = defaultdict(Counter)
    for d in docs:
        for w in _RAW.split(strip_accents((d["title"] + " " + d["abstract"]).lower())):
            if len(w) < 3 or w in STOPWORDS: continue
            s = stem(w)
            if s in vocab: c[s][w] += 1
    return {s: max(f, key=lambda w: (f[w], -len(w))) for s, f in c.items()}


def cluster(docs, D, X, vec, surface):
    """KMeans per discipline on LSA vectors; labels are the terms most over-represented in the cluster."""
    n = len(docs); labels = np.zeros(n, dtype=np.int32); info = []; gid = 0
    terms = np.array(vec.get_feature_names_out()); global_mean = np.asarray(X.mean(axis=0)).ravel()
    for di, d in enumerate(DISCIPLINES):
        idx = np.array([i for i, x in enumerate(docs) if x["disc"] == d["slug"]])
        if not len(idx): continue
        k = min(CLUSTERS_PER_DISCIPLINE, max(2, len(idx) // 120))
        km = KMeans(n_clusters=k, n_init=5, random_state=0).fit(D[idx])
        for c in range(k):
            members = idx[km.labels_ == c]
            if not len(members): continue
            lift = np.asarray(X[members].mean(axis=0)).ravel() - global_mean
            top = [surface.get(terms[j], terms[j]) for j in np.argsort(-lift)[:7]]
            years = sorted(docs[i]["year"] for i in members)
            labels[members] = gid
            info.append({"id": gid, "discipline": di, "size": int(len(members)), "terms": top, "medianYear": int(years[len(years) // 2]),
                         "recentShare": round(sum(1 for y in years if y >= 2023) / len(years), 3)})
            gid += 1
    return labels, info


def umap_2d(D: np.ndarray) -> np.ndarray:
    import umap
    emb = umap.UMAP(n_neighbors=18, min_dist=0.1, metric="cosine", random_state=0, n_jobs=1).fit_transform(D)
    emb -= emb.mean(axis=0); emb /= np.abs(emb).max()
    return np.round(emb * 30000).astype(np.int16)


def neighbours(D: np.ndarray, k: int = 12) -> np.ndarray:
    n = len(D); out = np.zeros((n, k), dtype=np.int32); sc = np.zeros((n, k), dtype=np.int16)
    for s in range(0, n, 2000):
        S = D[s:s + 2000] @ D.T
        for r in range(S.shape[0]): S[r, s + r] = -1
        part = np.argpartition(-S, k, axis=1)[:, :k]
        for r in range(S.shape[0]):
            p = part[r][np.argsort(-S[r, part[r]])]
            out[s + r] = p; sc[s + r] = np.round(S[r, p] * 1000)
    return out, sc


def pagerank(n: int, edges: list[tuple[int, int]], damping=0.85, iters=60) -> np.ndarray:
    """edges are (citing, cited). Rank flows from citing to cited papers."""
    out_deg = np.zeros(n); src = np.array([e[0] for e in edges], dtype=np.int64); dst = np.array([e[1] for e in edges], dtype=np.int64)
    np.add.at(out_deg, src, 1)
    pr = np.full(n, 1 / n)
    for _ in range(iters):
        contrib = np.zeros(n); w = pr[src] / out_deg[src]
        np.add.at(contrib, dst, w)
        dangling = pr[out_deg == 0].sum()
        pr = (1 - damping) / n + damping * (contrib + dangling / n)
    return pr


def posting(ids_tf: list[tuple[int, int]]) -> list[int]:
    ids_tf.sort()
    out = [len(ids_tf)]; prev = 0
    for i, _ in ids_tf: out.append(i - prev); prev = i
    out += [min(255, tf) for _, tf in ids_tf]
    return out


def name_posting(ids: list[int]) -> list[int]:
    ids = sorted(set(ids)); out = [len(ids)]; prev = 0
    for i in ids: out.append(i - prev); prev = i
    return out


def write_json(path: Path, obj) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    path.write_text(s, encoding="utf-8")
    return len(s.encode("utf-8"))
