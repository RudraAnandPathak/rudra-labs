"""Independent audit of the data files that ship in public/data.

These tests do not re-run the pipeline. They open the released JSON/GeoJSON and check the properties a user relies on:
schema, provenance, duplicates, missing values, coordinates, dates and units. Any failure means the release is not
consistent with what the Data Observatory page claims.
"""
import datetime as dt
import json
import math
import re
from collections import Counter
from pathlib import Path

import pytest

DATA = Path(__file__).resolve().parents[2] / "public" / "data"
TODAY = dt.date(2026, 11, 26)  # release date; nothing may be dated after it
ISO3 = re.compile(r"^[A-Z]{3}$")


def load(p):
    return json.loads((DATA / p).read_text())


@pytest.fixture(scope="module")
def catalog():
    return load("catalog.json")


@pytest.fixture(scope="module")
def countries():
    return load("countries.json")


@pytest.fixture(scope="module")
def iso_all(countries):
    return {c["iso3"] for c in countries["countries"]} | {g["code"] for g in countries["groups"]}


# ------------------------------------------------------------------ provenance & catalogue
def test_catalogue_schema_and_provenance(catalog):
    ids = [s["id"] for s in catalog["sources"]]
    assert len(ids) == len(set(ids)) == 53
    required = ["id", "name", "provider", "url", "origin_url", "delivery", "format", "coverage", "license", "category", "limitations", "records", "period", "validation", "collected_at", "status"]
    for s in catalog["sources"]:
        for k in required:
            assert k in s and s[k] not in (None, ""), f"{s['id']} lacks {k}"
        assert s["url"].startswith("https://") and s["origin_url"].startswith("https://"), s["id"]
        assert dt.date.fromisoformat(s["collected_at"]) <= TODAY, s["id"]
        assert s["status"] == "operational", s["id"]
        assert s["delivery"] in {"snapshot", "cached_api", "live_api"}, s["id"]
        assert isinstance(s["limitations"], list) and s["limitations"], f"{s['id']} must state limitations"
        assert s["records"] > 0, s["id"]
        assert s["validation"]["status"] in {"passed", "warnings"}, s["id"]
    assert dt.datetime.fromisoformat(catalog["generated_at"]).date() <= TODAY


def test_every_source_has_a_licence_and_attribution_basis(catalog):
    licences = Counter(s["license"] for s in catalog["sources"])
    assert "" not in licences and None not in licences
    for s in catalog["sources"]:
        assert len(s["license"]) >= 3, s["id"]


def test_excluded_sources_are_documented_not_silently_replaced(catalog):
    names = {n["name"] for n in catalog["not_integrated"]}
    assert "Data-centre locations" in names
    for n in catalog["not_integrated"]:
        assert n["reason"] and len(n["reason"]) > 40
    # no sample/synthetic data is presented as a source
    blob = json.dumps(catalog).lower()
    for bad in ("lorem", "synthetic", "dummy", "placeholder", "sample data"):
        assert bad not in blob, bad
    assert catalog["fetch_failures"] == []


def test_incomplete_coverage_is_disclosed(catalog):
    by = {s["id"]: s for s in catalog["sources"]}
    txt = lambda sid: " ".join(by[sid]["limitations"]).lower()
    assert "2021" in txt("geo_power_plants")                # GPPD is unmaintained since 2021
    assert "varies strongly by country" in txt("wd_dams") and "not an authoritative" in txt("wd_dams")
    assert "many cables are missing" in txt("wd_cables") and "schematic" in txt("wd_cables")


def test_validation_report_has_no_failures():
    rep = load("validation-report.json")
    assert rep["summary"]["passed"] > 0
    failed = [(sid, c["check"]) for sid, s in rep["sources"].items() for c in s["checks"] if not c["passed"] and c["severity"] == "error"]
    assert failed == []


# ------------------------------------------------------------------ indicators
def test_indicator_files_schema_units_and_series(catalog, iso_all):
    ids = {s["id"] for s in catalog["sources"]}
    index = load("indicators/index.json")
    assert len(index) == 41
    seen_codes = Counter()
    for meta in index:
        d = load(f"indicators/{meta['id']}.json")
        for k in ("id", "code", "title", "unit", "category", "provider", "source", "origin_url", "collected_at", "description", "limitations", "data", "years"):
            assert d.get(k) not in (None, ""), f"{d['id']} lacks {k}"
        assert d["source_id"] in ids, d["id"]
        assert d["origin_url"].startswith("https://")
        assert dt.date.fromisoformat(d["collected_at"]) <= TODAY
        seen_codes[d["code"]] += 1
        assert d["data"], d["id"]
        for iso, series in d["data"].items():
            assert ISO3.match(iso) and iso in iso_all, f"{d['id']}: unknown code {iso}"
            years = [y for y, _ in series]
            assert years == sorted(set(years)), f"{d['id']}/{iso}: duplicate or unordered years"
            for y, v in series:
                assert 1900 <= y <= TODAY.year, f"{d['id']}/{iso}: year {y}"
                assert isinstance(v, (int, float)) and math.isfinite(v), f"{d['id']}/{iso}/{y}: {v!r}"
        lo, hi = d["years"]
        allyears = [y for s in d["data"].values() for y, _ in s]
        assert lo == min(allyears) and hi == max(allyears), f"{d['id']}: declared year range {d['years']} != data {min(allyears)}–{max(allyears)}"
    assert max(seen_codes.values()) == 1, [c for c, n in seen_codes.items() if n > 1]


def test_indicator_values_are_in_plausible_ranges():
    pct = ["elec_access", "elec_access_urban", "elec_access_rural", "clean_cooking", "water_safely", "water_basic", "sanitation_basic", "internet_users", "renewables_share_elec", "urban_pop_share"]
    for i in pct:
        d = load(f"indicators/{i}.json")
        bad = [(iso, y, v) for iso, s in d["data"].items() for y, v in s if not (0 <= v <= 100.0001)]
        assert not bad, f"{i}: {bad[:3]}"
    lpi = load("indicators/lpi.json")
    assert all(1 <= v <= 5 for s in lpi["data"].values() for _, v in s)
    pop = load("indicators/population.json")
    assert all(v > 0 for s in pop["data"].values() for _, v in s)


def test_missing_values_are_absent_not_zero_filled():
    """A country with no value must have no key. Long runs of exact zeros in an access share would indicate zero-filling."""
    income = {c["iso3"]: c["income"] for c in load("countries.json")["countries"]}
    cc = load("indicators/clean_cooking.json")
    # 0 % clean-cooking access is a genuine WHO/World Bank value for a handful of low-income countries; it must not occur elsewhere
    zero_countries = {iso for iso, ser in cc["data"].items() for y, v in ser if v == 0 and y >= 2005}
    assert zero_countries and all(income.get(i) == "Low income" for i in zero_countries), zero_countries
    for i in ["elec_access", "water_basic", "internet_users"]:
        d = load(f"indicators/{i}.json")
        # Internet use was genuinely ~0% for early-adopter-lag countries before 2005, so pre-2005 zeros are real observations.
        zeros = sum(1 for s in d["data"].values() for y, v in s if v == 0 and y >= 2005)
        total = sum(1 for s in d["data"].values() for y, _ in s if y >= 2005)
        assert zeros / total < 0.01, f"{i}: {zeros}/{total} zeros since 2005"


# ------------------------------------------------------------------ geography
def lonlat_ok(c):
    lon, lat = c[0], c[1]
    return -180 <= lon <= 180 and -90 <= lat <= 90 and not (lon == 0 and lat == 0)


@pytest.mark.parametrize("name", ["airports", "dams", "ports", "cities"])
def test_point_layers(name, iso_all):
    g = load(f"geo/{name}.geojson")
    feats = g["features"]
    assert feats
    bad = [f["properties"].get("id") for f in feats if f["geometry"]["type"] != "Point" or not lonlat_ok(f["geometry"]["coordinates"])]
    assert not bad, f"{name}: invalid coordinates {bad[:5]}"
    ids = [f["properties"]["id"] for f in feats]
    assert len(ids) == len(set(ids)), f"{name}: duplicate ids {[k for k, n in Counter(ids).items() if n > 1][:5]}"
    unnamed = sum(1 for f in feats if not f["properties"].get("name"))
    assert unnamed / len(feats) < 0.02, f"{name}: {unnamed} unnamed"
    for f in feats:
        iso = f["properties"].get("iso3")
        if iso:
            assert ISO3.match(iso), f"{name}: {iso}"


def test_dams_airports_attribute_sanity():
    dams = load("geo/dams.geojson")["features"]
    assert all(f["properties"]["height_m"] is None or 0 < f["properties"]["height_m"] < 400 for f in dams)
    assert all(f["properties"]["built"] is None or 1000 <= f["properties"]["built"] <= TODAY.year for f in dams)
    cities = load("geo/cities.geojson")["features"]
    assert all(f["properties"]["pop"] is None or f["properties"]["pop"] > 0 for f in cities)


@pytest.mark.parametrize("name", ["railways", "roads"])
def test_line_layers(name):
    g = load(f"geo/{name}.geojson")

    def coords(geom):
        if geom["type"] == "LineString":
            return geom["coordinates"]
        return [c for line in geom["coordinates"] for c in line]
    bad = 0
    for f in g["features"]:
        pts = coords(f["geometry"])
        assert len(pts) >= 2
        if not all(-180 <= p[0] <= 180 and -90 <= p[1] <= 90 for p in pts):
            bad += 1
    assert bad == 0


def test_power_plants_file(iso_all):
    d = load("geo/power_plants.json")
    ix = {c: i for i, c in enumerate(d["columns"])}
    rows = d["rows"]
    assert len(rows) == 21338
    ids = [r[ix["id"]] for r in rows]
    assert len(ids) == len(set(ids)), "duplicate plant ids"
    for r in rows:
        assert lonlat_ok((r[ix["lon"]], r[ix["lat"]])), r[ix["id"]]
        assert isinstance(r[ix["mw"]], (int, float)) and 0 < r[ix["mw"]] < 30000, (r[ix["id"]], r[ix["mw"]])
        assert r[ix["fuel"]] is None or 0 <= r[ix["fuel"]] < len(d["fuels"])
        y = r[ix["year"]]
        assert y is None or 1850 <= y <= 2021, (r[ix["id"]], y)  # GPPD v1.3 is dated 2021
        assert ISO3.match(str(r[ix["iso3"]])), r[ix["id"]]
    # same name at the same location twice would be a duplicate record
    key = Counter((r[ix["name"]], round(r[ix["lon"]], 3), round(r[ix["lat"]], 3)) for r in rows)
    dup = [k for k, n in key.items() if n > 1]
    assert len(dup) < 25, f"{len(dup)} possible duplicate plant records, e.g. {dup[:3]}"
    assert max(r[ix["mw"]] for r in rows) > 20000  # Three Gorges present: capacity unit is MW, not GW


def test_plants_fall_inside_their_stated_country_bbox(countries):
    """Coordinates and ISO3 agree: a plant's point must lie within its country's bounding box (with a small margin)."""
    bbox = {c["iso3"]: c["bbox"] for c in countries["countries"] if c.get("bbox")}
    d = load("geo/power_plants.json")
    ix = {c: i for i, c in enumerate(d["columns"])}
    checked = off = 0
    for r in d["rows"]:
        b = bbox.get(r[ix["iso3"]])
        if not b:
            continue
        checked += 1
        lon, lat = r[ix["lon"]], r[ix["lat"]]
        m = 2.0
        # countries crossing the antimeridian have bbox lon_min > lon_max or span >180; skip those
        if b[0] > b[2] or b[2] - b[0] > 180:
            continue
        if not (b[0] - m <= lon <= b[2] + m and b[1] - m <= lat <= b[3] + m):
            off += 1
    assert checked > 15000
    assert off / checked < 0.01, f"{off}/{checked} plants lie outside their country's bounding box"


def test_countries_geojson_matches_country_index(countries):
    g = load("geo/countries.geojson")
    isos = [f["properties"]["iso3"] for f in g["features"]]
    assert len(isos) == len(set(isos))
    known = {c["iso3"] for c in countries["countries"]}
    in_map = {c["iso3"] for c in countries["countries"] if c["in_map"]}
    assert in_map <= set(isos), "every country flagged in_map must have a polygon"
    # Territories drawn on the map that the World Bank index does not list (no indicator data). The Atlas must not offer them a profile link.
    undrawn = set(isos) - known
    assert undrawn == {"SOL", "FLK", "ATF", "CYN", "KOS", "ESH", "TWN"}, undrawn


# ------------------------------------------------------------------ projects, cables
def test_projects_file(iso_all):
    d = load("projects.json")
    ps = d["projects"]
    ids = [p["id"] for p in ps]
    assert len(ids) == len(set(ids)) and len(ps) > 100
    assert d["excluded"] is not None
    for p in ps:
        assert re.match(r"^P\d{6}$", p["id"]), p["id"]
        # regional / multi-country operations legitimately have no single country
        assert p["iso3"] is None or (ISO3.match(p["iso3"]) and p["iso3"] in iso_all), p["id"]
        if p["approved"] is None:
            assert p["status"] in {"Pipeline", "Dropped"}, (p["id"], p["status"])  # only unapproved projects may lack an approval date
            continue
        assert dt.date.fromisoformat(p["approved"]) <= TODAY, (p["id"], p["approved"])
        if p.get("closing"):
            assert dt.date.fromisoformat(p["closing"]) >= dt.date.fromisoformat(p["approved"]) - dt.timedelta(days=1), (p["id"], p["closing"])
        assert p["commitment_usd"] is None or p["commitment_usd"] >= 0
        assert p["category"] in {"energy", "transport", "water", "digital", "urban"}, p["id"]
        assert p["classified_by"], "the keyword classification must be disclosed per project"


def test_projects_for_legacy_coded_countries_keep_their_country():
    """Regression: the World Bank API reports Serbia (YF), DR Congo (ZR), Yemen (RY), West Bank and Gaza (GZ) and Timor-Leste (TP)
    under legacy codes. Their projects must still carry an ISO3 so they appear on country profiles and the projects map."""
    ps = load("projects.json")["projects"]
    want = {"Serbia": "SRB", "Congo, Democratic Republic of": "COD", "Yemen, Republic of": "YEM", "West Bank and Gaza": "PSE", "Timor-Leste": "TLS"}
    for p in ps:
        if p["country"] in want:
            assert p["iso3"] == want[p["country"]], (p["id"], p["country"], p["iso3"])
    assert sum(1 for p in ps if p["country"] in want) >= 30
    unmapped = {p["country"] for p in ps if not p["iso3"]}
    index_names = {c["name"] for c in load("countries.json")["countries"]}
    assert not (unmapped & index_names), unmapped & index_names


def test_cables_file(iso_all):
    d = load("digital/cables.json")
    ids = [c["id"] for c in d["cables"]]
    assert len(ids) == len(set(ids))
    assert all(re.match(r"^Q\d+$", i) for i in ids)
    for c in d["cables"]:
        for iso in c["countries"]:
            assert ISO3.match(iso) and iso in iso_all
        assert c["length_km"] is None or 0 < c["length_km"] < 100000
    for l in d["links"]:
        assert all(ISO3.match(str(x)) for x in (l["a"], l["b"]) if isinstance(x, str)) if isinstance(l, dict) and "a" in l else True
