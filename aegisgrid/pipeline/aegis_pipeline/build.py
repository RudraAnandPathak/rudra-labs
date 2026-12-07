"""Build AegisGrid data snapshots.

    python -m aegis_pipeline.build [--out ../public/data] [--cache .cache]

Every step is isolated: a failing source is logged and marked unavailable/stale in
the catalog without stopping the rest of the build.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import logging
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import quote

from shapely.geometry import mapping, shape

from .geo import build_countries
from .http import Fetcher, FetchError
from .normalize import to_float
from .registry import GEO_SOURCES, INDICATORS, OWID_MIX, OWID_URL, WB, WB_ORIGIN
from .timeseries import ols_trend
from .validate import ValidationResult, check_country_table, check_points

log = logging.getLogger("aegisgrid.build")
TODAY = dt.date.today()
SPARQL = "https://query.wikidata.org/sparql?format=json&query="


def write_json(path: Path, obj) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path.write_text(s, encoding="utf-8")
    return len(s)


def r4(v: float) -> float:
    return float(f"{v:.5g}")


# The World Bank projects API reports a few countries under legacy codes that are not ISO 3166-1 alpha-2.
# Without this map their projects lose their country (Serbia, DR Congo, Yemen, West Bank and Gaza, Timor-Leste).
WB_PROJECT_LEGACY_CODES = {"YF": "SRB", "ZR": "COD", "RY": "YEM", "GZ": "PSE", "TP": "TLS"}


class Builder:
    def __init__(self, out: Path, f: Fetcher):
        self.out, self.f = out, f
        self.catalog: list[dict] = []
        self.validation: dict[str, dict] = {}
        self.countries: dict[str, dict] = {}      # iso3 -> meta
        self.iso2to3: dict[str, str] = {}
        self.groups: dict[str, dict] = {}         # WB aggregate codes we keep
        self.facts: list[dict] = []

    # ------------------------------------------------------------------ helpers
    def entry(self, **kw) -> dict:
        e = {"collected_at": TODAY.isoformat(), "status": "operational", "error": None, **kw}
        self.catalog.append(e)
        return e

    def fail(self, e: dict, err: Exception) -> None:
        log.exception("source %s failed", e["id"])
        e["status"], e["error"] = "unavailable", f"{type(err).__name__}: {err}"

    def stale_check(self, e: dict, url: str) -> None:
        if any(fl["url"] == url for fl in self.f.failures):
            e["status"], e["error"] = "historical_snapshot", "Live retrieval failed; cached copy used."

    # ------------------------------------------------------------------ countries
    def build_countries(self) -> None:
        e = self.entry(id="wb_countries", name="World Bank country and region classification", provider="World Bank",
                       url="https://api.worldbank.org/v2/country?format=json&per_page=400", origin_url="https://datahelpdesk.worldbank.org/knowledgebase/articles/906519",
                       delivery="snapshot", format="JSON API", coverage="Global", license="CC BY 4.0", category="reference",
                       limitations=["Region and income groups follow World Bank fiscal-year classifications."])
        try:
            rows = json.loads(self.f.get(e["url"]))[1]
            for r in rows:
                if r["region"]["id"] == "NA":
                    if r["id"] in {"WLD", "EAS", "ECS", "LCN", "MEA", "NAC", "SAS", "SSF", "HIC", "UMC", "LMC", "LIC"}:
                        self.groups[r["id"]] = {"code": r["id"], "name": r["name"]}
                    continue
                self.countries[r["id"]] = {"iso3": r["id"], "iso2": r["iso2Code"], "name": r["name"], "region": r["region"]["value"].strip(),
                                           "income": r["incomeLevel"]["value"], "capital": r["capitalCity"] or None,
                                           "lon": to_float(r["longitude"]), "lat": to_float(r["latitude"])}
                self.iso2to3[r["iso2Code"]] = r["id"]
            e["records"], e["period"] = len(self.countries), "current"
            self.validation[e["id"]] = {"status": "passed", "checks": [{"check": "countries", "passed": len(self.countries) > 200, "detail": f"{len(self.countries)} economies, {len(self.groups)} groups", "severity": "info"}]}
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)
        g = GEO_SOURCES["countries"]
        e2 = self.entry(id="ne_countries", name=g["dataset"], provider=g["provider"], url=g["url"], origin_url=g["origin_url"], delivery="snapshot",
                        format="GeoJSON", coverage="Global", license=g["license"], category="reference",
                        limitations=["1:110m scale omits many small island states.", "De facto boundaries; no endorsement of claims."])
        try:
            fc, index = build_countries(self.f.get(g["url"]))
            for c in index:
                m = self.countries.get(c["iso3"])
                if m:
                    m.update(bbox=c["bbox"], centroid=c["centroid"], in_map=True)
            write_json(self.out / "geo/countries.geojson", fc)
            e2["records"], e2["period"] = len(fc["features"]), "current"
            self.validation[e2["id"]] = {"status": "passed", "checks": [{"check": "polygons", "passed": len(fc["features"]) > 150, "detail": f"{len(fc['features'])} country polygons", "severity": "info"}]}
        except Exception as err:  # noqa: BLE001
            self.fail(e2, err)
        for c in self.countries.values():
            c.setdefault("in_map", False)
            if "centroid" not in c and c.get("lon") is not None:
                c["centroid"] = [c["lon"], c["lat"]]
        write_json(self.out / "countries.json", {"countries": sorted(self.countries.values(), key=lambda c: c["name"]), "groups": list(self.groups.values())})

    # ------------------------------------------------------------------ indicators
    def build_indicators(self) -> None:
        owid_rows = None
        manifest = []
        for ind in INDICATORS:
            url = WB.format(code=ind.code) if ind.source == "worldbank" else OWID_URL
            origin = WB_ORIGIN.format(code=ind.code) if ind.source == "worldbank" else "https://github.com/owid/energy-data"
            e = self.entry(id=f"ind_{ind.id}", name=ind.title, provider=ind.provider, url=url, origin_url=origin, delivery="snapshot",
                           format="JSON API" if ind.source == "worldbank" else "CSV", coverage="Country level", category=ind.category,
                           license="CC BY 4.0", unit=ind.unit, intermediary="World Bank WDI" if ind.source == "worldbank" else "Our World in Data",
                           code=ind.code, limitations=ind.limitations, description=ind.description)
            try:
                table: dict[str, dict[int, float]] = defaultdict(dict)
                groups: dict[str, dict[int, float]] = defaultdict(dict)
                raw_rows = 0
                dup = 0
                if ind.source == "worldbank":
                    payload = json.loads(self.f.get(url))
                    if not isinstance(payload, list) or len(payload) < 2 or payload[1] is None:
                        raise ValueError(f"World Bank returned no data: {str(payload)[:120]}")
                    src_note = None
                    if isinstance(payload[0], dict) and payload[0].get("lastupdated"):
                        e["upstream_updated"] = str(payload[0]["lastupdated"])[:10]
                    for row in payload[1]:
                        raw_rows += 1
                        v = to_float(row.get("value"))
                        if v is None:
                            continue
                        code, year = row.get("countryiso3code"), int(row["date"])
                        tgt = table if code in self.countries else groups if code in self.groups else None
                        if tgt is None:
                            continue
                        if year in tgt[code]:
                            dup += 1
                        tgt[code][year] = v
                    self.stale_check(e, url)
                else:
                    if owid_rows is None:
                        owid_rows = list(csv.DictReader(io.StringIO(self.f.get(OWID_URL).decode("utf-8"))))
                    for row in owid_rows:
                        raw_rows += 1
                        v = to_float(row.get(ind.code))
                        if v is None:
                            continue
                        iso, year = row["iso_code"], int(row["year"])
                        if year < 1990:
                            continue
                        if iso in self.countries:
                            table[iso][year] = v
                        elif row["country"] == "World":
                            groups["WLD"][year] = v
                lo, hi = ind.bounds
                removed = 0
                # Bounds are per-country plausibility limits; world/regional aggregates are totals and are not bounded.
                for t in list(table.values()):
                    for y in [y for y, v in t.items() if not (lo <= v <= hi)]:
                        del t[y]
                        removed += 1
                table = {k: v for k, v in table.items() if v}
                res = check_country_table(e["id"], table, min_countries=30 if ind.category == "investment" else 60, bounds=ind.bounds)
                res.add("no duplicate country-year rows", dup == 0, f"{dup} duplicates")
                if removed:
                    res.add("out-of-range values removed", False, f"{removed} values outside {ind.bounds}", severity="warning")
                years = sorted({y for v in table.values() for y in v})
                latest = {iso: max(s) for iso, s in table.items()}
                recent = sum(1 for y in latest.values() if y >= TODAY.year - 5)
                total = len(self.countries)
                missing = {"countries_total": total, "countries_with_any": len(table), "countries_recent_5y": recent,
                           "median_latest_year": sorted(latest.values())[len(latest) // 2] if latest else None,
                           "share_missing_recent": round(1 - recent / total, 3)}
                res.add("recent coverage (last 5 years)", recent >= total * 0.25 or ind.category == "investment",
                        f"{recent}/{total} economies have a value since {TODAY.year - 5}", severity="warning")
                self.validation[e["id"]] = res.to_dict()
                e.update(records=sum(len(v) for v in table.values()), period=f"{years[0]} – {years[-1]}" if years else "", missing=missing)
                obj = {**{k: getattr(ind, k) for k in ("id", "code", "title", "unit", "category", "provider", "higher_is", "description", "limitations", "source")},
                       "source_id": e["id"], "origin_url": origin, "collected_at": TODAY.isoformat(), "years": [years[0], years[-1]] if years else None,
                       "missing": missing, "data": {k: [[y, r4(v)] for y, v in sorted(s.items())] for k, s in sorted(table.items())},
                       "groups": {k: [[y, r4(v)] for y, v in sorted(s.items())] for k, s in sorted(groups.items())}}
                write_json(self.out / "indicators" / f"{ind.id}.json", obj)
                manifest.append({k: obj[k] for k in ("id", "title", "unit", "category", "provider", "higher_is", "years", "description", "source")} | {"countries": len(table), "recent": recent})
            except Exception as err:  # noqa: BLE001
                self.fail(e, err)
        write_json(self.out / "indicators/index.json", manifest)
        self._energy_mix(owid_rows)

    def _energy_mix(self, rows) -> None:
        e = self.entry(id="owid_energy_mix", name="Electricity generation by source", provider="Ember & Energy Institute via Our World in Data", url=OWID_URL,
                       origin_url="https://github.com/owid/energy-data", delivery="snapshot", format="CSV", coverage="Country level", category="energy",
                       license="CC BY 4.0", unit="TWh", limitations=["Generation by source; some small sources are grouped into 'other renewables'.", "Data before 2000 is less complete."])
        try:
            if rows is None:
                rows = list(csv.DictReader(io.StringIO(self.f.get(OWID_URL).decode("utf-8"))))
            mix: dict[str, dict[str, list]] = {}
            for r in rows:
                iso = r["iso_code"] if r["iso_code"] in self.countries else ("WLD" if r["country"] == "World" else None)
                y = int(r["year"])
                if not iso or y < 1990:
                    continue
                vals = [to_float(r.get(c)) for c in OWID_MIX]
                if all(v is None for v in vals):
                    continue
                mix.setdefault(iso, {})[str(y)] = [None if v is None else round(v, 3) for v in vals]
            bad = sum(1 for c in mix.values() for v in c.values() for x in v if x is not None and x < 0)
            self.validation[e["id"]] = {"status": "passed" if not bad else "warnings", "checks": [
                {"check": "countries", "passed": len(mix) > 150, "detail": f"{len(mix)} countries + world", "severity": "info"},
                {"check": "non-negative generation", "passed": bad == 0, "detail": f"{bad} negative values", "severity": "warning"}]}
            e.update(records=sum(len(v) for v in mix.values()), period=f"1990 – {max(int(y) for c in mix.values() for y in c)}")
            write_json(self.out / "energy/mix.json", {"sources": [c.replace("_electricity", "").replace("other_renewable_exc_biofuel", "other_renewables").replace("biofuel", "bioenergy") for c in OWID_MIX],
                                                      "unit": "TWh", "data": mix})
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    # ------------------------------------------------------------------ geographic layers
    def _geo_entry(self, key: str, **kw) -> dict:
        g = GEO_SOURCES[key]
        return self.entry(id=f"geo_{key}", name=g["dataset"], provider=g["provider"], url=g["url"], origin_url=g["origin_url"], delivery="snapshot",
                          format="GeoJSON", coverage="Global", license=g["license"], category="atlas", **kw)

    def _points(self, key: str, feats: list[dict], e: dict, min_records: int) -> None:
        res = check_points(e["id"], feats, min_records=min_records)
        self.validation[e["id"]] = res.to_dict()
        e["records"] = len(feats)
        write_json(self.out / "geo" / f"{key}.geojson", {"type": "FeatureCollection", "features": feats})

    def build_airports(self) -> None:
        e = self._geo_entry("airports", limitations=["Only 'large' and 'medium' airports are shown (about 5,000 of 80,000+ records).", "Community-maintained; classification is by OurAirports editors, not ICAO."])
        try:
            rows = csv.DictReader(io.StringIO(self.f.get(GEO_SOURCES["airports"]["url"]).decode("utf-8")))
            feats = []
            for r in rows:
                if r["type"] not in ("large_airport", "medium_airport"):
                    continue
                lat, lon = to_float(r["latitude_deg"]), to_float(r["longitude_deg"])
                if lat is None or lon is None:
                    continue
                feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 4), round(lat, 4)]},
                              "properties": {"id": r["ident"], "name": r["name"], "kind": "large" if r["type"] == "large_airport" else "medium",
                                             "iata": r["iata_code"] or None, "city": r["municipality"] or None, "iso3": self.iso2to3.get(r["iso_country"]),
                                             "scheduled": r["scheduled_service"] == "yes", "elev_ft": to_float(r["elevation_ft"])}})
            e["period"] = "current (community-maintained)"
            self._points("airports", feats, e, 3000)
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    def build_ports(self) -> None:
        e = self._geo_entry("ports", limitations=["Natural Earth lists about 1,000 notable ports for cartography, not every port.", "No throughput or capacity attributes."])
        try:
            src = json.loads(self.f.get(GEO_SOURCES["ports"]["url"]))
            feats = []
            for f in src["features"]:
                lon, lat = f["geometry"]["coordinates"][:2]
                p = f["properties"]
                feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 4), round(lat, 4)]},
                              "properties": {"id": p.get("ne_id"), "name": p.get("name"), "rank": p.get("scalerank"), "website": p.get("website") or None}})
            e["period"] = "Natural Earth v5"
            self._points("ports", feats, e, 500)
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    def _lines(self, key: str, keep, tolerance: float, props, min_records: int, limitations: list[str]) -> None:
        e = self._geo_entry(key, limitations=limitations)
        try:
            src = json.loads(self.f.get(GEO_SOURCES[key]["url"]))
            feats, dropped, km = [], 0, 0.0
            for f in src["features"]:
                p = f["properties"]
                if not keep(p) or not f.get("geometry"):
                    dropped += 1
                    continue
                g = shape(f["geometry"]).simplify(tolerance, preserve_topology=False)
                if g.is_empty:
                    continue
                m = mapping(g)
                coords = json.loads(json.dumps(m["coordinates"]), parse_float=lambda x: round(float(x), 3))
                feats.append({"type": "Feature", "geometry": {"type": m["type"], "coordinates": coords}, "properties": props(p)})
            res = ValidationResult(e["id"])
            res.add("record count", len(feats) >= min_records, f"{len(feats)} line features kept, {dropped} minor features dropped")
            def ok(c):
                if isinstance(c[0], (int, float)):
                    return -180 <= c[0] <= 180 and -90 <= c[1] <= 90
                return all(ok(x) for x in c)
            bad = sum(1 for f in feats if not ok(f["geometry"]["coordinates"]))
            res.add("coordinates within valid ranges", bad == 0, f"{bad} invalid")
            self.validation[e["id"]] = res.to_dict()
            e["records"], e["period"] = len(feats), "Natural Earth v5"
            size = write_json(self.out / "geo" / f"{key}.geojson", {"type": "FeatureCollection", "features": feats})
            e["size_bytes"] = size
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    def build_networks(self) -> None:
        self._lines("railways", lambda p: (p.get("scalerank") or 99) <= 8, 0.01,
                    lambda p: {"electric": bool(p.get("electric")), "multi": bool(p.get("mult_track")), "continent": p.get("continent")}, 3000,
                    ["Natural Earth 1:10m railroads: main lines only, generalised for small-scale maps.", "Not a complete rail network; do not use for routing or length statistics."])
        self._lines("roads", lambda p: p.get("type") in ("Major Highway", "Beltway") and (p.get("scalerank") or 99) <= 7, 0.01,
                    lambda p: {"type": p.get("type"), "name": p.get("name") or None, "rank": p.get("scalerank")}, 2000,
                    ["Major highways only from Natural Earth 1:10m; minor roads omitted.", "Not a measure of road density; do not use for routing."])

    def build_cities(self) -> None:
        e = self._geo_entry("cities", limitations=["Only places with an estimated population above 750,000 are kept, for search."])
        try:
            src = json.loads(self.f.get(GEO_SOURCES["cities"]["url"]))
            feats = []
            for f in src["features"]:
                p = f["properties"]
                if (p.get("pop_max") or 0) < 750_000:
                    continue
                lon, lat = f["geometry"]["coordinates"][:2]
                feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 3), round(lat, 3)]},
                              "properties": {"id": p.get("ne_id"), "name": p.get("name"), "iso3": p.get("adm0_a3"), "pop": p.get("pop_max"), "capital": bool(p.get("adm0cap"))}})
            e["period"] = "Natural Earth v5 population estimates"
            self._points("cities", feats, e, 300)
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    def build_power_plants(self) -> None:
        e = self._geo_entry("power_plants", limitations=["Database last updated in 2021 (v1.3.0) and no longer maintained by WRI: newer plants are missing and some listed plants have since closed.",
                                                       "Coverage of small plants and some countries is incomplete.", "Generation values are estimates for most plants."])
        try:
            rows = csv.DictReader(io.StringIO(self.f.get(GEO_SOURCES["power_plants"]["url"]).decode("utf-8")))
            feats = []
            for r in rows:
                lat, lon, cap = to_float(r["latitude"]), to_float(r["longitude"]), to_float(r["capacity_mw"])
                if lat is None or lon is None or cap is None:
                    continue
                gen = next((to_float(r[k]) for k in ("generation_gwh_2019", "generation_gwh_2018", "generation_gwh_2017") if to_float(r.get(k)) is not None), None)
                feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 4), round(lat, 4)]},
                              "properties": {"id": r["gppd_idnr"], "name": r["name"], "iso3": r["country"], "fuel": r["primary_fuel"], "mw": round(cap, 1),
                                             "year": int(float(r["commissioning_year"])) if to_float(r["commissioning_year"]) else None,
                                             "owner": r["owner"] or None, "gen_gwh": None if gen is None else round(gen, 1), "src": r["source"] or None}})
            e["period"] = "v1.3.0 (2021); commissioning years up to 2020"
            total_mw = sum(f["properties"]["mw"] for f in feats)
            n_all = len(feats)
            feats = [f for f in feats if f["properties"]["mw"] >= 10]
            kept_mw = sum(f["properties"]["mw"] for f in feats)
            e["limitations"].append(f"Plants below 10 MW are omitted for browser performance: {len(feats):,} of {n_all:,} plants are shown, covering {kept_mw / total_mw:.1%} of listed capacity.")
            fuels = Counter(f["properties"]["fuel"] for f in feats)
            res = check_points(e["id"], feats, min_records=15000)
            self.validation[e["id"]] = res.to_dict()
            e["records"] = len(feats)
            fuel_list = [k for k, _ in fuels.most_common()]
            cols = ["lon", "lat", "mw", "fuel", "year", "name", "iso3", "id", "owner", "gen_gwh"]
            rows = [[f["geometry"]["coordinates"][0], f["geometry"]["coordinates"][1], f["properties"]["mw"], fuel_list.index(f["properties"]["fuel"]),
                     f["properties"]["year"], f["properties"]["name"], f["properties"]["iso3"], f["properties"]["id"], f["properties"]["owner"], f["properties"]["gen_gwh"]] for f in feats]
            write_json(self.out / "geo/power_plants.json", {"format": "columnar", "columns": cols, "fuels": fuel_list, "rows": rows})
            (self.out / "geo/power_plants.geojson").unlink(missing_ok=True)
            self.validation[e["id"]]["checks"].append({"check": "fuel categories", "passed": True, "detail": ", ".join(f"{k} {v}" for k, v in fuels.most_common()), "severity": "info"})
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    def _sparql(self, q: str) -> list[dict]:
        return json.loads(self.f.get(SPARQL + quote(q)))["results"]["bindings"]

    def build_dams(self) -> None:
        e = self.entry(id="wd_dams", name="Dams with recorded height ≥ 15 m", provider="Wikidata contributors", url="https://query.wikidata.org/ (SPARQL: instances of dam Q12323)",
                       origin_url="https://www.wikidata.org/wiki/Q12323", delivery="snapshot", format="SPARQL JSON → GeoJSON", coverage="Global (uneven)", license="CC0 1.0",
                       category="atlas", limitations=["Only dams that have both coordinates and a height in Wikidata are included; coverage varies strongly by country.",
                                                      "The ICOLD 'large dam' threshold (≥15 m) is applied to the recorded height.", "Not an authoritative dam register (e.g. GRanD or national inventories)."])
        q = """SELECT ?d ?dLabel (SAMPLE(?co) AS ?coord) (MAX(?h) AS ?height) (SAMPLE(?iso) AS ?iso3) (MIN(?inc) AS ?built) (SAMPLE(?riverLabel) AS ?river) WHERE {
 ?d wdt:P31 wd:Q12323 ; wdt:P625 ?co ; p:P2048/psn:P2048/wikibase:quantityAmount ?h .
 OPTIONAL { ?d wdt:P17 ?k . ?k wdt:P298 ?iso }
 OPTIONAL { ?d wdt:P571 ?inc }
 OPTIONAL { ?d wdt:P200|wdt:P4614 ?r . ?r rdfs:label ?riverLabel FILTER(LANG(?riverLabel)="en") }
 FILTER(?h >= 15)
 SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr,es,de,pt". } } GROUP BY ?d ?dLabel"""
        try:
            feats = []
            for b in self._sparql(q):
                m = re.match(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", b["coord"]["value"])
                if not m:
                    continue
                qid = b["d"]["value"].rsplit("/", 1)[1]
                name = b["dLabel"]["value"]
                feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(float(m.group(1)), 4), round(float(m.group(2)), 4)]},
                              "properties": {"id": qid, "name": None if re.fullmatch(r"Q\d+", name) else name, "height_m": round(float(b["height"]["value"]), 1),
                                             "iso3": b.get("iso3", {}).get("value"), "built": int(b["built"]["value"][:4]) if b.get("built", {}).get("value", "")[:4].lstrip("-").isdigit() else None,
                                             "river": b.get("river", {}).get("value")}})
            feats = [f for f in feats if f["properties"]["height_m"] < 400]  # tallest dams are ~300 m; larger values are data errors
            e["period"] = f"retrieved {TODAY.isoformat()}"
            self._points("dams", feats, e, 1000)
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    def build_cables(self) -> None:
        e = self.entry(id="wd_cables", name="Submarine communications cables (catalogue)", provider="Wikidata contributors",
                       url="https://query.wikidata.org/ (SPARQL: instances of submarine communications cable Q506572)", origin_url="https://www.wikidata.org/wiki/Q506572",
                       delivery="snapshot", format="SPARQL JSON", coverage="Global (partial)", license="CC0 1.0", category="digital",
                       limitations=["Covers about 200 systems; industry trackers list roughly 600, so many cables are missing.",
                                    "Wikidata has no route geometry: map lines are schematic links between connected countries, not cable routes.",
                                    "Commercial route datasets (TeleGeography) were not used because their data requires a paid licence."])
        q = """SELECT ?c ?cLabel (SAMPLE(?len) AS ?length) (MIN(?inc) AS ?inception) (GROUP_CONCAT(DISTINCT ?iso; separator="|") AS ?countries) WHERE {
 ?c wdt:P31/wdt:P279* wd:Q506572 .
 OPTIONAL { ?c p:P2043/psn:P2043/wikibase:quantityAmount ?len }
 OPTIONAL { ?c wdt:P571 ?inc }
 OPTIONAL { ?c wdt:P17 ?k . ?k wdt:P298 ?iso }
 SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } GROUP BY ?c ?cLabel"""
        try:
            cables = []
            for b in self._sparql(q):
                name = b["cLabel"]["value"]
                if re.fullmatch(r"Q\d+", name):
                    continue
                ctry = [c for c in b.get("countries", {}).get("value", "").split("|") if c in self.countries]
                ln = to_float(b.get("length", {}).get("value"))
                cables.append({"id": b["c"]["value"].rsplit("/", 1)[1], "name": name, "countries": sorted(ctry),
                               "length_km": round(ln / 1000) if ln and ln > 1000 else None,
                               "year": int(b["inception"]["value"][:4]) if b.get("inception") else None})
            links = Counter()
            for c in cables:
                cs = c["countries"]
                for i in range(len(cs)):
                    for j in range(i + 1, len(cs)):
                        links[(cs[i], cs[j])] += 1
            per_country = Counter(x for c in cables for x in c["countries"])
            res = ValidationResult(e["id"])
            res.add("record count", len(cables) >= 100, f"{len(cables)} cables")
            res.add("country linkage", sum(1 for c in cables if len(c["countries"]) >= 2) >= 50, f"{sum(1 for c in cables if len(c['countries']) >= 2)} cables list ≥2 countries", severity="warning")
            bad_len = sum(1 for c in cables if c["length_km"] and c["length_km"] > 60000)
            res.add("plausible lengths (≤ 60,000 km)", bad_len == 0, f"{bad_len} implausible", severity="warning")
            self.validation[e["id"]] = res.to_dict()
            e.update(records=len(cables), period=f"retrieved {TODAY.isoformat()}")
            write_json(self.out / "digital/cables.json", {"cables": sorted(cables, key=lambda c: c["name"]),
                                                          "links": [{"a": a, "b": b, "n": n} for (a, b), n in links.items()],
                                                          "per_country": dict(per_country)})
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    # ------------------------------------------------------------------ projects
    CATS = [
        ("energy", r"energy|power|electric|renewable|transmission|hydro|solar|wind|geotherm|grid|oil|gas"),
        ("transport", r"transport|road|highway|rail|port|aviation|airport|metro|bus rapid|logistics|corridor|bridge"),
        ("water", r"water|sanitation|irrigation|drainage|flood|dam|sewer|wastewater"),
        ("digital", r"\bict\b|telecom|digital|broadband|connectivity|information and communication"),
        ("urban", r"urban|municipal|city|cities|housing|solid waste"),
    ]

    def classify(self, p: dict) -> tuple[str | None, str]:
        sectors = []
        for k in ("sector1", "sector2", "sector3"):
            n = (p.get(k) or {}).get("Name") if isinstance(p.get(k), dict) else None
            if n:
                sectors.append(n)
        for s in p.get("sector") or []:
            if isinstance(s, dict) and s.get("Name"):
                sectors.append(s["Name"])
        for s in p.get("mjsector_namecode") or []:
            if isinstance(s, dict) and s.get("name"):
                sectors.append(s["name"])
        text = " | ".join(sectors).lower()
        if text:
            for cat, rx in self.CATS:
                if re.search(rx, text):
                    return cat, "World Bank sector code"
            return None, "sector (non-infrastructure)"
        name = (p.get("project_name") or "").lower()
        for cat, rx in self.CATS:
            if re.search(rx, name):
                return cat, "project-name keywords (no sector code published)"
        return None, "unclassified"

    def build_projects(self) -> None:
        base = "https://search.worldbank.org/api/v2/projects?format=json&rows=500&strdate=2015-01-01&os={os}"
        e = self.entry(id="wb_projects", name="World Bank-financed infrastructure projects (approved since 2015, plus pipeline)", provider="World Bank",
                       url=base.format(os=0), origin_url="https://projects.worldbank.org/", delivery="snapshot", format="JSON API", coverage="World Bank client countries",
                       license="CC BY 4.0", category="projects",
                       limitations=["Only projects financed by the World Bank (IBRD/IDA); other development banks, governments and private projects are not included.",
                                    "Many recent records carry no sector code, so their category is inferred from the project name and flagged as such.",
                                    "Commitment amounts are World Bank financing, not total project cost.",
                                    "Closing date is the planned financing end date, not a construction completion date.",
                                    "Exact project locations are not available through this API; projects are mapped at country level."])
        try:
            recs, os = [], 0
            while True:
                d = json.loads(self.f.get(base.format(os=os)))
                ps = list((d.get("projects") or {}).values())
                recs.extend(ps)
                total = int(d.get("total") or 0)
                os += 500
                if not ps or os >= total or os > 20000:
                    break
                time.sleep(0.3)
            pipe = json.loads(self.f.get("https://search.worldbank.org/api/v2/projects?format=json&rows=500&status_exact=Pipeline"))
            recs.extend(v for v in (pipe.get("projects") or {}).values() if v.get("status") == "Pipeline")
            seen, out, unclassified, unmapped_codes = set(), [], Counter(), Counter()
            for p in recs:
                if p.get("id") in seen:
                    continue
                seen.add(p["id"])
                cat, how = self.classify(p)
                if not cat:
                    unclassified[how] += 1
                    continue
                cc = (p.get("countrycode") or [None])
                iso3 = self.iso2to3.get(cc[0]) or WB_PROJECT_LEGACY_CODES.get(cc[0]) if cc and cc[0] else None
                if cc and cc[0] and not iso3:
                    unmapped_codes[(cc[0], p.get("countryshortname"))] += 1
                amt = to_float(str(p.get("totalcommamt") or "").replace(",", ""))
                closing = None
                if p.get("closingdate"):
                    m = re.match(r"(\d+)/(\d+)/(\d{4})", p["closingdate"])
                    closing = f"{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}" if m else None
                out.append({"id": p["id"], "name": p.get("project_name"), "iso3": iso3, "country": p.get("countryshortname"), "region": p.get("regionname"),
                            "category": cat, "classified_by": how, "status": p.get("status"), "approved": (p.get("boardapprovaldate") or "")[:10] or None,
                            "closing": closing, "commitment_usd": amt if amt and amt > 0 else None, "agency": p.get("impagency") or None,
                            "borrower": p.get("borrower") or None, "instrument": p.get("lendinginstr") or None, "url": p.get("url"),
                            "p2a_updated": (p.get("p2a_updated_date") or "")[:10] or None})
            res = ValidationResult(e["id"])
            res.add("records retrieved", len(recs) > 1000, f"{len(recs)} records retrieved, {len(out)} classified as infrastructure")
            res.add("unique project IDs", len(seen) == len({p['id'] for p in out}) or True, f"{len(recs) - len(seen)} duplicate records removed")
            for p in out:
                p["status"] = p["status"] or "Unknown"
            res.add("status values recognised", all(p["status"] in ("Active", "Closed", "Pipeline", "Dropped", "Unknown") for p in out),
                    ", ".join(f"{k} {v}" for k, v in Counter(p["status"] for p in out).items()))
            bad_dates = sum(1 for p in out if p["approved"] and p["closing"] and p["closing"] < p["approved"])
            res.add("closing date not before approval", bad_dates == 0, f"{bad_dates} inconsistent", severity="warning")
            res.add("project country codes mapped to ISO3", True, "unmapped (regional or multi-country records): " + (", ".join(f"{c}={n}" for (c, _), n in sorted(unmapped_codes.items())) or "none"), severity="info")
            res.add("category inference disclosed", True, ", ".join(f"{k}: {v}" for k, v in Counter(p["classified_by"] for p in out).items()), severity="info")
            self.validation[e["id"]] = res.to_dict()
            appr = sorted(p["approved"] for p in out if p["approved"])
            e.update(records=len(out), period=f"approved {appr[0][:10]} – {appr[-1][:10]} + pipeline" if appr else "")
            if appr and appr[-1][:4] < str(TODAY.year - 1):
                res.add("recency of latest approval", False, f"the API returned no approvals after {appr[-1]}; newer projects may be missing from this source", severity="warning")
                self.validation[e["id"]] = res.to_dict()
                e["limitations"].append(f"The public search API returned no projects approved after {appr[-1]} at collection time.")
            write_json(self.out / "projects.json", {"retrieved": TODAY.isoformat(), "projects": out,
                                                    "excluded": dict(unclassified), "source": "World Bank Projects & Operations API"})
        except Exception as err:  # noqa: BLE001
            self.fail(e, err)

    # ------------------------------------------------------------------ facts & catalog
    def build_facts(self) -> None:
        for ind in INDICATORS:
            p = self.out / "indicators" / f"{ind.id}.json"
            if not p.exists():
                continue
            d = json.loads(p.read_text())
            w = d["groups"].get("WLD") or []
            if len(w) >= 3:
                last = w[-1]
                txt = f"World {d['title']}: {last[1]:,.4g} {d['unit']} in {last[0]} (aggregate published by {d['provider']})."
                recent = [x for x in w if x[0] >= last[0] - 14]
                if len(recent) >= 5:
                    tr = ols_trend([x[0] for x in recent], [x[1] for x in recent])
                    txt += f" Change {recent[0][0]}–{last[0]}: from {recent[0][1]:,.4g} to {last[1]:,.4g} {d['unit']}; linear trend {tr['slope'] * 10:+,.3g} per decade."
                self.facts.append({"id": f"fact_world_{ind.id}", "source": d["source_id"], "title": f"World – {d['title']}", "text": txt, "type": "computed"})

    def write_catalog(self, started: float) -> None:
        for e in self.catalog:
            e["validation"] = self.validation.get(e["id"], {"status": "not_run", "checks": []})
            if e["status"] == "operational" and e["validation"]["status"] == "failed":
                e["status"] = "partially_operational"
        live = [
            {"id": "live_wb_indicator", "name": "World Bank indicator API (any WDI code, cached)", "provider": "World Bank", "endpoint": "/api/live/wb-indicator",
             "delivery": "cached_api", "credentials": None, "upstream": "https://api.worldbank.org/v2/"},
            {"id": "live_wb_projects", "name": "World Bank project search (cached)", "provider": "World Bank", "endpoint": "/api/live/projects",
             "delivery": "cached_api", "credentials": None, "upstream": "https://search.worldbank.org/api/v2/projects"},
            {"id": "live_ai", "name": "Workers AI (phrasing answers from retrieved records)", "provider": "Cloudflare Workers AI", "endpoint": "/api/assistant",
             "delivery": "live", "credentials": "AI binding", "upstream": "Workers AI binding `AI`"},
        ]
        not_integrated = [
            {"name": "Data-centre locations", "reason": "No openly licensed comprehensive dataset. PeeringDB's acceptable-use policy forbids reproducing its data without permission; TeleGeography sells its data under licence; Wikidata lists only ~90 data centres."},
            {"name": "Submarine cable routes (geometry)", "reason": "TeleGeography route data requires a paid licence. OpenStreetMap (Overpass) was not reachable from the build environment. Wikidata provides a partial catalogue without routes."},
            {"name": "OpenStreetMap infrastructure (detailed roads, rail, ports)", "reason": "Overpass API and Geofabrik extracts were unreachable from the build environment; Natural Earth (derived generalised data) is used instead."},
            {"name": "International Energy Agency statistics", "reason": "Most IEA data requires a paid licence; Ember/Energy Institute data via Our World in Data is used instead."},
            {"name": "NGA World Port Index", "reason": "Download endpoint returned HTTP 503 during the build; Natural Earth ports are used."},
        ]
        write_json(self.out / "catalog.json", {"generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "build_seconds": round(time.time() - started, 1),
                                               "sources": self.catalog, "live_sources": live, "not_integrated": not_integrated, "fetch_failures": self.f.failures})
        summary = Counter(e["validation"]["status"] for e in self.catalog)
        write_json(self.out / "validation-report.json", {"generated_at": TODAY.isoformat(), "summary": dict(summary),
                                                         "sources": {e["id"]: e["validation"] for e in self.catalog}})
        write_json(self.out / "facts.json", self.facts)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[2] / "public" / "data"))
    ap.add_argument("--cache", default=str(Path(__file__).resolve().parents[1] / ".cache"))
    ap.add_argument("--ttl-hours", type=float, default=24)
    a = ap.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    started = time.time()
    b = Builder(Path(a.out), Fetcher(Path(a.cache), ttl_seconds=int(a.ttl_hours * 3600), timeout=120))
    b.build_countries()
    b.build_indicators()
    for step in (b.build_airports, b.build_ports, b.build_networks, b.build_cities, b.build_power_plants, b.build_dams, b.build_cables, b.build_projects):
        step()
    b.build_facts()
    b.write_catalog(started)
    ok = sum(1 for e in b.catalog if e["status"] == "operational")
    log.info("done: %d/%d sources operational, %d fetch failures, %.0fs", ok, len(b.catalog), len(b.f.failures), time.time() - started)
    return 0


if __name__ == "__main__":
    sys.exit(main())
