"""Polite, cached HTTP client. Every response is cached on disk so reruns do not hit the providers again."""
from __future__ import annotations
import hashlib, json, os, time, datetime as dt
from pathlib import Path
import requests

CACHE_DIR = Path(os.environ.get("NS_CACHE", Path(__file__).resolve().parents[1] / ".cache"))
UA = "NeuroScope/1.0 (Rudra Labs research discovery project; polite client; https://github.com/ - no key)"
MIN_INTERVAL = {"api.openalex.org": 0.25, "api.crossref.org": 0.3, "export.arxiv.org": 3.2,
                "www.ebi.ac.uk": 0.3, "en.wikipedia.org": 2.0, "eutils.ncbi.nlm.nih.gov": 0.4}
_last: dict[str, float] = {}
STATS = {"requests": 0, "cache_hits": 0, "retries": 0, "failures": 0}
BUDGET = {"openalex_remaining_usd": None, "openalex_spent_usd": 0.0}


def today() -> str:
    return os.environ.get("NS_RETRIEVAL_DATE") or dt.date.today().isoformat()


def _key(url: str, params: dict | None) -> str:
    raw = url + "?" + "&".join(f"{k}={params[k]}" for k in sorted(params or {}))
    return hashlib.sha256(raw.encode()).hexdigest()[:40]


def get(url: str, params: dict | None = None, *, kind: str = "json", ttl_days: float = 365, retries: int = 5, timeout: int = 60):
    """GET with on-disk cache. Returns parsed JSON (kind='json') or text (kind='text'). Returns None on a final 404."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    f = CACHE_DIR / (_key(url, params) + (".json" if kind == "json" else ".txt"))
    if f.exists() and (time.time() - f.stat().st_mtime) < ttl_days * 86400:
        STATS["cache_hits"] += 1
        txt = f.read_text()
        return json.loads(txt) if kind == "json" else txt
    host = url.split("/")[2]
    for attempt in range(retries + 1):
        wait = MIN_INTERVAL.get(host, 0.3) - (time.time() - _last.get(host, 0))
        if wait > 0: time.sleep(wait)
        _last[host] = time.time()
        STATS["requests"] += 1
        try:
            r = requests.get(url, params=params, timeout=timeout, headers={"User-Agent": UA, "Accept": "application/json" if kind == "json" else "*/*"})
        except requests.RequestException as e:
            STATS["retries"] += 1
            time.sleep(2 ** attempt); last = f"network error {e}"; continue
        if host == "api.openalex.org":
            rem = r.headers.get("x-ratelimit-remaining-usd"); cost = r.headers.get("x-ratelimit-cost-usd")
            if rem: BUDGET["openalex_remaining_usd"] = float(rem)
            if cost: BUDGET["openalex_spent_usd"] += float(cost)
        if r.status_code == 404:
            return None
        if r.status_code == 429 or r.status_code >= 500:
            STATS["retries"] += 1
            time.sleep(min(60, 3 * 2 ** attempt)); last = f"HTTP {r.status_code}"; continue
        if r.status_code != 200:
            STATS["failures"] += 1
            raise RuntimeError(f"{url} -> HTTP {r.status_code}: {r.text[:200]}")
        f.write_text(r.text)
        return r.json() if kind == "json" else r.text
    STATS["failures"] += 1
    raise RuntimeError(f"{url} failed after retries ({last})")
