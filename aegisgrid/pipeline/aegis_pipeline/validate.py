"""Validation rules: schema, plausibility, dates, completeness and consistency."""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, field

# Physically plausible bounds per unit family. Values outside are flagged and dropped.
PLAUSIBLE = {
    "gistemp_global": (-2.0, 3.0), "gistemp_zonal": (-6.0, 6.0),
    "noaa_land": (-4.0, 4.0), "noaa_ocean": (-2.0, 2.5),
    "co2_mlo": (300, 500), "co2_global": (300, 500), "ch4_global": (1500, 2200), "n2o_global": (290, 360),
    "sea_level": (-300, 200), "sea_ice_arctic": (0, 10), "ocean_ph": (7.8, 8.3),
    "country_temperature": (-8, 8), "country_precipitation": (0, 8000),
    "country_pm25": (0, 300), "country_forest_share": (0, 100), "country_tree_loss": (0, 2e7),
    "country_tree_loss_fire": (0, 2e7), "country_burnt_area": (0, 2e8),
    "country_water_stress": (0, 10000), "country_freshwater": (0, 2e6),
    "cmip6_projections": (-2, 12), "country_land_area": (0, 2e7), "disasters": (0, 2000),
}


@dataclass
class ValidationResult:
    source_id: str
    checks: list[dict] = field(default_factory=list)

    def add(self, name: str, ok: bool, detail: str = "", severity: str = "error") -> None:
        self.checks.append({"check": name, "passed": bool(ok), "detail": detail, "severity": "info" if ok else severity})

    @property
    def status(self) -> str:
        if any(not c["passed"] and c["severity"] == "error" for c in self.checks):
            return "failed"
        if any(not c["passed"] for c in self.checks):
            return "warnings"
        return "passed"

    def to_dict(self) -> dict:
        return {"status": self.status, "checks": self.checks}


def check_series(source_id: str, points: list[tuple], *, min_records: int = 10,
                 max_age_days: int | None = None, time_is_year: bool = False) -> tuple[list[tuple], ValidationResult]:
    """Validate a [(t, value), ...] series. Returns cleaned points and the result."""
    res = ValidationResult(source_id)
    res.add("schema: (time, value) pairs", all(len(p) >= 2 for p in points), f"{len(points)} rows")
    lo, hi = PLAUSIBLE.get(source_id, (float("-inf"), float("inf")))
    bad = [p for p in points if p[1] is None or not (lo <= p[1] <= hi)]
    clean = [p for p in points if p[1] is not None and lo <= p[1] <= hi]
    res.add("plausible value range", not bad, f"{len(bad)} value(s) outside [{lo}, {hi}] removed" if bad else f"all within [{lo}, {hi}]",
            severity="warning")
    raw_times = [p[0] for p in points]
    dups = len(raw_times) - len(set(raw_times))
    res.add("no duplicate timestamps", dups == 0, f"{dups} duplicates (last value kept)")
    if dups:
        last = {p[0]: p for p in clean}
        clean = sorted(last.values(), key=lambda p: str(p[0]) if not isinstance(p[0], int) else p[0])
    times = [p[0] for p in clean]
    res.add("chronological order", times == sorted(times), "")
    res.add("sufficient records", len(clean) >= min_records, f"{len(clean)} records (min {min_records})")
    if max_age_days and clean:
        last = clean[-1][0]
        last_date = _to_date(last, time_is_year)
        age = (dt.date.today() - last_date).days if last_date else None
        res.add("observation recency", age is not None and age <= max_age_days,
                f"latest observation {last} ({age} days old, limit {max_age_days})", severity="warning")
    if clean and not time_is_year:
        future = [p for p in clean if (_to_date(p[0], False) or dt.date.min) > dt.date.today()]
        res.add("no future-dated observations", not future, f"{len(future)} future rows")
    return clean, res


def check_country_table(source_id: str, table: dict[str, dict[int, float]], *, min_countries: int = 50, bounds: tuple[float, float] | None = None) -> ValidationResult:
    res = ValidationResult(source_id)
    res.add("country coverage", len(table) >= min_countries, f"{len(table)} countries (min {min_countries})")
    lo, hi = bounds or PLAUSIBLE.get(source_id, (float("-inf"), float("inf")))
    bad = sum(1 for s in table.values() for v in s.values() if not (lo <= v <= hi))
    res.add("plausible value range", bad == 0, f"{bad} implausible values removed" if bad else f"all within [{lo}, {hi}]", severity="warning")
    this_year = dt.date.today().year
    future = sum(1 for s in table.values() for y in s if y > this_year)
    res.add("no future years", future == 0, f"{future} future-year values")
    gaps = sum(1 for s in table.values() if s and (max(s) - min(s) + 1) > len(s))
    res.add("temporal completeness", gaps < len(table) * 0.5, f"{gaps} countries have gaps in their series", severity="warning")
    return res


def cross_source_consistency(name: str, a: dict[int, float], b: dict[int, float], max_corr_gap: float = 0.15) -> dict:
    """Compare two independent series over overlapping years (e.g. NASA vs NOAA).
    Absolute offsets are expected (different baselines), so compare after removing the
    mean offset and report the RMS residual plus correlation."""
    years = sorted(set(a) & set(b))
    if len(years) < 10:
        return {"check": name, "passed": False, "detail": "insufficient overlap", "severity": "warning"}
    xa = [a[y] for y in years]
    xb = [b[y] for y in years]
    off = sum(x - y for x, y in zip(xa, xb)) / len(years)
    rms = (sum((x - y - off) ** 2 for x, y in zip(xa, xb)) / len(years)) ** 0.5
    ma, mb = sum(xa) / len(xa), sum(xb) / len(xb)
    cov = sum((x - ma) * (y - mb) for x, y in zip(xa, xb))
    va = sum((x - ma) ** 2 for x in xa) ** 0.5
    vb = sum((y - mb) ** 2 for y in xb) ** 0.5
    corr = cov / (va * vb) if va and vb else 0
    ok = rms <= max_corr_gap and corr > 0.9
    return {"check": name, "passed": ok, "severity": "info" if ok else "warning",
            "detail": f"{len(years)} overlapping years; mean offset {off:+.3f}; RMS residual {rms:.3f}; r={corr:.3f}"}


def _to_date(t, time_is_year: bool) -> dt.date | None:
    try:
        if time_is_year or isinstance(t, int):
            return dt.date(int(t), 12, 31)
        s = str(t)
        if len(s) == 7:
            y, m = s.split("-")
            return dt.date(int(y), int(m), 28)
        if len(s) == 10:
            return dt.date.fromisoformat(s)
        if "-Q" in s:
            y, q = s.split("-Q")
            return dt.date(int(y), int(q) * 3, 28)
    except ValueError:
        return None
    return None


def check_points(source_id: str, feats: list[dict], *, min_records: int = 50, id_key: str = "id") -> ValidationResult:
    """Geographic validation for point layers: coordinates in range, not (0,0) null-island, duplicates, required fields."""
    res = ValidationResult(source_id)
    res.add("record count", len(feats) >= min_records, f"{len(feats)} features (min {min_records})")
    bad = [f for f in feats if not (-90 <= f["geometry"]["coordinates"][1] <= 90 and -180 <= f["geometry"]["coordinates"][0] <= 180)]
    res.add("coordinates within valid ranges", not bad, f"{len(bad)} invalid")
    null_island = [f for f in feats if abs(f["geometry"]["coordinates"][0]) < 1e-6 and abs(f["geometry"]["coordinates"][1]) < 1e-6]
    res.add("no null-island (0,0) coordinates", not null_island, f"{len(null_island)} at 0,0", severity="warning")
    ids = [f["properties"].get(id_key) for f in feats]
    dups = len(ids) - len(set(ids))
    res.add("no duplicate identifiers", dups == 0, f"{dups} duplicates")
    unnamed = sum(1 for f in feats if not f["properties"].get("name"))
    res.add("features have names", unnamed <= len(feats) * 0.05, f"{unnamed} unnamed", severity="warning")
    return res
