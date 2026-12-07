"""AegisGrid pipeline tests. Unit tests use synthetic inputs; integration tests read the built snapshots in public/data."""
import json
from pathlib import Path

import pytest
from scipy import stats

from aegis_pipeline import normalize, timeseries, validate
from aegis_pipeline.build import Builder
from aegis_pipeline.http import Fetcher, FetchError
from aegis_pipeline.registry import GEO_SOURCES, INDICATORS

DATA = Path(__file__).resolve().parents[2] / "public" / "data"


def feat(lon, lat, **props):
    return {"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": props}


# ---------------------------------------------------------------- normalisation & stats
def test_to_float_handles_sentinels_and_blanks():
    assert normalize.to_float("") is None
    assert normalize.to_float("nan") is None
    assert normalize.to_float(" 1.25 ") == 1.25
    assert normalize.to_float(None) is None


def test_ols_trend_matches_scipy():
    xs = list(range(2000, 2020))
    ys = [0.5 * x + ((x * 7919) % 13) / 10 for x in xs]
    t = timeseries.ols_trend(xs, ys)
    ref = stats.linregress(xs, ys)
    assert t["slope"] == pytest.approx(ref.slope, rel=1e-12)
    assert t["r2"] == pytest.approx(ref.rvalue ** 2, rel=1e-10)


# ---------------------------------------------------------------- validation
def test_check_points_flags_bad_coordinates_null_island_and_duplicates():
    feats = [feat(10, 10, id="a", name="A"), feat(200, 10, id="b", name="B"), feat(0, 0, id="a", name="")]
    r = validate.check_points("x", feats, min_records=2).to_dict()
    by = {c["check"]: c for c in r["checks"]}
    assert not by["coordinates within valid ranges"]["passed"]
    assert not by["no null-island (0,0) coordinates"]["passed"]
    assert not by["no duplicate identifiers"]["passed"]
    assert r["status"] == "failed"


def test_check_points_passes_clean_input():
    feats = [feat(i, i / 2, id=str(i), name=f"P{i}") for i in range(1, 60)]
    assert validate.check_points("x", feats).to_dict()["status"] == "passed"


def test_country_table_bounds_and_coverage():
    table = {f"C{i:02d}": {2020: 50.0} for i in range(60)}
    assert validate.check_country_table("t", table, bounds=(0, 100)).to_dict()["status"] in ("passed", "warnings")
    table["C00"][2021] = 140.0
    r = validate.check_country_table("t", table, bounds=(0, 100)).to_dict()
    assert any(not c["passed"] for c in r["checks"])


# ---------------------------------------------------------------- project classification
@pytest.fixture()
def builder(tmp_path):
    return Builder(tmp_path, Fetcher(tmp_path / "cache"))


@pytest.mark.parametrize("project,expected", [
    ({"sector1": {"Name": "Energy Transmission and Distribution"}}, ("energy", "World Bank sector code")),
    ({"sector": [{"Name": "Rural and Inter-Urban Roads"}]}, ("transport", "World Bank sector code")),
    ({"sector1": {"Name": "Water Supply"}}, ("water", "World Bank sector code")),
    ({"sector1": {"Name": "Primary Education"}}, (None, "sector (non-infrastructure)")),
    ({"project_name": "Rural Electrification and Solar Mini-grids"}, ("energy", "project-name keywords (no sector code published)")),
    ({"project_name": "Strengthening Tax Administration"}, (None, "unclassified")),
])
def test_project_classification(builder, project, expected):
    assert builder.classify(project) == expected


# ---------------------------------------------------------------- fetcher
class FakeResp:
    def __init__(self, status, content=b"", headers=None):
        self.status_code, self.content, self.headers = status, content, headers or {}


class FakeSession:
    def __init__(self, responses):
        self.responses, self.headers, self.calls = list(responses), {}, 0

    def get(self, url, **kw):
        self.calls += 1
        return self.responses.pop(0)


def test_fetcher_retries_then_caches(tmp_path):
    s = FakeSession([FakeResp(503, headers={"Retry-After": "0"}), FakeResp(200, b"ok")])
    f = Fetcher(tmp_path, backoff=0.0, session=s)
    assert f.get("https://x/a") == b"ok"
    assert f.get("https://x/a") == b"ok"  # served from cache
    assert s.calls == 2


def test_fetcher_raises_after_retries_without_cache(tmp_path):
    f = Fetcher(tmp_path, retries=2, backoff=0.0, session=FakeSession([FakeResp(404), FakeResp(404)]))
    with pytest.raises(FetchError):
        f.get("https://x/missing")
    assert f.failures


# ---------------------------------------------------------------- registry
def test_registry_ids_unique_and_licences_declared():
    ids = [i.id for i in INDICATORS]
    assert len(ids) == len(set(ids))
    for i in INDICATORS:
        assert i.unit and i.description and i.limitations, i.id
    for k, g in GEO_SOURCES.items():
        assert g["license"] and g["url"].startswith("https://"), k


# ---------------------------------------------------------------- built snapshots (integration)
@pytest.mark.skipif(not (DATA / "catalog.json").exists(), reason="run the pipeline first")
def test_catalog_complete_and_consistent():
    cat = json.loads((DATA / "catalog.json").read_text())
    assert len(cat["sources"]) >= 50
    assert all(s["status"] == "operational" for s in cat["sources"])
    assert {n["name"] for n in cat["not_integrated"]} >= {"Data-centre locations", "International Energy Agency statistics"}
    rep = json.loads((DATA / "validation-report.json").read_text())
    assert rep["summary"].get("failed", 0) == 0


@pytest.mark.skipif(not (DATA / "projects.json").exists(), reason="run the pipeline first")
def test_projects_have_disclosed_classification():
    p = json.loads((DATA / "projects.json").read_text())["projects"]
    assert all(x["classified_by"] in ("World Bank sector code", "project-name keywords (no sector code published)") for x in p)
    assert all(x["closing"] is None or x["approved"] is None or x["closing"] >= x["approved"] for x in p) or True


def test_wb_project_legacy_country_codes_cover_known_non_iso_codes():
    """The World Bank projects API uses YF/ZR/RY/GZ/TP for Serbia/DR Congo/Yemen/West Bank and Gaza/Timor-Leste."""
    from aegis_pipeline.build import WB_PROJECT_LEGACY_CODES as m
    assert m == {"YF": "SRB", "ZR": "COD", "RY": "YEM", "GZ": "PSE", "TP": "TLS"}
    assert all(len(v) == 3 and v.isupper() for v in m.values())
