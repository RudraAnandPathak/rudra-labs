"""Geospatial processing: boundary simplification, identifiers, centroids, aggregation."""
from __future__ import annotations

import json

from shapely.geometry import mapping, shape

from .normalize import valid_coordinate


def iso3_of(props: dict) -> str | None:
    """Natural Earth sets ISO_A3 = -99 for a few countries (France, Norway, Kosovo…);
    fall back to ISO_A3_EH then ADM0_A3."""
    for key in ("ISO_A3", "ISO_A3_EH", "ADM0_A3"):
        v = props.get(key)
        if isinstance(v, str) and len(v) == 3 and v != "-99":
            return v
    return None


def _round_coords(obj, nd: int):
    if isinstance(obj, (list, tuple)):
        if obj and isinstance(obj[0], (int, float)):
            return [round(obj[0], nd), round(obj[1], nd)]
        return [_round_coords(o, nd) for o in obj]
    return obj


def build_countries(raw_geojson: bytes, tolerance: float = 0.05, precision: int = 2) -> tuple[dict, list[dict]]:
    """Return (simplified FeatureCollection, country index list)."""
    src = json.loads(raw_geojson)
    feats, index = [], []
    for f in src["features"]:
        p = f["properties"]
        iso = iso3_of(p)
        if not iso or iso == "ATA":  # Antarctica is not a country; omitted from choropleths
            continue
        geom = shape(f["geometry"])
        if not geom.is_valid:
            geom = geom.buffer(0)
        simp = geom.simplify(tolerance, preserve_topology=True)
        rp = geom.representative_point()
        lon, lat = round(rp.x, 3), round(rp.y, 3)
        if not valid_coordinate(lat, lon):
            continue
        minx, miny, maxx, maxy = geom.bounds
        g = mapping(simp)
        g = {"type": g["type"], "coordinates": _round_coords(g["coordinates"], precision)}
        name = p.get("NAME") or p.get("ADMIN")
        props = {"iso3": iso, "name": name, "continent": p.get("CONTINENT"), "subregion": p.get("SUBREGION")}
        feats.append({"type": "Feature", "id": len(feats), "properties": props, "geometry": g})
        index.append({**props, "centroid": [lon, lat],
                      "bbox": [round(minx, 2), round(miny, 2), round(maxx, 2), round(maxy, 2)],
                      "pop_est": p.get("POP_EST")})
    return {"type": "FeatureCollection", "features": feats}, index


def aggregate_by_region(values: dict[str, float], index: list[dict], key: str = "continent",
                        method: str = "mean") -> dict[str, dict]:
    """Aggregate a per-country value to regions, reporting coverage so partial regions are visible.
    method: "sum" (totals such as hectares), "pop_weighted" (exposures such as PM2.5),
    or "mean" (unweighted mean of country values, e.g. shares and anomalies)."""
    weight = "pop_est" if method == "pop_weighted" else None
    groups: dict[str, list[tuple[float, float]]] = {}
    totals: dict[str, int] = {}
    for c in index:
        r = c.get(key) or "Unknown"
        totals[r] = totals.get(r, 0) + 1
        if c["iso3"] in values:
            w = float(c.get(weight) or 0) if weight else 1.0
            groups.setdefault(r, []).append((values[c["iso3"]], w if w > 0 else 1.0))
    out = {}
    for r, vs in groups.items():
        sw = sum(w for _, w in vs)
        val = sum(v for v, _ in vs) if method == "sum" else sum(v * w for v, w in vs) / sw
        out[r] = {"value": val, "method": method, "countries_with_data": len(vs), "countries_total": totals[r]}
    return out
