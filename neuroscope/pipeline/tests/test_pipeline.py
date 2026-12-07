"""Unit tests for the data pipeline (no network)."""
from collections import Counter
import numpy as np
from neuroscope_pipeline import normalize as N
from neuroscope_pipeline.index import pagerank
from neuroscope_pipeline.text import fnv1a, tokenize


def rec(**kw):
    base = dict(title="A sufficiently long title", disc=1, year=2020, date="2020-01-01", language="en", abstract="x" * 120, cites=5, doi=None, src="openalex",
                oaid=None, ids={}, retracted=False)
    base.update(kw); return base


def test_norm_doi():
    assert N.norm_doi("https://doi.org/10.1038/NATURE14539") == "10.1038/nature14539"
    assert N.norm_doi("doi: 10.1000/abc") == "10.1000/abc"
    assert N.norm_doi("not a doi") is None and N.norm_doi(None) is None


def test_clean_text_strips_markup_and_label():
    assert N.clean_text("<p>Abstract: Hello&nbsp;<b>world</b></p>") == "Hello world"


def test_validate_rejections_are_counted():
    issues = Counter()
    assert N.validate(rec(retracted=True), "2026-11-27", issues) is None
    assert N.validate(rec(title="short"), "2026-11-27", issues) is None
    assert N.validate(rec(year=2099), "2026-11-27", issues) is None
    assert N.validate(rec(language="de"), "2026-11-27", issues) is None
    assert N.validate(rec(abstract="too short"), "2026-11-27", issues) is None
    assert N.validate(rec(date="2027-01-01"), "2026-11-27", issues) is None
    assert N.validate(rec(disc=None), "2026-11-27", issues) is None
    assert sum(v for k, v in issues.items() if k.startswith("rejected")) == 7
    assert N.validate(rec(), "2026-11-27", Counter()) is not None


def test_validate_truncates_long_abstract_at_sentence_boundary():
    r = N.validate(rec(abstract=("Sentence number one is here. " * 300)), "2026-11-27", Counter())
    assert r["abstract_truncated"] and len(r["abstract"]) <= N.MAX_ABSTRACT and r["abstract"].endswith(".")


def test_dedupe_prefers_openalex_and_merges_on_doi_and_title():
    a = rec(src="arxiv", doi="10.1/x", title="Quantum error correction in noisy devices today", year=2021)
    b = rec(src="openalex", doi="10.1/x", title="Quantum error correction in noisy devices today", year=2021, cites=9)
    c = rec(src="europepmc", doi=None, title="Quantum error correction in noisy devices today", year=2022)
    d = rec(src="openalex", doi="10.2/y", title="A completely different paper about something else")
    kept = N.dedupe([a, b, c, d], Counter())
    assert len(kept) == 2 and {k["src"] for k in kept} == {"openalex"}


def test_dedupe_keeps_short_title_lookalikes_apart():
    kept = N.dedupe([rec(title="Introduction to Algebra"), rec(title="Introduction to Algebra", src="arxiv")], Counter())
    assert len(kept) == 2  # short titles are not matched on title alone


def test_pagerank_sums_to_one_and_ranks_the_cited_paper_highest():
    pr = pagerank(4, [(0, 3), (1, 3), (2, 3), (3, 0)])
    assert abs(pr.sum() - 1) < 1e-9 and int(np.argmax(pr)) == 3


def test_text_basics():
    assert tokenize("The running studies") == ["run", "studi"] or len(tokenize("The running studies")) == 2
    assert fnv1a("") == 0x811C9DC5
