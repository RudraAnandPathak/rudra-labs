"""Normalisation helpers: units, identifiers, timestamps, coordinates, duplicates."""
from __future__ import annotations

import io
import math
import re
from typing import Iterable

import pandas as pd

# ISO3 codes used by OWID/World Bank for aggregates – excluded from country tables.
AGGREGATE_PREFIXES = ("OWID_",)
# Fill values used by NOAA GML and NSIDC files when parsed as numbers.
NUMERIC_SENTINELS = {-99.99, -99.9, -9999.0}


def is_country_code(code: object) -> bool:
    return isinstance(code, str) and bool(re.fullmatch(r"[A-Z]{3}", code)) and not code.startswith(AGGREGATE_PREFIXES)


def read_csv_skip_comments(raw: bytes) -> pd.DataFrame:
    text = raw.decode("utf-8", errors="replace")
    lines = [ln for ln in text.splitlines() if not ln.startswith("#")]
    return pd.read_csv(io.StringIO("\n".join(lines)), skipinitialspace=True)


def to_float(v: object) -> float | None:
    """Parse numbers, mapping missing-value sentinels to None."""
    if v is None:
        return None
    if isinstance(v, str):
        v = v.strip()
        if v in {"", "***", "****", "NA", "NaN", "nan", "-999", "-999.99", "-99.99"}:
            return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f) or f <= -999 or f in NUMERIC_SENTINELS:
        return None
    return f


def decimal_year(year: int, month: int) -> float:
    return round(year + (month - 0.5) / 12, 4)


def iso_month(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def valid_coordinate(lat: float, lon: float) -> bool:
    return -90 <= lat <= 90 and -180 <= lon <= 180


def dedupe_points(points: Iterable[tuple]) -> list[tuple]:
    """Remove duplicate timestamps keeping the last value; sort by time."""
    d: dict = {}
    for p in points:
        d[p[0]] = p
    return [d[k] for k in sorted(d)]


def round_sig(v: float | None, nd: int = 4) -> float | None:
    if v is None:
        return None
    return round(v, nd)


def kelvin_to_celsius(k: float) -> float:
    return k - 273.15


def kg_m2_to_mm(v: float) -> float:
    """1 kg/m² of water equals 1 mm depth."""
    return v


def time_to_decimal(t) -> float:
    """Convert a year, 'YYYY-MM', 'YYYY-MM-DD' or 'YYYY-Qn' timestamp to a decimal year (mid-period)."""
    if isinstance(t, (int, float)):
        return float(t)
    s = str(t)
    if "-Q" in s:
        y, q = s.split("-Q")
        return int(y) + (int(q) - 0.5) / 4
    if len(s) == 10:
        import datetime as _dt
        d = _dt.date.fromisoformat(s)
        return d.year + (d.timetuple().tm_yday - 0.5) / 365.25
    if len(s) == 7:
        return int(s[:4]) + (int(s[5:7]) - 0.5) / 12
    return float(s[:4])
