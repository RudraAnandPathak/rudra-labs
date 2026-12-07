"""CERT-In (Indian Computer Emergency Response Team) advisories.

CERT-In publishes advisories as web pages and offers no feed or API, so this reads its public pages politely: one request every
1.2 s, each page fetched once and cached, a descriptive User-Agent, and only the advisory index and the advisory pages themselves.
What is stored is the title, number, issue date, severity rating, a short excerpt, the CVE numbers mentioned, the outbound
reference links and the link back to the official page. The full text stays on cert-in.org.in.

    python3 scripts/data/certin.py fetch 2024 2025 2026
"""
from __future__ import annotations

import html as htmllib
import re
import sys
import time
from urllib.parse import urljoin

from cwlib import (RAW, FetchError, clip, cves_in, fetch, log, prov, to_iso_date)

BASE = 'https://www.cert-in.org.in/'
LIST = BASE + 's2cMainServlet?pageid=PUBADVLIST02&year={year}&next={next}'
DETAIL = BASE + 's2cMainServlet?pageid=PUBVLNOTES02&VLCODE={code}'
SOURCE = 'CERT-In (Indian Computer Emergency Response Team)'
DELAY = 1.2
PAGE = 15

CATEGORY_RULES = [
    ('Ransomware', r'ransomware|extortion'),
    ('Phishing and scams', r'phish|smish|vish|scam|fraud|fake (?:app|website|portal)|impersonat'),
    ('Malware', r'malware|trojan|botnet|stealer|spyware|backdoor|worm\b'),
    ('Denial of service', r'denial[- ]of[- ]service|\bddos\b'),
    ('Data breach and leakage', r'data (?:breach|leak|exposure)|information disclosure|sensitive data'),
    ('Supply chain', r'supply[- ]chain|dependency|npm|pypi|package registry'),
    ('AI and emerging threats', r'\bAI\b|artificial intelligence|agentic|large language|\bLLM\b|deepfake'),
    ('Critical infrastructure and OT', r'\bICS\b|\bSCADA\b|\bOT\b|industrial control|critical infrastructure|smart city'),
    ('Software vulnerability', r'vulnerabilit|\bCVE-\d{4}|remote code execution|privilege escalation|\bpatch'),
]


def parse_list(html_text: str) -> list[str]:
    ids = re.findall(r'VLCODE=(CIAD-\d{4}-\d{4})', html_text)
    seen = []
    for i in ids:
        if i not in seen:
            seen.append(i)
    return seen


def page_lines(raw: bytes) -> tuple[list[str], str]:
    h = raw.decode('latin-1')
    t = re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S | re.I)
    t = re.sub(r'<(br|/p|/li|/tr|/h\d|/div|/td)[^>]*>', '\n', t, flags=re.I)
    txt = htmllib.unescape(re.sub(r'<[^>]+>', ' ', t))
    txt = re.sub(r'[ \t\xa0​]+', ' ', txt)
    return [l.strip() for l in txt.split('\n') if l.strip()], h


def classify(text: str) -> list[str]:
    out = [name for name, rx in CATEGORY_RULES if re.search(rx, text, re.I)]
    return out[:3] or ['General advisory']


def parse_advisory(raw: bytes, code: str, retrieved: str | None = None) -> dict | None:
    lines, h = page_lines(raw)
    try:
        i = next(k for k, l in enumerate(lines) if l == code)
    except StopIteration:
        return None  # CERT-In answers "Page Requested Currently Not available" for an id it does not hold
    title = lines[i + 1] if i + 1 < len(lines) else ''
    issued = sev = None
    j = i + 2
    while j < len(lines) and lines[j] != 'Description':
        m = re.match(r'Original Issue Date:\s*(.+)', lines[j])
        if m:
            issued = to_iso_date(m.group(1))
        m = re.match(r'Severity Rating:\s*(.+)', lines[j])
        if m:
            sev = m.group(1).strip().title()
        j += 1
    body: list[str] = []
    for l in lines[j + 1:]:
        if l in ('Disclaimer', 'Contact Information'):
            break
        body.append(l)
    # Section headings are short lines that do not end like a sentence.
    sections = [l for l in body if len(l) < 70 and not l.endswith(('.', ',', ';')) and not l.startswith(('Email', 'http'))][:10]
    paras = [l for l in body if len(l) > 80]
    summary = clip(' '.join(paras[:2]), 650)
    full = ' '.join(body)
    refs = []
    for u in re.findall(r'href=[\'"]([^\'"]+)[\'"]', h, flags=re.I):
        u = u.strip()
        if u.startswith('http') and 'cert-in.org.in' not in u and not re.search(r'instagram|facebook|x\.com|youtube|linkedin|india\.gov|pgportal|mygov|data\.gov|voters\.eci|cvc\.nic|csk\.gov|cea\.nic|first\.org|apcert\.org|trusted-introducer|apwg\.org|charteroftrust', u):
            if u not in refs:
                refs.append(u)
    if not title or not issued:
        return None
    rec = {
        'id': code,
        'kind': 'advisory',
        'title': title,
        'issued': issued,
        'severity': sev,
        'summary': summary,
        'sections': sections,
        'cves': cves_in(title + ' ' + full)[:12],
        'categories': classify(title + ' ' + full),
        'externalReferences': refs[:8],
    }
    rec.update(prov(SOURCE, DETAIL.format(code=code), issued, 'OFFICIAL', 'HIGH', retrieved))
    return rec


def fetch_year(year: int, *, refresh_current: bool = True) -> list[str]:
    ids: list[str] = []
    nxt = 0
    while True:
        raw = fetch(LIST.format(year=year, next=nxt), timeout=60)
        time.sleep(DELAY)
        got = [i for i in parse_list(raw.decode('latin-1')) if i.startswith(f'CIAD-{year}-')]
        new = [i for i in got if i not in ids]
        if not new:
            break
        ids += new
        nxt += PAGE
        if nxt > 600:
            break
    return ids


def cmd_fetch(years: list[int]):
    d = RAW / 'certin'
    d.mkdir(parents=True, exist_ok=True)
    for y in years:
        ids = fetch_year(y)
        log(f'{y}: {len(ids)} advisories listed')
        for code in ids:
            p = d / f'{code}.html'
            if p.exists() and p.stat().st_size > 5000:
                continue
            try:
                p.write_bytes(fetch(DETAIL.format(code=code), timeout=60))
            except FetchError as e:
                log(f'  {code}: {e}')
            time.sleep(DELAY)


def load_all(retrieved: str | None = None) -> list[dict]:
    out = []
    for p in sorted((RAW / 'certin').glob('CIAD-*.html')):
        rec = parse_advisory(p.read_bytes(), p.stem, retrieved)
        if rec:
            out.append(rec)
    out.sort(key=lambda r: (r['issued'], r['id']), reverse=True)
    return out


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'fetch':
        cmd_fetch([int(x) for x in sys.argv[2:]])
        r = load_all()
        print(len(r), r[0]['id'], r[0]['title'], r[0]['issued'], r[0]['severity'], r[0]['categories'])
    else:
        print(__doc__)
