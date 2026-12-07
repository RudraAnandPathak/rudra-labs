"""Stage 2: assemble the corpus (normalise, validate, de-duplicate) from the raw provider files."""
from __future__ import annotations
import json
from collections import Counter
from pathlib import Path
from . import normalize as N

RAW = Path(__file__).resolve().parents[1] / "raw"


def load_corpus() -> tuple[list[dict], Counter, dict]:
    issues: Counter = Counter()
    oa = json.loads((RAW / "works_openalex.json").read_text())
    ax = json.loads((RAW / "arxiv.json").read_text())
    ep = json.loads((RAW / "europepmc.json").read_text())
    retrieved = oa["retrieved"]
    raw_counts = {"openalex": len(oa["works"]), "arxiv": len(ax["records"]), "europepmc": len(ep["records"])}
    recs = [N.from_openalex(w) for w in oa["works"]] + [N.from_arxiv(r) for r in ax["records"]] + [N.from_epmc(r) for r in ep["records"]]
    valid = [r for r in (N.validate(r, retrieved, issues) for r in recs) if r]
    kept = N.dedupe(valid, issues)
    kept.sort(key=lambda r: (r["disc"], r["src"], r["year"], r["title"]))   # stable order before clustering
    meta = {"retrieved": retrieved, "raw": raw_counts, "validated": len(valid), "kept": len(kept),
            "retrieved_by_source": {"openalex": oa["retrieved"], "arxiv": ax["retrieved"], "europepmc": ep["retrieved"]}}
    return kept, issues, meta
