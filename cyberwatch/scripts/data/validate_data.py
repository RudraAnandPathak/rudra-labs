#!/usr/bin/env python3
"""Validate public/data against the rules the website depends on. Exits non-zero on any failure.

    python3 -I scripts/data/validate_data.py [DIR]

The rules are the product's promises, checked as code: every record says where it came from, when it was published and when it
was retrieved, how it was verified and how confident we are; severities and identifiers are well-formed; counts agree with the
manifest; nothing fabricated or sensitive slipped through; a news story never lists its own publisher as "also reported by".
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cwlib import CONFIDENCE, PROV_FIELDS, VERIFICATION  # noqa: E402

DIR = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent.parent / 'public' / 'data'
ISO = re.compile(r'^\d{4}-\d{2}-\d{2}$')
CVE = re.compile(r'^CVE-\d{4}-\d{4,7}$')
CWE = re.compile(r'^CWE-\d+$')
SEV = {'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'NONE'}
errors: list[str] = []


def err(msg: str):
    errors.append(msg)


def jload(name: str):
    return json.loads((DIR / name).read_text(encoding='utf-8'))


def check_prov(rec: dict, where: str, *, allow_null_pub: bool = False):
    for f in PROV_FIELDS:
        if f not in rec:
            err(f'{where}: missing provenance field {f}')
            return
    if not rec['source']:
        err(f'{where}: empty source')
    if not (isinstance(rec['url'], str) and rec['url'].startswith(('http://', 'https://'))):
        err(f'{where}: url is not http(s): {rec["url"]!r}')
    if rec['published'] is None:
        if not allow_null_pub:
            err(f'{where}: published is null')
    elif not ISO.match(rec['published']):
        err(f'{where}: published {rec["published"]!r} is not YYYY-MM-DD')
    if not ISO.match(str(rec['retrieved'])):
        err(f'{where}: retrieved {rec["retrieved"]!r} is not YYYY-MM-DD')
    if rec['verification'] not in VERIFICATION:
        err(f'{where}: unknown verification {rec["verification"]!r}')
    if rec['confidence'] not in CONFIDENCE:
        err(f'{where}: unknown confidence {rec["confidence"]!r}')
    if rec['published'] and ISO.match(str(rec['retrieved'])) and rec['published'] > rec['retrieved']:
        err(f'{where}: published {rec["published"]} is after retrieved {rec["retrieved"]}')


def unique(ids: list[str], where: str):
    seen = set()
    for i in ids:
        if i in seen:
            err(f'{where}: duplicate id {i}')
        seen.add(i)


def main():
    man = jload('manifest.json')
    kev = jload('kev.json')
    vulns = jload('vulns.json')
    notable = jload('notable.json')
    adv = jload('advisories.json')
    news = jload('news.json')
    inc = jload('incidents.json')
    tl = jload('timeline.json')
    cwe = jload('cwe.json')
    trends = jload('trends.json')

    # ----- KEV
    unique([i['id'] for i in kev['items']], 'kev')
    for i in kev['items']:
        w = f'kev {i["id"]}'
        if not CVE.match(i['id']):
            err(f'{w}: bad CVE id')
        check_prov(i, w)
        if i['verification'] != 'OFFICIAL':
            err(f'{w}: KEV records must be OFFICIAL')
        if i['due'] and not ISO.match(i['due']):
            err(f'{w}: bad due date')
        for c in i['cwes']:
            if not CWE.match(c):
                err(f'{w}: bad CWE {c}')
    if kev['count'] != len(kev['items']):
        err('kev: count does not match items')

    # ----- vulnerabilities
    for label, rows in (('vulns', vulns['items']), ('notable', notable['items'])):
        unique([r['id'] for r in rows], label)
        for r in rows:
            w = f'{label} {r["id"]}'
            if not CVE.match(r['id']):
                err(f'{w}: bad CVE id')
            check_prov(r, w)
            if r['verification'] != 'OFFICIAL' or r['source'] != 'NIST National Vulnerability Database':
                err(f'{w}: must be OFFICIAL from NVD')
            c = r.get('cvss')
            if c:
                if not (isinstance(c['score'], (int, float)) and 0 <= c['score'] <= 10):
                    err(f'{w}: CVSS score out of range {c["score"]}')
                if c['severity'] not in SEV:
                    err(f'{w}: bad severity {c["severity"]}')
                if not str(c['vector'] or '').startswith('CVSS:') and c['version'] != '2.0':
                    err(f'{w}: vector does not look like CVSS')
            if label == 'vulns' and not c:
                err(f'{w}: snapshot CVE without a CVSS score')
            if label == 'vulns' and c and c['severity'] not in ('CRITICAL', 'HIGH') and c['version'] != '4.0' and c['version'] != '2.0':
                err(f'{w}: snapshot should hold CRITICAL/HIGH only, got {c["severity"]}')
            if not r['description']:
                err(f'{w}: empty description')
            if r['modified'] and r['published'] and r['modified'] < r['published']:
                err(f'{w}: modified before published')
            if r.get('epss') and not (0 <= r['epss']['score'] <= 1 and 0 <= r['epss']['percentile'] <= 1):
                err(f'{w}: EPSS outside 0..1')
            if r.get('kev') and r['id'] not in {k['id'] for k in kev['items']}:
                err(f'{w}: flagged as KEV but not in the KEV catalogue')
    if vulns['count'] != len(vulns['items']):
        err('vulns: count mismatch')
    for r in notable['items']:
        if not r.get('nickname') or not r.get('why'):
            err(f'notable {r["id"]}: missing nickname or why')

    # ----- CERT-In
    unique([a['id'] for a in adv['items']], 'advisories')
    for a in adv['items']:
        w = f'advisory {a["id"]}'
        if not re.match(r'^CIAD-\d{4}-\d{4}$', a['id']):
            err(f'{w}: bad id')
        check_prov(a, w)
        if a['verification'] != 'OFFICIAL' or 'cert-in.org.in' not in a['url']:
            err(f'{w}: must be OFFICIAL and link to cert-in.org.in')
        if not a['title'] or not a['issued']:
            err(f'{w}: missing title or issue date')
        if not a['id'].startswith(f'CIAD-{a["issued"][:4]}-'):
            err(f'{w}: id year does not match issue date')
        for c in a['cves']:
            if not CVE.match(c):
                err(f'{w}: bad CVE {c}')
    if adv['count'] != len(adv['items']):
        err('advisories: count mismatch')

    # ----- news
    unique([s['id'] for s in news['items']], 'news')
    for s in news['items']:
        w = f'news {s["id"]}'
        check_prov(s, w)
        if not s['publisher'] or not s['title']:
            err(f'{w}: missing publisher or title')
        if s['kind'] not in ('report', 'analysis', 'advisory'):
            err(f'{w}: bad kind')
        if s['kind'] == 'advisory' and s['verification'] != 'OFFICIAL':
            err(f'{w}: advisory feeds must be OFFICIAL')
        if s['kind'] != 'advisory' and s['verification'] != 'REPORTED':
            err(f'{w}: reporting must be labelled REPORTED, never OFFICIAL')
        pubs = [s['publisher']] + [x['publisher'] for x in s['also']]
        if len(pubs) != len(set(pubs)):
            err(f'{w}: a publisher appears twice in one story')
        if len(s['excerpt']) > 260:
            err(f'{w}: excerpt longer than a short excerpt')
    if news['count'] != len(news['items']):
        err('news: count mismatch')

    # ----- incidents
    hib = inc['hibp']['items']
    unique([r['id'] for r in hib], 'hibp')
    for r in hib:
        w = f'hibp {r["id"]}'
        check_prov(r, w)
        if r['verification'] != 'COMMUNITY':
            err(f'{w}: must be COMMUNITY')
        if r['verified'] and r['confidence'] != 'MEDIUM':
            err(f'{w}: verified breach should be MEDIUM')
        if not r['verified'] and r['confidence'] != 'LOW':
            err(f'{w}: unverified breach should be LOW')
        if not isinstance(r['accounts'], int) or r['accounts'] < 0:
            err(f'{w}: bad account count')
        if r.get('country') and not r['country'].get('alpha2'):
            err(f'{w}: country without alpha2')
    if inc['hibp']['count'] != len(hib):
        err('hibp: count mismatch')
    ex = inc['hibp']['excluded']
    if not isinstance(ex.get('fabricated'), int) or not isinstance(ex.get('sensitive'), int):
        err('hibp: exclusion counts missing')
    ev = inc['events']['items']
    unique([r['id'] for r in ev], 'events')
    for r in ev:
        w = f'event {r["id"]}'
        check_prov(r, w)
        if not r['date'] or not ISO.match(r['date']):
            err(f'{w}: bad date')
        if re.fullmatch(r'Q\d+', r['name']):
            err(f'{w}: name is a bare Wikidata id')
        if r['precision'] not in ('day', 'approx'):
            err(f'{w}: bad precision')
        want = 'MEDIUM' if r['wikipedia'] else 'LOW'
        if r['confidence'] != want:
            err(f'{w}: confidence should be {want}')

    # ----- timeline
    unique([e['id'] for e in tl['items']], 'timeline')
    prev = ''
    for e in tl['items']:
        w = f'timeline {e["id"]}'
        check_prov(e, w)
        if e['precision'] not in ('day', 'month', 'approx'):
            err(f'{w}: bad precision')
        if e['date'] < prev:
            err(f'{w}: timeline not sorted')
        prev = e['date']
        if e['type'] == 'milestone' and e['verification'] not in ('EDITORIAL', 'OFFICIAL'):
            err(f'{w}: milestone must be EDITORIAL or OFFICIAL')
    if tl['count'] != len(tl['items']):
        err('timeline: count mismatch')
    nrefs = {r['id'] for r in notable['items']}
    for e in tl['items']:
        if e['type'] == 'vulnerability' and e['cve'] not in nrefs:
            err(f'timeline {e["id"]}: CVE not in notable.json')

    # ----- CWE and trends
    unique([c['id'] for c in cwe['items']], 'cwe')
    for c in cwe['items']:
        if not CWE.match(c['id']) or not c['name']:
            err(f'cwe {c.get("id")}: malformed')
    months = [m['month'] for m in trends['nvdMonthly']]
    if months != sorted(months) or len(set(months)) != len(months):
        err('trends: nvdMonthly not sorted/unique')
    for m in trends['nvdMonthly']:
        if m['total'] is None or m['total'] < 0:
            err(f'trends {m["month"]}: bad total')
        for k in ('critical', 'high'):
            if m.get(k) is not None and m[k] > m['total']:
                err(f'trends {m["month"]}: {k} exceeds total')
    if sum(k['added'] for k in trends['kevMonthly']) != kev['count']:
        err('trends: KEV monthly additions do not add up to the catalogue size')

    # ----- manifest
    c = man['counts']
    expect = {'kev': kev['count'], 'vulnSnapshot': vulns['count'], 'notable': notable['count'], 'advisories': adv['count'],
              'newsStories': news['count'], 'breaches': inc['hibp']['count'], 'events': inc['events']['count'],
              'timeline': tl['count'], 'cwe': cwe['count']}
    for k, v in expect.items():
        if c.get(k) != v:
            err(f'manifest: count {k} = {c.get(k)} but the file holds {v}')
    for d in man['datasets']:
        if d['verification'] not in VERIFICATION or d['confidence'] not in CONFIDENCE:
            err(f'manifest dataset {d["id"]}: bad vocabulary')
        if d['url'] is not None and not d['url'].startswith('http'):
            err(f'manifest dataset {d["id"]}: bad url')

    if errors:
        print(f'FAILED: {len(errors)} problem(s)')
        for e in errors[:60]:
            print(' -', e)
        sys.exit(1)
    print(f'OK: {sum(c.values())} records checked across {len(man["datasets"])} datasets ({DIR})')


if __name__ == '__main__':
    main()
