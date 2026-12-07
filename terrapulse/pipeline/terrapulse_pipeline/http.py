"""HTTP retrieval with timeouts, retries, rate-limit handling and an on-disk cache."""
from __future__ import annotations

import hashlib
import logging
import time
from pathlib import Path

import requests

log = logging.getLogger("terrapulse.http")

USER_AGENT = "TerraPulse-pipeline/1.0 (Rudra Labs environmental research platform)"
RETRY_STATUSES = {429, 500, 502, 503, 504}


class FetchError(RuntimeError):
    pass


class Fetcher:
    def __init__(self, cache_dir: Path, ttl_seconds: int = 12 * 3600, timeout: float = 60.0,
                 retries: int = 3, backoff: float = 2.0, session: requests.Session | None = None):
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.ttl = ttl_seconds
        self.timeout = timeout
        self.retries = retries
        self.backoff = backoff
        self.session = session or requests.Session()
        self.session.headers["User-Agent"] = USER_AGENT
        self.failures: list[dict] = []

    def _cache_path(self, url: str) -> Path:
        return self.cache_dir / hashlib.sha256(url.encode()).hexdigest()[:24]

    def get(self, url: str, *, allow_stale: bool = True) -> bytes:
        """Return response body. Uses fresh cache if present; on failure falls back
        to stale cache (if allowed) and records the failure."""
        path = self._cache_path(url)
        if path.exists() and time.time() - path.stat().st_mtime < self.ttl:
            return path.read_bytes()
        last_err: Exception | None = None
        for attempt in range(1, self.retries + 1):
            try:
                r = self.session.get(url, timeout=self.timeout, allow_redirects=True)
                if r.status_code in RETRY_STATUSES:
                    wait = float(r.headers.get("Retry-After", self.backoff ** attempt))
                    raise FetchError(f"HTTP {r.status_code}; retry after {wait:.0f}s")
                if r.status_code != 200:
                    raise FetchError(f"HTTP {r.status_code}")
                if not r.content:
                    raise FetchError("Empty response body")
                path.write_bytes(r.content)
                return r.content
            except (requests.RequestException, FetchError) as e:
                last_err = e
                log.warning("fetch failed (%s/%s) %s: %s", attempt, self.retries, url, e)
                if attempt < self.retries:
                    time.sleep(min(self.backoff ** attempt, 20))
        self.failures.append({"url": url, "error": str(last_err), "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
        if allow_stale and path.exists():
            log.warning("using stale cache for %s", url)
            return path.read_bytes()
        raise FetchError(f"{url}: {last_err}")
