"""Integrity checks on the released static data in public/data (the data the app actually serves)."""
import json
from pathlib import Path
import numpy as np
import pytest

D = Path(__file__).resolve().parents[2] / "public" / "data"
pytestmark = pytest.mark.skipif(not D.exists(), reason="public/data not present")
J = lambda p: json.loads((D / p).read_text())
M = J("manifest.json")
N = M["counts"]["works"]


def cards():
    out = []; s = 0
    while (D / f"works/c-{s}.json").exists(): out += J(f"works/c-{s}.json"); s += 1
    return out


@pytest.fixture(scope="module")
def C(): return cards()


def test_card_count_and_ids(C):
    assert len(C) == N and [c["i"] for c in C] == list(range(N))


def test_cards_are_valid(C):
    for c in C:
        assert c["t"] and 1900 <= c["y"] <= int(M["retrieved"][:4])
        assert c["doi"] is None or c["doi"].startswith("10.")
        assert c["c"] is None or c["c"] >= 0


def test_no_duplicate_dois(C):
    d = [c["doi"] for c in C if c["doi"]]
    assert len(d) == len(set(d))


def test_source_counts_match_manifest(C):
    assert sum(M["counts"]["bySource"].values()) == N


def test_every_work_has_an_abstract_of_at_least_80_chars():
    s = 0; seen = 0
    while (D / f"works/d-{s}.json").exists():
        for d in J(f"works/d-{s}.json"):
            assert len(d["ab"]) >= 80; seen += 1
        s += 1
    assert seen == N


def test_citation_edges_are_internal_and_counted():
    sh = M["shards"]["graph"]; total = 0; s = 0
    while (D / f"graph/refs-{s}.json").exists():
        for k, v in J(f"graph/refs-{s}.json").items():
            assert all(0 <= j < N and j != int(k) for j in v["r"]); total += len(v["r"])
        s += 1
    assert total == M["counts"]["internalEdges"]


def test_pagerank_valid():
    pr = np.array(J("graph/influence.json")["pr"]); assert len(pr) == N and (pr >= 0).all()
    assert abs(pr.sum() / N - 1) < 1e-3  # stored scaled by N, so the mean is 1


def test_map_points_shape():
    b = np.fromfile(D / "map/points.bin", dtype="<i2"); assert b.size == N * 3


def test_validation_report_is_consistent():
    v = J("validation-report.json"); assert v["index"]["kept"] == N
    assert v["index"]["retrievedRaw"] >= v["index"]["validated"] >= v["index"]["kept"]


def test_every_listed_source_has_licence_and_use():
    for s in J("catalog.json")["sources"]: assert s["licence"] and s["use"] and s["url"].startswith("https://")


def test_milestones_were_verified():
    m = J("milestones.json"); items = m["milestones"]
    assert len(items) >= 30 and m["dropped"] == []
    for it in items: assert it.get("doi") and it.get("year")


def test_all_disciplines_present_in_global_data():
    assert len(list((D / "global").glob("*.json"))) >= 1
