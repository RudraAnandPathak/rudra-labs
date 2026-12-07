"""Build TerraPulse data snapshots.

Usage:  python -m terrapulse_pipeline.build --out ../public/data [--cache .cache]

Each source is fetched, parsed, normalised and validated independently. One failing
source never stops the build: it is marked "unavailable" (or served from a stale cache
and marked "historical_snapshot") and the failure is logged in the catalog.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import logging
import sys
import time
from pathlib import Path
from typing import Callable

from . import gibs
from .geo import aggregate_by_region, build_countries
from .http import Fetcher, FetchError
from .normalize import is_country_code, iso_month, read_csv_skip_comments, time_to_decimal, to_float
from .registry import LIVE_SOURCES, SOURCES, Source
from .timeseries import annual_mean, ols_trend
from .validate import check_country_table, check_series, cross_source_consistency

log = logging.getLogger("terrapulse.build")
TODAY = dt.date.today()
AGG_METHOD = {"pm25": "pop_weighted", "tree_cover_loss": "sum", "tree_cover_loss_fire": "sum", "burnt_area": "sum",
              "co2_total": "sum", "methane_emissions": "sum", "land_area": "sum"}


# ----------------------------------------------------------------------------- parsers
def parse_gistemp_global(raw: bytes) -> dict:
    text = raw.decode("utf-8", "replace").splitlines()
    start = next(i for i, ln in enumerate(text) if ln.startswith("Year,"))
    import io
    import pandas as pd
    df = pd.read_csv(io.StringIO("\n".join(text[start:])))
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    monthly, annual = [], []
    for _, r in df.iterrows():
        y = int(r["Year"])
        for i, m in enumerate(months, 1):
            v = to_float(r[m])
            if v is not None:
                monthly.append((iso_month(y, i), v))
        a = to_float(r["J-D"])
        if a is not None:
            annual.append((y, a))
    return {"monthly": monthly, "annual": annual}


def parse_gistemp_zonal(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    cols = [c for c in df.columns if c != "Year"]
    return {"zones": {c: [(int(r["Year"]), to_float(r[c])) for _, r in df.iterrows() if to_float(r[c]) is not None] for c in cols}}


def parse_noaa_cag(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    pts = []
    for _, r in df.iterrows():
        s = str(int(r.iloc[0]))
        v = to_float(r.iloc[1])
        if v is not None and len(s) == 6:
            pts.append((iso_month(int(s[:4]), int(s[4:])), v))
    return {"monthly": pts, "annual": sorted(annual_mean(pts).items())}


def parse_gml(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    pts, trend = [], []
    for _, r in df.iterrows():
        y, m = int(r["year"]), int(r["month"])
        v = to_float(r["average"])
        if v is not None:
            pts.append((iso_month(y, m), v))
        tcol = "deseasonalized" if "deseasonalized" in df.columns else "trend"
        tv = to_float(r[tcol])
        if tv is not None:
            trend.append((iso_month(y, m), tv))
    return {"monthly": pts, "deseasonalized": trend, "annual": sorted(annual_mean(pts).items())}


def parse_owid_country(raw: bytes, col: str | None = None) -> dict:
    df = read_csv_skip_comments(raw)
    col = col or df.columns[-1]
    table: dict[str, dict[int, float]] = {}
    world: dict[int, float] = {}
    for _, r in df.iterrows():
        v = to_float(r[col])
        if v is None:
            continue
        code = r.get("code")
        if code == "OWID_WRL" or r["entity"] == "World":
            world[int(r["year"])] = v
        elif is_country_code(code):
            table.setdefault(code, {})[int(r["year"])] = v
    return {"table": table, "world": world}


def parse_worldbank(raw: bytes, countries: set[str]) -> dict:
    payload = json.loads(raw)
    if not isinstance(payload, list) or len(payload) < 2 or payload[1] is None:
        raise ValueError("unexpected World Bank response shape")
    table: dict[str, dict[int, float]] = {}
    world: dict[int, float] = {}
    for row in payload[1]:
        v = to_float(row.get("value"))
        if v is None:
            continue
        code, year = row.get("countryiso3code"), int(row["date"])
        if code == "WLD":
            world[year] = v
        elif code in countries:
            table.setdefault(code, {})[year] = v
    return {"table": table, "world": world}


def parse_emissions(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    out = {k: {} for k in ("co2", "co2_per_capita", "methane")}
    world = {k: {} for k in out}
    df = df[df["year"] >= 1950]
    for _, r in df.iterrows():
        code = r["iso_code"]
        for k in out:
            v = to_float(r.get(k))
            if v is None:
                continue
            if r["country"] == "World":
                world[k][int(r["year"])] = v
            elif is_country_code(code):
                out[k].setdefault(code, {})[int(r["year"])] = v
    return {"tables": out, "world": world}


def parse_sea_level(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    df = df[df["entity"] == "World"]
    pts = [(r["quarter"], to_float(r["sea_level_average"])) for _, r in df.iterrows() if to_float(r["sea_level_average"]) is not None]
    return {"quarterly": pts}


def parse_sea_ice(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    df.columns = [c.strip() for c in df.columns]
    pts = [(int(r["year"]), to_float(r["extent"])) for _, r in df.iterrows() if to_float(r["extent"]) is not None and to_float(r["extent"]) > 0]
    return {"annual": pts}


def parse_ph(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    obs = [(str(r["day"]), to_float(r["ocean_ph"])) for _, r in df.iterrows() if to_float(r["ocean_ph"]) is not None]
    roll = [(str(r["day"]), to_float(r["ocean_ph_yearly_average"])) for _, r in df.iterrows() if to_float(r["ocean_ph_yearly_average"]) is not None]
    return {"samples": obs, "rolling": roll}


def parse_disasters(raw: bytes) -> dict:
    df = read_csv_skip_comments(raw)
    keep = ["Flood", "Drought", "Extreme weather", "Extreme temperature", "Wildfire"]
    return {"by_type": {k: [(int(r["year"]), to_float(r["n_events"])) for _, r in df[df["entity"] == k].iterrows()] for k in keep}}


# ----------------------------------------------------------------------------- helpers
def _series_summary(points: list[tuple], last_n_years: int = 50, time_is_year: bool = True) -> dict:
    if not points:
        return {}
    xs = [time_to_decimal(p[0]) for p in points]
    ys = [p[1] for p in points]
    cut = xs[-1] - last_n_years
    sx = [x for x in xs if x >= cut]
    sy = ys[len(xs) - len(sx):]
    tr = ols_trend(sx, sy) if len(sx) >= 3 else None
    r = lambda v: float(f"{v:.5g}")  # noqa: E731
    return {"first": {"t": points[0][0], "v": r(points[0][1])}, "latest": {"t": points[-1][0], "v": r(points[-1][1])},
            "min": r(min(ys)), "max": r(max(ys)),
            "trend": ({"window": f"{points[len(xs) - len(sx)][0]}–{points[-1][0]}", "per_decade": round(tr["slope"] * 10, 5),
                       "ci95_per_decade": [round(tr["ci95"][0] * 10, 5), round(tr["ci95"][1] * 10, 5)],
                       "p_value": tr["p_value"], "r2": round(tr["r2"], 4), "n_eff": tr["n_eff"]} if tr else None)}


def _compact_table(table: dict[str, dict[int, float]], nd: int = 4) -> dict[str, list]:
    return {iso: [[y, round(v, nd)] for y, v in sorted(s.items())] for iso, s in sorted(table.items())}


def _period(points, key=0) -> str:
    return f"{points[0][key]} – {points[-1][key]}" if points else ""


def write_json(path: Path, obj) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path.write_text(data, encoding="utf-8")
    return len(data)


# ----------------------------------------------------------------------------- build
class Builder:
    def __init__(self, out: Path, fetcher: Fetcher):
        self.out = out
        self.f = fetcher
        self.src = {s.id: s for s in SOURCES}
        self.validation: dict[str, dict] = {}
        self.cross_checks: list[dict] = []
        self.facts: list[dict] = []
        self.world: dict[str, dict] = {}
        self.wb_countries: set[str] = set()
        self.country_index: list[dict] = []

    def run_source(self, sid: str, fn: Callable[[Source, bytes], None]) -> None:
        s = self.src[sid]
        try:
            raw = self.f.get(s.url)
            stale = any(fl["url"] == s.url for fl in self.f.failures)
            fn(s, raw)
            s.collected_at = TODAY.isoformat()
            if s.status == "unavailable":
                s.status = "historical_snapshot" if stale else "operational"
            if stale:
                s.error = "Live retrieval failed; served from cached snapshot."
        except Exception as e:  # noqa: BLE001 – one source must never stop the build
            log.exception("source %s failed", sid)
            s.status, s.error = "unavailable", f"{type(e).__name__}: {e}"

    def series(self, s: Source, pts: list[tuple], *, freq: str, time_is_year: bool, extra: dict | None = None,
               max_age_days: int | None = None, fname: str | None = None, title: str | None = None) -> list[tuple]:
        clean, res = check_series(s.id, pts, max_age_days=max_age_days, time_is_year=time_is_year)
        self.validation.setdefault(s.id, {"status": "passed", "checks": []})
        self.validation[s.id]["checks"] += res.checks
        if res.status != "passed" and self.validation[s.id]["status"] != "failed":
            self.validation[s.id]["status"] = res.status
        s.records += len(clean)
        s.period = _period(clean)
        summary = _series_summary(clean, time_is_year=time_is_year) if clean else {}
        obj = {"id": fname or s.id, "source": s.id, "title": title or s.dataset, "unit": s.unit, "kind": s.kind,
               "baseline": s.baseline, "frequency": freq, "coverage": s.coverage,
               "points": [[p[0], round(p[1], 4)] for p in clean], "summary": summary, **(extra or {})}
        write_json(self.out / "series" / f"{fname or s.id}.json", obj)
        if s.status == "unavailable" and res.status == "failed":
            s.status = "partially_operational"
        return clean

    def indicator(self, s: Source, iid: str, title: str, unit: str, table: dict, world: dict | None = None, nd: int = 4) -> None:
        method = AGG_METHOD.get(iid, "mean")
        res = check_country_table(s.id, table)
        self.validation.setdefault(s.id, {"status": "passed", "checks": []})
        self.validation[s.id]["checks"] += [dict(c, check=f"{iid}: {c['check']}") for c in res.checks]
        if res.status == "failed":
            self.validation[s.id]["status"] = "failed"
        elif res.status == "warnings" and self.validation[s.id]["status"] == "passed":
            self.validation[s.id]["status"] = "warnings"
        years = sorted({y for v in table.values() for y in v})
        s.records += sum(len(v) for v in table.values())
        s.period = f"{years[0]} – {years[-1]}" if years else ""
        # Regional aggregates use one common reference year (the most recent year that most
        # countries report) so sums and means never mix different years.
        from collections import Counter
        ref_year = Counter(max(v) for v in table.values() if v).most_common(1)[0][0] if table else None
        latest_vals = {iso: v[ref_year] for iso, v in table.items() if ref_year in v}
        regions = aggregate_by_region(latest_vals, self.country_index, method=method) if self.country_index else {}
        write_json(self.out / "indicators" / f"{iid}.json", {
            "id": iid, "source": s.id, "title": title, "unit": unit, "kind": s.kind, "baseline": s.baseline,
            "coverage": s.coverage, "years": [years[0], years[-1]] if years else None, "countries": len(table), "aggregation": method,
            "world": [[y, round(v, nd)] for y, v in sorted((world or {}).items())],
            "regions_year": ref_year, "regions_latest": {k: {**v, "value": round(v["value"], nd)} for k, v in regions.items()},
            "data": _compact_table(table, nd)})
        self.world[iid] = world or {}

    # ------------------------------------------------------------------ steps
    def build_geo(self) -> None:
        def fn(s, raw):
            fc, index = build_countries(raw)
            s.records = len(fc["features"])
            s.period = "current"
            write_json(self.out / "geo" / "countries.geojson", fc)
            write_json(self.out / "geo" / "countries-index.json", index)
            self.country_index = index
            self.validation[s.id] = {"status": "passed" if len(index) > 150 else "warnings",
                                     "checks": [{"check": "country polygons", "passed": len(index) > 150, "detail": f"{len(index)} countries", "severity": "info"}]}
        self.run_source("countries_geo", fn)
        try:
            raw = self.f.get("https://api.worldbank.org/v2/country?format=json&per_page=400")
            rows = json.loads(raw)[1]
            self.wb_countries = {r["id"] for r in rows if r["region"]["id"] != "NA"}
        except (FetchError, ValueError, KeyError, IndexError) as e:
            log.warning("World Bank country list unavailable (%s); falling back to Natural Earth codes", e)
            self.wb_countries = {c["iso3"] for c in self.country_index}

    def build_global(self) -> None:
        def gis(s, raw):
            d = parse_gistemp_global(raw)
            self.series(s, d["monthly"], freq="monthly", time_is_year=False, fname="gistemp_global_monthly",
                        title="Global land-ocean temperature anomaly (monthly)", max_age_days=120)
            ann = [p for p in d["annual"] if p[0] < TODAY.year]
            self.series(s, ann, freq="annual", time_is_year=True, title="Global land-ocean temperature anomaly (annual)", max_age_days=800)
            self.world["gistemp"] = dict(ann)
        self.run_source("gistemp_global", gis)

        def zon(s, raw):
            d = parse_gistemp_zonal(raw)
            zones = {k: [[y, round(v, 3)] for y, v in pts] for k, pts in d["zones"].items()}
            allpts = [p for pts in d["zones"].values() for p in pts]
            _, res = check_series(s.id, sorted(set((p[0], p[1]) for p in d["zones"]["Glob"])), time_is_year=True)
            self.validation[s.id] = res.to_dict()
            s.records = len(allpts)
            s.period = _period(d["zones"]["Glob"])
            write_json(self.out / "series" / "gistemp_zonal.json", {"id": "gistemp_zonal", "source": s.id, "title": s.dataset, "unit": s.unit,
                       "kind": s.kind, "baseline": s.baseline, "frequency": "annual", "zones": zones})
        self.run_source("gistemp_zonal", zon)

        for sid, title in (("noaa_land", "Global land surface temperature anomaly"), ("noaa_ocean", "Global ocean surface temperature anomaly")):
            def noaa(s, raw, title=title):
                d = parse_noaa_cag(raw)
                self.series(s, d["monthly"], freq="monthly", time_is_year=False, fname=f"{s.id}_monthly", title=f"{title} (monthly)", max_age_days=120)
                self.series(s, [p for p in d["annual"] if p[0] < TODAY.year], freq="annual", time_is_year=True, title=f"{title} (annual)")
            self.run_source(sid, noaa)

        for sid in ("co2_mlo", "co2_global", "ch4_global", "n2o_global"):
            def gml(s, raw):
                d = parse_gml(raw)
                self.series(s, d["monthly"], freq="monthly", time_is_year=False, max_age_days=150,
                            extra={"deseasonalized": [[t, round(v, 3)] for t, v in d["deseasonalized"]]})
                self.world[s.id] = dict(d["annual"])
                # annual growth rate from complete years
                ann = [p for p in d["annual"] if p[0] < TODAY.year]
                growth = [(ann[i][0], ann[i][1] - ann[i - 1][1]) for i in range(1, len(ann))]
                write_json(self.out / "series" / f"{s.id}_growth.json", {"id": f"{s.id}_growth", "source": s.id,
                           "title": f"Annual increase – {s.dataset}", "unit": f"{s.unit} per year", "kind": s.kind,
                           "frequency": "annual", "points": [[y, round(v, 3)] for y, v in growth],
                           "summary": _series_summary(growth) if len(growth) > 3 else {}})
            self.run_source(sid, gml)

        def sl(s, raw):
            self.series(s, parse_sea_level(raw)["quarterly"], freq="quarterly", time_is_year=False)
        self.run_source("sea_level", sl)

        def ice(s, raw):
            self.series(s, parse_sea_ice(raw)["annual"], freq="annual (September)", time_is_year=True, max_age_days=500)
        self.run_source("sea_ice_arctic", ice)

        def ph(s, raw):
            d = parse_ph(raw)
            self.series(s, d["samples"], freq="irregular (cruise samples)", time_is_year=False,
                        extra={"rolling": [[t, round(v, 4)] for t, v in d["rolling"]]})
        self.run_source("ocean_ph", ph)

        def dis(s, raw):
            d = parse_disasters(raw)
            s.records = sum(len(v) for v in d["by_type"].values())
            s.period = _period(d["by_type"]["Flood"])
            self.validation[s.id] = {"status": "passed", "checks": [{"check": "event types present", "passed": all(d["by_type"].values()),
                                     "detail": ", ".join(f"{k}: {len(v)} yrs" for k, v in d["by_type"].items()), "severity": "info"}]}
            write_json(self.out / "series" / "disasters.json", {"id": "disasters", "source": s.id, "title": s.dataset, "unit": s.unit,
                       "kind": s.kind, "frequency": "annual", "by_type": {k: [[y, v] for y, v in pts] for k, pts in d["by_type"].items()},
                       "warning": s.limitations[0]})
        self.run_source("disasters", dis)

    def build_countries(self) -> None:
        spec = [
            ("country_temperature", "temperature_anomaly", "Annual temperature anomaly (vs 1991–2020)", "°C", None, 3),
            ("country_precipitation", "precipitation", "Annual total precipitation", "mm", None, 1),
            ("country_pm25", "pm25", "Population-weighted PM2.5 exposure", "µg/m³", None, 2),
            ("country_tree_loss", "tree_cover_loss", "Tree cover loss (all drivers)", "ha", None, 0),
            ("country_tree_loss_fire", "tree_cover_loss_fire", "Tree cover loss from wildfire", "ha", None, 0),
            ("country_burnt_area", "burnt_area", "Area burnt by wildfires", "ha", None, 0),
        ]
        for sid, iid, title, unit, col, nd in spec:
            def owid(s, raw, iid=iid, title=title, unit=unit, col=col, nd=nd):
                d = parse_owid_country(raw, col)
                table = d["table"]
                if iid == "burnt_area":   # drop the incomplete current year from comparisons
                    table = {k: {y: v for y, v in t.items() if y < TODAY.year} for k, t in table.items()}
                    d["world"] = {y: v for y, v in d["world"].items() if y < TODAY.year}
                if iid == "temperature_anomaly":
                    table = {k: {y: v for y, v in t.items() if y < TODAY.year} for k, t in table.items()}
                    d["world"] = {y: v for y, v in d["world"].items() if y < TODAY.year}
                self.indicator(s, iid, title, unit, table, d["world"], nd)
            self.run_source(sid, owid)

        for sid, iid, title, unit, nd in (("country_forest_share", "forest_share", "Forest area (% of land)", "%", 2),
                                          ("country_water_stress", "water_stress", "Level of water stress", "%", 1),
                                          ("country_freshwater", "freshwater_per_capita", "Renewable internal freshwater per capita", "m³/person", 0),
                                          ("country_land_area", "land_area", "Land area", "km²", 0)):
            def wb(s, raw, iid=iid, title=title, unit=unit, nd=nd):
                d = parse_worldbank(raw, self.wb_countries)
                self.indicator(s, iid, title, unit, d["table"], d["world"], nd)
            self.run_source(sid, wb)

        def em(s, raw):
            d = parse_emissions(raw)
            self.indicator(s, "co2_per_capita", "CO₂ emissions per person (fossil & industry)", "t CO₂", d["tables"]["co2_per_capita"], d["world"]["co2_per_capita"], 2)
            self.indicator(s, "co2_total", "Annual CO₂ emissions (fossil & industry)", "Mt CO₂", d["tables"]["co2"], d["world"]["co2"], 1)
            self.indicator(s, "methane_emissions", "Methane emissions", "Mt CO₂e", d["tables"]["methane"], d["world"]["methane"], 2)
        self.run_source("country_emissions", em)

    def build_projections(self) -> None:
        s = self.src["cmip6_projections"]
        periods = ["2020-2039", "2040-2059", "2060-2079", "2080-2099"]
        ssps = ["ssp126", "ssp245", "ssp370", "ssp585"]
        data: dict[str, dict] = {}
        failures = 0
        for ssp in ssps:
            for per in periods:
                url = (f"https://cckpapi.worldbank.org/cckp/v1/cmip6-x0.25_climatology_tas_anomaly_annual_{per}"
                       f"_median_{ssp}_ensemble_all_mean/all_countries?_format=json")
                try:
                    d = json.loads(self.f.get(url))["data"]
                    for iso, vals in d.items():
                        if iso in self.wb_countries:
                            v = to_float(next(iter(vals.values()), None))
                            if v is not None:
                                data.setdefault(iso, {}).setdefault(ssp, {})[per] = round(v, 2)
                except (FetchError, ValueError, KeyError) as e:
                    failures += 1
                    log.warning("CCKP %s %s failed: %s", ssp, per, e)
        n = sum(len(p) for c in data.values() for p in c.values())
        s.records = n
        s.period = "2020–2099 (20-year means)"
        s.collected_at = TODAY.isoformat()
        s.status = "operational" if failures == 0 and n else ("partially_operational" if n else "unavailable")
        if failures:
            s.error = f"{failures} of {len(periods) * len(ssps)} scenario/period requests failed"
        bad = sum(1 for c in data.values() for p in c.values() for v in p.values() if not (-2 <= v <= 12))
        mono = sum(1 for c in data.values() if all(k in c for k in ("ssp126", "ssp585")) and c["ssp585"].get("2080-2099", 0) < c["ssp126"].get("2080-2099", 0))
        self.validation[s.id] = {"status": "passed" if not bad and not mono else "warnings", "checks": [
            {"check": "countries with projections", "passed": len(data) > 150, "detail": f"{len(data)} countries", "severity": "info"},
            {"check": "plausible range [-2, 12] °C", "passed": bad == 0, "detail": f"{bad} out of range", "severity": "warning"},
            {"check": "scenario ordering (SSP5-8.5 ≥ SSP1-2.6 by 2080–2099)", "passed": mono == 0, "detail": f"{mono} countries violate ordering", "severity": "warning"},
        ]}
        write_json(self.out / "projections.json", {
            "source": s.id, "unit": "°C change vs 1995–2014", "baseline": "1995–2014", "kind": "projection",
            "periods": periods, "scenarios": {"ssp126": "SSP1-2.6 (low emissions)", "ssp245": "SSP2-4.5 (intermediate)",
                                               "ssp370": "SSP3-7.0 (high)", "ssp585": "SSP5-8.5 (very high)"},
            "statistic": "CMIP6 multi-model ensemble median", "data": data,
            "ipcc_global": {
                "source": "IPCC AR6 WG1 Summary for Policymakers (2021), B.1.1 and A.1.2",
                "url": "https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/",
                "baseline": "1850–1900",
                "observed_2011_2020": {"best": 1.09, "range": [0.95, 1.20]},
                "very_likely_2081_2100": {"SSP1-1.9": [1.0, 1.8], "SSP2-4.5": [2.1, 3.5], "SSP5-8.5": [3.3, 5.7]},
            }})

    def build_layers(self) -> list[dict]:
        try:
            layers = gibs.build_layers(self.f)
        except FetchError as e:
            log.error("GIBS capabilities unavailable: %s", e)
            layers = []
        write_json(self.out / "layers.json", {"generated": TODAY.isoformat(), "layers": layers})
        return layers

    def build_cross_checks(self) -> None:
        g = self.world.get("gistemp", {})
        era5 = self.world.get("temperature_anomaly", {})
        if g and era5:
            self.cross_checks.append(cross_source_consistency("NASA GISTEMP vs Copernicus ERA5 global annual anomaly (after baseline offset)", g, era5, 0.12))
        a, b = self.world.get("co2_mlo", {}), self.world.get("co2_global", {})
        if a and b:
            self.cross_checks.append(cross_source_consistency("NOAA Mauna Loa vs NOAA global marine CO₂ annual mean", a, b, 1.0))

    def build_facts(self) -> None:
        """Computed facts for the assistant's retrieval index. Every fact carries its source id."""
        def load(name):
            p = self.out / "series" / f"{name}.json"
            return json.loads(p.read_text()) if p.exists() else None
        for name, label in (("co2_mlo", "Atmospheric CO₂ at Mauna Loa"), ("ch4_global", "Global atmospheric methane"),
                            ("n2o_global", "Global atmospheric nitrous oxide"), ("gistemp_global", "Global surface temperature anomaly (NASA GISTEMP, vs 1951–1980)"),
                            ("noaa_ocean", "Global ocean surface temperature anomaly (NOAA, vs 1901–2000)"),
                            ("sea_ice_arctic", "Arctic September sea-ice extent"), ("sea_level", "Global mean sea level"),
                            ("ocean_ph", "Surface seawater pH at Station ALOHA")):
            d = load(name)
            if not d or not d.get("summary"):
                continue
            sm = d["summary"]
            tr = sm.get("trend")
            txt = (f"{label}: latest value {sm['latest']['v']} {d['unit']} ({sm['latest']['t']}); "
                   f"first value in record {sm['first']['v']} {d['unit']} ({sm['first']['t']}).")
            if tr:
                txt += (f" Linear trend over {tr['window']}: {tr['per_decade']:+.4g} {d['unit']} per decade "
                        f"(95% CI {tr['ci95_per_decade'][0]:+.4g} to {tr['ci95_per_decade'][1]:+.4g}).")
            self.facts.append({"id": f"fact_{name}", "source": d["source"], "title": label, "text": txt, "type": "computed"})

    def write_catalog(self, layers: list[dict], started: float) -> None:
        for s in SOURCES:
            s.validation = self.validation.get(s.id, {"status": "not_run", "checks": []})
        catalog = {
            "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "build_seconds": round(time.time() - started, 1),
            "sources": [s.to_dict() for s in SOURCES],
            "live_sources": LIVE_SOURCES,
            "layers": [{k: l.get(k) for k in ("id", "title", "gibs_id", "status", "domain", "kind", "time", "error", "provider")} for l in layers],
            "cross_checks": self.cross_checks,
            "fetch_failures": self.f.failures,
        }
        write_json(self.out / "catalog.json", catalog)
        write_json(self.out / "validation-report.json", {
            "generated_at": catalog["generated_at"],
            "summary": {st: sum(1 for s in SOURCES if s.validation.get("status") == st) for st in ("passed", "warnings", "failed", "not_run")},
            "sources": {s.id: s.validation for s in SOURCES}, "cross_checks": self.cross_checks})
        write_json(self.out / "facts.json", self.facts)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[2] / "public" / "data"))
    ap.add_argument("--cache", default=str(Path(__file__).resolve().parents[1] / ".cache"))
    ap.add_argument("--ttl-hours", type=float, default=12)
    args = ap.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    started = time.time()
    out = Path(args.out)
    b = Builder(out, Fetcher(Path(args.cache), ttl_seconds=int(args.ttl_hours * 3600)))
    b.build_geo()
    b.build_global()
    b.build_countries()
    b.build_projections()
    layers = b.build_layers()
    b.build_cross_checks()
    b.build_facts()
    b.write_catalog(layers, started)
    ok = sum(1 for s in SOURCES if s.status in ("operational", "historical_snapshot"))
    log.info("built %d/%d sources, %d layers operational, %d fetch failures", ok, len(SOURCES),
             sum(1 for l in layers if l.get("status") == "operational"), len(b.f.failures))
    return 0


if __name__ == "__main__":
    sys.exit(main())
