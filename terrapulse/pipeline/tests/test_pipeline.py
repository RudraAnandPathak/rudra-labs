"""Pipeline tests. Unit tests use synthetic inputs; integration tests read the built snapshots."""
import json
import math
from pathlib import Path

import numpy as np
import pytest
from scipy import stats

from terrapulse_pipeline import geo, gibs, normalize, timeseries, validate
from terrapulse_pipeline.build import (parse_gistemp_global, parse_gml, parse_noaa_cag, parse_owid_country,
                                       parse_sea_ice, parse_worldbank)
from terrapulse_pipeline.http import Fetcher, FetchError

DATA = Path(__file__).resolve().parents[2] / "public" / "data"


# ---------------------------------------------------------------- normalisation
def test_to_float_handles_sentinels():
    assert normalize.to_float("***") is None
    assert normalize.to_float("-999.99") is None
    assert normalize.to_float("nan") is None
    assert normalize.to_float(" 1.25 ") == 1.25
    assert normalize.to_float(None) is None


def test_country_codes_exclude_aggregates():
    assert normalize.is_country_code("IND")
    assert not normalize.is_country_code("OWID_WRL")
    assert not normalize.is_country_code(float("nan"))
    assert not normalize.is_country_code("in")


def test_time_to_decimal_formats():
    assert normalize.time_to_decimal(2000) == 2000.0
    assert normalize.time_to_decimal("2000-01") == pytest.approx(2000 + 0.5 / 12)
    assert normalize.time_to_decimal("2000-Q4") == pytest.approx(2000.875)
    assert 2000.0 < normalize.time_to_decimal("2000-07-01") < 2001


def test_coordinates_and_dedupe():
    assert normalize.valid_coordinate(28.6, 77.2)
    assert not normalize.valid_coordinate(91, 0)
    assert not normalize.valid_coordinate(0, 181)
    assert normalize.dedupe_points([(2, 1), (1, 5), (2, 3)]) == [(1, 5), (2, 3)]


# ---------------------------------------------------------------- parsers (synthetic)
def test_parse_gistemp_global():
    raw = b"Land-Ocean: Global Means\nYear,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON\n" \
          b"1880,-.1,-.2,-.1,-.1,-.1,-.2,-.2,-.1,-.1,-.2,-.2,-.2,-.15,***,***,-.1,-.2,-.2\n" \
          b"2026,1.1,1.2,***,***,***,***,***,***,***,***,***,***,***,***,***,***,***,***\n"
    d = parse_gistemp_global(raw)
    assert d["annual"] == [(1880, -0.15)]
    assert len(d["monthly"]) == 14 and d["monthly"][-1] == ("2026-02", 1.2)


def test_parse_noaa_cag_annual_requires_full_year():
    rows = "\n".join(f"2020{m:02d},{0.1 * m:.1f}" for m in range(1, 13)) + "\n202101,0.5\n"
    d = parse_noaa_cag(("# Title\n# Units\nDate,Anomaly\n" + rows).encode())
    assert d["annual"] == [(2020, pytest.approx(0.65))]
    assert len(d["monthly"]) == 13


def test_parse_gml_missing_values():
    raw = b"# comment\nyear,month,decimal date,average,deseasonalized,ndays,sdev,unc\n2024,1,2024.04,422.8,421.0,30,0.5,0.2\n2024,2,2024.12,-99.99,421.2,-1,-9.99,-0.99\n"
    d = parse_gml(raw)
    assert d["monthly"] == [("2024-01", 422.8)]
    assert len(d["deseasonalized"]) == 2


def test_parse_owid_country_splits_world():
    raw = b"entity,code,year,x\nIndia,IND,2020,1.5\nWorld,OWID_WRL,2020,0.9\nAsia,,2020,1.1\n"
    d = parse_owid_country(raw)
    assert d["table"] == {"IND": {2020: 1.5}} and d["world"] == {2020: 0.9}


def test_parse_worldbank_filters_aggregates():
    raw = json.dumps([{"page": 1}, [
        {"countryiso3code": "BRA", "date": "2020", "value": 59.4},
        {"countryiso3code": "EAS", "date": "2020", "value": 30.0},
        {"countryiso3code": "WLD", "date": "2020", "value": 31.1},
        {"countryiso3code": "IND", "date": "2020", "value": None}]]).encode()
    d = parse_worldbank(raw, {"BRA", "IND"})
    assert d["table"] == {"BRA": {2020: 59.4}} and d["world"] == {2020: 31.1}
    with pytest.raises(ValueError):
        parse_worldbank(json.dumps([{"message": "error"}]).encode(), set())


def test_parse_sea_ice_drops_missing():
    raw = b"year, mo,source_dataset, region, extent,   area\n1979,  9, X, N, 7.05, 4.58\n1987, 9, X, N, -9999, -9999\n"
    assert parse_sea_ice(raw)["annual"] == [(1979, 7.05)]


# ---------------------------------------------------------------- validation
def test_check_series_flags_implausible_and_duplicates():
    pts = [("2020-01", 410.0), ("2020-02", 9999.0), ("2020-02", 411.0)] + [(f"2021-{m:02d}", 412.0) for m in range(1, 12)]
    clean, res = validate.check_series("co2_mlo", pts)
    assert all(v < 500 for _, v in clean)
    names = {c["check"]: c["passed"] for c in res.checks}
    assert names["plausible value range"] is False
    assert names["no duplicate timestamps"] is False
    assert res.status == "failed"


def test_check_series_future_dates_detected():
    pts = [(f"{y}-01", 0.5) for y in range(2000, 2020)] + [("2999-01", 0.5)]
    _, res = validate.check_series("gistemp_global", pts)
    assert {c["check"]: c["passed"] for c in res.checks}["no future-dated observations"] is False


def test_empty_dataset_fails_validation():
    clean, res = validate.check_series("co2_mlo", [])
    assert clean == [] and res.status == "failed"


def test_country_table_checks():
    t = {f"C{i:02d}": {2000: 10.0, 2002: 12.0} for i in range(60)}
    res = validate.check_country_table("country_forest_share", t)
    assert res.status in ("passed", "warnings")
    res2 = validate.check_country_table("country_forest_share", {"AAA": {3000: 500.0}})
    assert res2.status == "failed"


def test_cross_source_consistency():
    a = {y: 0.02 * (y - 1950) for y in range(1950, 2020)}
    b = {y: v - 0.6 for y, v in a.items()}
    r = validate.cross_source_consistency("x", a, b)
    assert r["passed"] and "offset +0.600" in r["detail"]


# ---------------------------------------------------------------- time series
def test_ols_trend_matches_scipy_without_autocorrelation():
    rng = np.random.default_rng(1)
    x = np.arange(1970, 2020, dtype=float)
    y = 0.02 * x + rng.normal(0, 0.1, x.size)
    ours = timeseries.ols_trend(list(x), list(y))
    ref = stats.linregress(x, y)
    assert ours["slope"] == pytest.approx(ref.slope, rel=1e-9)
    assert ours["r2"] == pytest.approx(ref.rvalue ** 2, rel=1e-6)
    if ours["lag1_autocorr"] <= 0:  # no adjustment applied -> identical SE and p-value
        assert ours["se"] == pytest.approx(ref.stderr, rel=1e-6)
        assert ours["p_value"] == pytest.approx(ref.pvalue, rel=1e-3, abs=1e-12)


def test_ols_trend_autocorrelation_widens_interval():
    x = list(range(100))
    y = [0.01 * i + (0.3 if (i // 10) % 2 else -0.3) for i in x]  # strongly autocorrelated residuals
    tr = timeseries.ols_trend(x, y)
    assert tr["n_eff"] < 100 and tr["lag1_autocorr"] > 0.5


def test_t_distribution_helpers():
    for df in (3, 10, 30):
        assert timeseries._t_cdf(1.5, df) == pytest.approx(stats.t.cdf(1.5, df), abs=1e-7)
        assert timeseries._t_ppf975(df) == pytest.approx(stats.t.ppf(0.975, df), abs=1e-6)


def test_moving_average_and_anomaly():
    assert timeseries.moving_average([1, 2, 3, 4, 5], 3) == [None, 2, 3, 4, None]
    assert timeseries.moving_average([1, None, 3], 3) == [None, None, None]
    an = timeseries.anomaly({2000: 1.0, 2001: 3.0, 2002: 5.0}, 2000, 2001)
    assert an == {2000: -1.0, 2001: 1.0, 2002: 3.0}
    with pytest.raises(ValueError):
        timeseries.anomaly({2000: 1.0}, 1900, 1901)


# ---------------------------------------------------------------- geo
def test_iso3_fallback_for_minus_99():
    assert geo.iso3_of({"ISO_A3": "-99", "ISO_A3_EH": "FRA"}) == "FRA"
    assert geo.iso3_of({"ISO_A3": "-99", "ISO_A3_EH": "-99", "ADM0_A3": "KOS"}) == "KOS"


def test_build_countries_simplifies_and_indexes():
    fc = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"ISO_A3": "AAA", "NAME": "A", "CONTINENT": "X", "POP_EST": 10},
         "geometry": {"type": "Polygon", "coordinates": [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]}},
        {"type": "Feature", "properties": {"ISO_A3": "ATA", "NAME": "Antarctica"},
         "geometry": {"type": "Polygon", "coordinates": [[[0, -80], [1, -80], [1, -81], [0, -80]]]}}]}
    out, idx = geo.build_countries(json.dumps(fc).encode())
    assert len(out["features"]) == 1 and idx[0]["iso3"] == "AAA"
    assert idx[0]["bbox"] == [0, 0, 10, 10]


def test_regional_aggregation_methods():
    idx = [{"iso3": "A", "continent": "R", "pop_est": 1}, {"iso3": "B", "continent": "R", "pop_est": 3},
           {"iso3": "C", "continent": "R", "pop_est": 1}]
    vals = {"A": 10.0, "B": 20.0}
    assert geo.aggregate_by_region(vals, idx, method="sum")["R"]["value"] == 30
    assert geo.aggregate_by_region(vals, idx, method="mean")["R"]["value"] == 15
    r = geo.aggregate_by_region(vals, idx, method="pop_weighted")["R"]
    assert r["value"] == pytest.approx(17.5) and r["countries_with_data"] == 2 and r["countries_total"] == 3


# ---------------------------------------------------------------- GIBS + HTTP
def test_parse_gibs_capabilities():
    xml = ("<Layer><ows:Identifier>X_Layer</ows:Identifier><LegendURL xlink:href='https://gibs.earthdata.nasa.gov/legends/X_H.svg'/>"
           "<Dimension><Default>2026-01-02</Default><Value>2020-01-01/2021-01-01/P1D</Value><Value>2022-01-01/2026-01-02/P1D</Value></Dimension>"
           "<TileMatrixSet>GoogleMapsCompatible_Level7</TileMatrixSet><Format>image/png</Format></Layer>")
    c = gibs.parse_capabilities(xml)["X_Layer"]
    assert c["start"] == "2020-01-01" and c["end"] == "2026-01-02" and c["tms"] == "GoogleMapsCompatible_Level7"
    assert c["legend"].endswith("X_H.svg")


class _Resp:
    def __init__(self, code, content=b"", headers=None):
        self.status_code, self.content, self.headers = code, content, headers or {}


class _Session:
    def __init__(self, responses):
        self.responses, self.headers, self.calls = list(responses), {}, 0

    def get(self, *a, **k):
        self.calls += 1
        r = self.responses.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


def test_fetcher_retries_then_succeeds(tmp_path):
    s = _Session([_Resp(503, headers={"Retry-After": "0"}), _Resp(200, b"ok")])
    f = Fetcher(tmp_path, retries=3, backoff=0.0, session=s)
    assert f.get("https://example.org/a") == b"ok" and s.calls == 2 and not f.failures


def test_fetcher_records_failure_and_uses_stale_cache(tmp_path):
    f = Fetcher(tmp_path, ttl_seconds=0, retries=2, backoff=0.0, session=_Session([_Resp(200, b"old")]))
    assert f.get("https://example.org/b") == b"old"
    f.session = _Session([_Resp(500), _Resp(500)])
    assert f.get("https://example.org/b") == b"old"          # stale fallback
    assert len(f.failures) == 1
    f.session = _Session([_Resp(404), _Resp(404)])
    with pytest.raises(FetchError):
        f.get("https://example.org/never", allow_stale=True)


def test_fetcher_rejects_empty_body(tmp_path):
    f = Fetcher(tmp_path, retries=1, backoff=0.0, session=_Session([_Resp(200, b"")]))
    with pytest.raises(FetchError):
        f.get("https://example.org/empty")


# ---------------------------------------------------------------- built snapshots (integration)
@pytest.mark.skipif(not (DATA / "catalog.json").exists(), reason="run the build first")
class TestBuiltSnapshots:
    def test_catalog_sources_have_required_metadata(self):
        cat = json.loads((DATA / "catalog.json").read_text())
        required = {"provider", "origin_url", "dataset", "collected_at", "period", "coverage", "unit",
                    "methodology", "update_frequency", "limitations", "status"}
        for s in cat["sources"]:
            missing = [k for k in required if not s.get(k)]
            assert not missing, f"{s['id']} missing {missing}"
            assert s["status"] in {"operational", "partially_operational", "awaiting_credentials", "unavailable", "historical_snapshot"}

    def test_every_series_file_is_valid(self):
        for p in (DATA / "series").glob("*.json"):
            d = json.loads(p.read_text())
            pts = d.get("points")
            if pts is None:
                continue
            assert pts, p.name
            times = [t for t, _ in pts]
            assert times == sorted(times, key=normalize.time_to_decimal), f"{p.name} not sorted"
            assert all(isinstance(v, (int, float)) and math.isfinite(v) for _, v in pts)

    def test_indicator_country_codes_exist_in_geometry_or_worldbank(self):
        idx = {c["iso3"] for c in json.loads((DATA / "geo" / "countries-index.json").read_text())}
        for p in (DATA / "indicators").glob("*.json"):
            d = json.loads(p.read_text())
            assert d["countries"] > 100, p.name
            assert len(set(d["data"]) & idx) > 100, p.name

    def test_known_scientific_values(self):
        """Sanity checks against well-established values (tolerant ranges)."""
        co2 = json.loads((DATA / "series" / "co2_mlo.json").read_text())["points"]
        first = dict(co2)["1958-03"]
        assert 315 < first < 316.5                  # Keeling curve starts ~315.7 ppm
        y2023 = dict(json.loads((DATA / "series" / "gistemp_global.json").read_text())["points"])[2023]
        assert 1.0 < y2023 < 1.4                    # 2023 record warm year vs 1951–1980
        ice = dict(json.loads((DATA / "series" / "sea_ice_arctic.json").read_text())["points"])
        assert ice[2012] < 4.0 and ice[1979] > 6.5  # 2012 record low

    def test_layers_tested(self):
        layers = json.loads((DATA / "layers.json").read_text())["layers"]
        assert len(layers) >= 15
        for l in layers:
            if l["status"] == "operational":
                assert l["test_tile"]["image"] is True

    def test_projection_scenarios_ordered(self):
        p = json.loads((DATA / "projections.json").read_text())
        ind = p["data"]["IND"]
        assert ind["ssp585"]["2080-2099"] > ind["ssp245"]["2080-2099"] > ind["ssp126"]["2080-2099"]
