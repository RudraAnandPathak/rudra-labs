"""Time-series statistics used to produce headline summaries.

The interactive analysis in the browser uses the TypeScript equivalent
(src/lib/timeseries.ts); pipeline tests check both agree on reference data.
"""
from __future__ import annotations

import math


def ols_trend(xs: list[float], ys: list[float]) -> dict:
    """Ordinary least squares slope with standard error, 95 % CI and two-sided p-value.
    Uses a lag-1 autocorrelation adjustment of the effective sample size
    (Santer et al. 2000), because climate series are serially correlated."""
    n = len(xs)
    if n < 3:
        raise ValueError("need at least 3 points")
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    if sxx == 0:
        raise ValueError("x values are constant")
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx
    intercept = my - slope * mx
    resid = [y - (intercept + slope * x) for x, y in zip(xs, ys)]
    r1 = _lag1(resid)
    neff = n * (1 - r1) / (1 + r1) if r1 > 0 else n
    neff = max(min(neff, n), 3)
    s2 = sum(e * e for e in resid) / (neff - 2)
    se = math.sqrt(s2 / sxx) if s2 > 0 else 0.0
    t = slope / se if se > 0 else float("inf")
    df = max(neff - 2, 1)
    p = 2 * (1 - _t_cdf(abs(t), df)) if se > 0 else 0.0
    tcrit = _t_ppf975(df)
    ss_tot = sum((y - my) ** 2 for y in ys)
    r2 = 1 - sum(e * e for e in resid) / ss_tot if ss_tot else 0.0
    return {"slope": slope, "intercept": intercept, "se": se, "ci95": [slope - tcrit * se, slope + tcrit * se],
            "p_value": p, "r2": r2, "n": n, "n_eff": round(neff, 1), "lag1_autocorr": r1}


def moving_average(ys: list[float | None], window: int) -> list[float | None]:
    out: list[float | None] = []
    half = window // 2
    for i in range(len(ys)):
        lo, hi = i - half, i - half + window
        if lo < 0 or hi > len(ys):
            out.append(None)
            continue
        seg = [v for v in ys[lo:hi] if v is not None]
        out.append(sum(seg) / len(seg) if len(seg) == window else None)
    return out


def anomaly(values: dict[int, float], base_start: int, base_end: int) -> dict[int, float]:
    base = [v for y, v in values.items() if base_start <= y <= base_end]
    if not base:
        raise ValueError("baseline period has no data")
    m = sum(base) / len(base)
    return {y: v - m for y, v in values.items()}


def annual_mean(monthly: list[tuple[str, float]], min_months: int = 12) -> dict[int, float]:
    by: dict[int, list[float]] = {}
    for t, v in monthly:
        by.setdefault(int(str(t)[:4]), []).append(v)
    return {y: sum(v) / len(v) for y, v in by.items() if len(v) >= min_months}


def _lag1(e: list[float]) -> float:
    n = len(e)
    m = sum(e) / n
    den = sum((x - m) ** 2 for x in e)
    if den == 0:
        return 0.0
    return sum((e[i] - m) * (e[i - 1] - m) for i in range(1, n)) / den


def _t_cdf(t: float, df: float) -> float:
    x = df / (df + t * t)
    return 1 - 0.5 * _betainc(df / 2, 0.5, x)


def _t_ppf975(df: float) -> float:
    lo, hi = 0.0, 50.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if _t_cdf(mid, df) < 0.975:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def _betainc(a: float, b: float, x: float) -> float:
    """Regularised incomplete beta function via continued fractions (Numerical Recipes)."""
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    lbeta = math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b)
    front = math.exp(math.log(x) * a + math.log(1 - x) * b + lbeta)
    if x < (a + 1) / (a + b + 2):
        return front * _cf(a, b, x) / a
    return 1 - front * _cf(b, a, 1 - x) / b


def _cf(a: float, b: float, x: float) -> float:
    tiny = 1e-30
    c, d = 1.0, 1 - (a + b) * x / (a + 1)
    d = 1 / (d if abs(d) > tiny else tiny)
    h = d
    for m in range(1, 300):
        m2 = 2 * m
        aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2))
        d = 1 + aa * d
        d = 1 / (d if abs(d) > tiny else tiny)
        c = 1 + aa / c
        c = c if abs(c) > tiny else tiny
        h *= d * c
        aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1))
        d = 1 + aa * d
        d = 1 / (d if abs(d) > tiny else tiny)
        c = 1 + aa / c
        c = c if abs(c) > tiny else tiny
        delta = d * c
        h *= delta
        if abs(delta - 1) < 1e-12:
            break
    return h
