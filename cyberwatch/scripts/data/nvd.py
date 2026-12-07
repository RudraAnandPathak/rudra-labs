"""NIST National Vulnerability Database (NVD) API 2.0 and FIRST EPSS.

NVD is the official US government repository of CVE records with analysis. Without an API key the service allows
5 requests per rolling 30 seconds, so every call here is spaced 6.5 s apart; the pipeline is slow on purpose.

    python3 scripts/data/nvd.py recent      # last N days of CRITICAL and HIGH CVEs -> raw + compact snapshot
    python3 scripts/data/nvd.py counts      # monthly totals and severity counts (trend charts)
    python3 scripts/data/nvd.py ids         # editorial list of widely discussed CVEs, fetched by id
"""
from __future__ import annotations

import re
import sys
import time
import urllib.parse
from datetime import datetime, timedelta, timezone

from cwlib import (PUBLIC, RAW, FetchError, clip, fetch_json, log, prov, read_json, save_raw, today,
                   write_json)

API = 'https://services.nvd.nist.gov/rest/json/cves/2.0'
SPACING = 6.5
SOURCE = 'NIST National Vulnerability Database'
_last_call = [0.0]


def nvd_get(params: dict) -> dict:
    wait = SPACING - (time.time() - _last_call[0])
    if wait > 0:
        time.sleep(wait)
    url = API + '?' + urllib.parse.urlencode(params)
    try:
        return fetch_json(url, retries=5, backoff=12.0, timeout=120)
    finally:
        _last_call[0] = time.time()


def nvd_stamp(dt: datetime) -> str:
    return dt.strftime('%Y-%m-%dT%H:%M:%S.000')


# ------------------------------------------------------------------------------------- parsing

def english(descs: list | None) -> str:
    for d in descs or []:
        if d.get('lang') == 'en':
            return re.sub(r'\s+', ' ', d.get('value', '')).strip()
    return ''


def pick_cvss(metrics: dict | None) -> dict | None:
    """Prefer the newest CVSS version, and within it NVD's own (Primary) scoring over a vendor's (Secondary)."""
    metrics = metrics or {}
    for key, ver in (('cvssMetricV40', '4.0'), ('cvssMetricV31', '3.1'), ('cvssMetricV30', '3.0'), ('cvssMetricV2', '2.0')):
        arr = metrics.get(key) or []
        if not arr:
            continue
        arr = sorted(arr, key=lambda m: 0 if m.get('type') == 'Primary' else 1)
        m = arr[0]
        d = m.get('cvssData', {})
        sev = d.get('baseSeverity') or m.get('baseSeverity')
        return {
            'version': ver,
            'score': d.get('baseScore'),
            'severity': (sev or '').upper() or None,
            'vector': d.get('vectorString'),
            'scoredBy': 'NVD' if m.get('type') == 'Primary' else (m.get('source') or 'vendor'),
        }
    return None


CPE_RE = re.compile(r'^cpe:2\.3:([aho]):([^:]*):([^:]*):([^:]*)')


def affected(configs: list | None, cap: int = 8) -> list[dict]:
    out: dict[tuple, dict] = {}
    for conf in configs or []:
        for node in conf.get('nodes', []):
            for m in node.get('cpeMatch', []):
                if not m.get('vulnerable'):
                    continue
                g = CPE_RE.match(m.get('criteria', ''))
                if not g:
                    continue
                part, vendor, product, ver = g.groups()
                rng = []
                if m.get('versionStartIncluding'):
                    rng.append('≥ ' + m['versionStartIncluding'])
                if m.get('versionStartExcluding'):
                    rng.append('> ' + m['versionStartExcluding'])
                if m.get('versionEndIncluding'):
                    rng.append('≤ ' + m['versionEndIncluding'])
                if m.get('versionEndExcluding'):
                    rng.append('< ' + m['versionEndExcluding'])
                if not rng and ver not in ('*', '-', ''):
                    rng.append('= ' + ver)
                key = (vendor, product)
                e = out.setdefault(key, {'vendor': vendor.replace('_', ' '), 'product': product.replace('_', ' '), 'kind': part, 'versions': []})
                v = ' and '.join(rng) if rng else 'all versions listed by NVD'
                if v not in e['versions'] and len(e['versions']) < 4:
                    e['versions'].append(v)
    return list(out.values())[:cap]


def pick_refs(refs: list | None, cap: int = 6) -> list[dict]:
    def rank(r):
        tags = set(r.get('tags') or [])
        return (0 if 'Vendor Advisory' in tags else 1 if 'Patch' in tags else 2 if 'Third Party Advisory' in tags else 3 if 'Mitigation' in tags else 4)
    out = []
    seen = set()
    for r in sorted(refs or [], key=rank):
        u = r.get('url')
        if not u or u in seen or not u.startswith('http'):
            continue
        seen.add(u)
        out.append({'url': u, 'tags': (r.get('tags') or [])[:3]})
        if len(out) >= cap:
            break
    return out


def parse_cve(item: dict, retrieved: str | None = None) -> dict:
    c = item['cve'] if 'cve' in item else item
    cid = c['id']
    cwes = []
    for w in c.get('weaknesses') or []:
        for d in w.get('description', []):
            v = d.get('value', '')
            if v.startswith('CWE-') and v not in cwes:
                cwes.append(v)
    rec = {
        'id': cid,
        'published': (c.get('published') or '')[:10] or None,
        'modified': (c.get('lastModified') or '')[:10] or None,
        'status': c.get('vulnStatus'),
        'description': clip(english(c.get('descriptions')), 900),
        'cvss': pick_cvss(c.get('metrics')),
        'cwes': cwes,
        'affected': affected(c.get('configurations')),
        'references': pick_refs(c.get('references')),
    }
    if c.get('cisaExploitAdd'):
        rec['kev'] = {'added': c.get('cisaExploitAdd'), 'due': c.get('cisaActionDue'), 'action': c.get('cisaRequiredAction')}
    rec.update(prov(SOURCE, f'https://nvd.nist.gov/vuln/detail/{cid}', rec['published'], 'OFFICIAL', 'HIGH', retrieved))
    return rec


# -------------------------------------------------------------------------------------- fetching

def fetch_window(start: datetime, end: datetime, severity: str | None, per_page: int = 2000) -> list[dict]:
    items: list[dict] = []
    idx = 0
    while True:
        p = {'pubStartDate': nvd_stamp(start), 'pubEndDate': nvd_stamp(end), 'resultsPerPage': per_page, 'startIndex': idx}
        if severity:
            p['cvssV3Severity'] = severity
        d = nvd_get(p)
        vs = d.get('vulnerabilities', [])
        items += vs
        idx += len(vs)
        log(f'    {severity or "all"} {start:%Y-%m-%d}..{end:%Y-%m-%d}: {idx}/{d.get("totalResults")}')
        if not vs or idx >= d.get('totalResults', 0):
            return items


def cmd_recent(days: int = 30):
    end = datetime.now(timezone.utc).replace(microsecond=0)
    start = end - timedelta(days=days)
    got: dict[str, dict] = {}
    for sev in ('CRITICAL', 'HIGH'):
        # NVD accepts publication windows of up to 120 days.
        for it in fetch_window(start, end, sev):
            got[it['cve']['id']] = it
    save_raw('nvd-recent.json', json_dumps({'fetched': today(), 'days': days, 'vulnerabilities': list(got.values())}))
    log(f'  {len(got)} CVEs')


def json_dumps(o) -> str:
    import json
    return json.dumps(o, ensure_ascii=False)


def month_ranges(n_months: int) -> list[tuple[datetime, datetime, str]]:
    now = datetime.now(timezone.utc)
    y, m = now.year, now.month
    out = []
    for _ in range(n_months):
        start = datetime(y, m, 1, tzinfo=timezone.utc)
        ny, nm = (y + 1, 1) if m == 12 else (y, m + 1)
        end = datetime(ny, nm, 1, tzinfo=timezone.utc) - timedelta(seconds=1)
        out.append((start, min(end, now.replace(microsecond=0)), f'{y}-{m:02d}'))
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return list(reversed(out))


def cmd_counts(months_total: int = 60, months_sev: int = 24):
    """Totals per month from NVD's own totalResults, so no CVE list has to be downloaded to draw a trend."""
    path = RAW / 'nvd-counts.json'
    have = read_json(path, {}) or {}
    cur = datetime.now(timezone.utc).strftime('%Y-%m')
    first_sev = month_ranges(months_sev)[0][2]
    for start, end, key in month_ranges(months_total):
        needs_sev = key >= first_sev
        row = have.get(key, {})
        # NVD back-fills, so a finished month is fetched once; the current month is refreshed every run.
        if key != cur and row.get('total') is not None and (not needs_sev or row.get('critical') is not None):
            continue
        row['total'] = nvd_get({'pubStartDate': nvd_stamp(start), 'pubEndDate': nvd_stamp(end), 'resultsPerPage': 1}).get('totalResults')
        if needs_sev:
            for sev in ('CRITICAL', 'HIGH'):
                row[sev.lower()] = nvd_get({'pubStartDate': nvd_stamp(start), 'pubEndDate': nvd_stamp(end), 'resultsPerPage': 1, 'cvssV3Severity': sev}).get('totalResults')
        row['asOf'] = today()
        have[key] = row
        save_raw('nvd-counts.json', json_dumps(have))
        log(f'  {key}: {row}')


def cmd_ids(ids: list[str]):
    got = {}
    path = RAW / 'nvd-ids.json'
    got = read_json(path, {}) or {}
    for cid in ids:
        if cid in got:
            continue
        try:
            d = nvd_get({'cveId': cid})
        except FetchError as e:
            log(f'  {cid}: {e}')
            continue
        vs = d.get('vulnerabilities', [])
        if vs:
            got[cid] = vs[0]
            save_raw('nvd-ids.json', json_dumps(got))
        else:
            log(f'  {cid}: not found in NVD')


# ------------------------------------------------------------------------------------------ EPSS

def epss_for(ids: list[str]) -> dict[str, dict]:
    """FIRST EPSS: the modelled probability a CVE is exploited in the next 30 days. A probability, not a fact about any one system."""
    out: dict[str, dict] = {}
    for i in range(0, len(ids), 80):
        chunk = ids[i:i + 80]
        url = 'https://api.first.org/data/v1/epss?' + urllib.parse.urlencode({'cve': ','.join(chunk), 'limit': 100})
        try:
            d = fetch_json(url, retries=3, backoff=6.0)
        except FetchError as e:
            log(f'  EPSS chunk failed: {e}')
            continue
        for r in d.get('data', []):
            out[r['cve']] = {'score': round(float(r['epss']), 5), 'percentile': round(float(r['percentile']), 5), 'date': r.get('date')}
        time.sleep(1.0)
    return out


def cmd_epss():
    ids = set()
    rec = read_json(RAW / 'nvd-recent.json', {}) or {}
    for it in rec.get('vulnerabilities', []):
        ids.add(it['cve']['id'])
    ids |= set((read_json(RAW / 'nvd-ids.json', {}) or {}).keys())
    got = epss_for(sorted(ids))
    save_raw('epss.json', json_dumps(got))
    log(f'  EPSS for {len(got)} of {len(ids)} CVEs')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'recent':
        cmd_recent(int(sys.argv[2]) if len(sys.argv) > 2 else 30)
    elif cmd == 'counts':
        cmd_counts()
    elif cmd == 'epss':
        cmd_epss()
    elif cmd == 'ids':
        from editorial import NOTABLE_CVES
        cmd_ids([x['id'] for x in NOTABLE_CVES])
    else:
        print(__doc__)
