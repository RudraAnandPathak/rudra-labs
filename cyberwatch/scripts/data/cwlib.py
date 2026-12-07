"""Shared helpers for the CYBERWATCH data pipeline (standard library only, no LLM, no scraping of anything private).

Every record the pipeline writes carries the same six provenance fields:

    source        who published it (the originating organisation, or the dataset that carries it)
    url           where a person can check it
    published     when the source says it was published (ISO date, or null if the source gives none)
    retrieved     the day this pipeline fetched it
    verification  OFFICIAL | REPORTED | COMMUNITY | EDITORIAL | EDUCATIONAL   (see VERIFICATION)
    confidence    HIGH | MEDIUM | LOW                                          (see CONFIDENCE)

The vocabulary lives here so the validator, the tests and the website all read one definition.
"""
from __future__ import annotations

import gzip
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
RAW = Path(os.environ.get('CW_RAW', '/home/claude/cw-raw'))
PUBLIC = ROOT / 'public' / 'data'
USER_AGENT = 'CyberWatchBot/1.0 (educational research platform; polite, low-rate, respects robots and rate limits)'

VERIFICATION = {
    'OFFICIAL': 'Published by the organisation responsible for the information (for example NVD for a CVE record, CISA for its KEV catalogue, CERT-In for its own advisories).',
    'REPORTED': 'Journalism or commentary. It reports what happened or what a researcher said; it is not a confirmation by the affected vendor or an authority.',
    'COMMUNITY': 'Maintained by a community or a volunteer service (Have I Been Pwned, Wikidata). Useful and often accurate, but not confirmed by the affected organisation or an authority in this dataset.',
    'EDITORIAL': 'Selected or summarised by CYBERWATCH, with the source it rests on cited alongside. The selection is ours; the facts are the cited source\'s.',
    'EDUCATIONAL': 'Fictional or simulated, written for teaching. It describes no real organisation, person or event.',
}
CONFIDENCE = {
    'HIGH': 'The originating authority published this record itself, or two independent kinds of source agree.',
    'MEDIUM': 'One reasonable source, or a community source with a stated verification step.',
    'LOW': 'One community-edited or unreviewed source. Treat as a lead to check, not as a fact.',
}

PROV_FIELDS = ('source', 'url', 'published', 'retrieved', 'verification', 'confidence')

CVE_RE = re.compile(r'\bCVE-\d{4}-\d{4,7}\b', re.I)


def today() -> str:
    return datetime.now(timezone.utc).strftime('%Y-%m-%d')


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def prov(source: str, url: str, published: str | None, verification: str, confidence: str, retrieved: str | None = None) -> dict:
    assert verification in VERIFICATION, verification
    assert confidence in CONFIDENCE, confidence
    return {
        'source': source,
        'url': url,
        'published': published,
        'retrieved': retrieved or today(),
        'verification': verification,
        'confidence': confidence,
    }


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ------------------------------------------------------------------------------------------ http

class FetchError(Exception):
    pass


def fetch(url: str, *, headers: dict | None = None, timeout: int = 90, retries: int = 4,
          backoff: float = 8.0, accept_codes: tuple = (200,)) -> bytes:
    """GET with retries. Honours Retry-After. Never disables TLS verification and never routes around a refusal."""
    hdr = {'User-Agent': USER_AGENT, 'Accept-Encoding': 'gzip'}
    hdr.update(headers or {})
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=hdr)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read()
                if r.headers.get('Content-Encoding') == 'gzip':
                    body = gzip.decompress(body)
                if r.status in accept_codes:
                    return body
                last = f'HTTP {r.status}'
        except urllib.error.HTTPError as e:
            last = f'HTTP {e.code}'
            if e.code in (400, 401, 404, 410):
                raise FetchError(f'{url}: {last}') from e
            wait = backoff * (attempt + 1)
            ra = e.headers.get('Retry-After') if e.headers else None
            if ra and ra.isdigit():
                wait = max(wait, int(ra))
            log(f'  {last} for {url[:90]}; waiting {wait:.0f}s (try {attempt + 1}/{retries})')
            time.sleep(wait)
            continue
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
            last = str(e)
            log(f'  {last} for {url[:90]}; retry {attempt + 1}/{retries}')
            time.sleep(backoff * (attempt + 1))
    raise FetchError(f'{url}: {last}')


def fetch_json(url: str, **kw):
    return json.loads(fetch(url, **kw).decode('utf-8'))


def save_raw(name: str, data: bytes | str):
    RAW.mkdir(parents=True, exist_ok=True)
    p = RAW / name
    p.write_bytes(data if isinstance(data, bytes) else data.encode('utf-8'))
    return p


def write_json(path: Path, obj, *, indent=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=indent, separators=(',', ':') if indent is None else None) + '\n', encoding='utf-8')


def read_json(path: Path, default=None):
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except FileNotFoundError:
        return default


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


# ----------------------------------------------------------------------------------------- text

TAG_RE = re.compile(r'<[^>]+>')
WS_RE = re.compile(r'\s+')


def strip_html(s: str | None) -> str:
    if not s:
        return ''
    s = re.sub(r'<(script|style).*?</\1>', ' ', s, flags=re.S | re.I)
    s = TAG_RE.sub(' ', s)
    return WS_RE.sub(' ', html.unescape(s)).strip()


def clip(s: str, n: int) -> str:
    """Cut at a word boundary so an excerpt never ends mid-word."""
    s = s.strip()
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(' ', 1)[0].rstrip(' ,;:-')
    return cut + '…'


def to_iso_date(s: str | None) -> str | None:
    """Accepts RFC 822 ('Tue, 24 Nov 2026 10:00:00 GMT'), ISO 8601, or 'Month D, YYYY'. Returns YYYY-MM-DD or None."""
    if not s:
        return None
    s = s.strip()
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})', s)
    if m:
        return m.group(0)
    try:
        return parsedate_to_datetime(s).astimezone(timezone.utc).strftime('%Y-%m-%d')
    except (TypeError, ValueError):
        pass
    for fmt in ('%B %d, %Y', '%b %d, %Y', '%d %B %Y', '%d-%m-%Y'):
        try:
            return datetime.strptime(s.replace('\xa0', ' ').strip(), fmt).strftime('%Y-%m-%d')
        except ValueError:
            continue
    return None


def to_iso_datetime(s: str | None) -> str | None:
    if not s:
        return None
    s = s.strip()
    try:
        dt = parsedate_to_datetime(s)
        return dt.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    except (TypeError, ValueError):
        pass
    m = re.match(r'(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})', s)
    if m:
        return f'{m.group(1)}T{m.group(2)}Z'
    d = to_iso_date(s)
    return f'{d}T00:00:00Z' if d else None


def cves_in(text: str) -> list[str]:
    seen: list[str] = []
    for m in CVE_RE.findall(text or ''):
        m = m.upper()
        if m not in seen:
            seen.append(m)
    return seen
