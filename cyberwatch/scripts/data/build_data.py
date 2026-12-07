#!/usr/bin/env python3
"""Offline step: turn the raw downloads in CW_RAW into the JSON the website loads from public/data/.

    python3 scripts/data/build_data.py [--out DIR] [--raw DIR]

Nothing here touches the network. The online step is update.py (or the individual fetchers). Splitting them means the build
is repeatable from the same raw files, testable with fixtures, and cannot quietly invent a number: every figure written here
is computed from a file that is kept.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import cwlib
from cwlib import CONFIDENCE, VERIFICATION, clip, prov, read_json, today, write_json
import certin
import feeds
import incidents
import kev as kevmod
import nvd
from editorial import MILESTONES, NOTABLE_CVES

# Country-code domains that are sold or used as ordinary brand domains. A breach at example.io says nothing about a country.
GENERIC_CCTLD = {'io', 'co', 'me', 'tv', 'cc', 'ly', 'fm', 'ai', 'gg', 'to', 'ws', 'ms', 'sh', 'ac', 'la', 'nu', 'vc', 'tk', 'ml',
                 'ga', 'cf', 'gq', 'so', 'am', 'ag', 'bz', 'dj', 'gl', 'gs', 'im', 'pw', 'st', 'sx', 'tf', 'tl', 'vg'}

NEWS_KEEP_DAYS = 120


def load(raw: Path, name: str, default=None):
    return read_json(raw / name, default)


def month_key(d: str | None) -> str | None:
    return d[:7] if d and re.match(r'\d{4}-\d{2}', d) else None


def build_vulns(raw: Path, kev_ids: dict, retrieved: str) -> tuple[dict, dict]:
    rec = load(raw, 'nvd-recent.json', {}) or {}
    epss = load(raw, 'epss.json', {}) or {}
    items = []
    for it in rec.get('vulnerabilities', []):
        r = nvd.parse_cve(it, retrieved)
        r['kev'] = ({'added': kev_ids[r['id']]['added'], 'ransomware': kev_ids[r['id']]['ransomware']} if r['id'] in kev_ids else None)
        e = epss.get(r['id'])
        r['epss'] = e
        items.append(r)
    items.sort(key=lambda r: (r['published'] or '', r['id']), reverse=True)
    recent = {
        'windowDays': rec.get('days'), 'fetched': rec.get('fetched'), 'count': len(items),
        'scope': 'CVEs published in the window that NVD or the CVE Numbering Authority scored CRITICAL or HIGH on CVSS v3.x. CVEs without a v3.x score are not in this snapshot; the live search covers all of NVD.',
        'items': items,
    }
    ids = load(raw, 'nvd-ids.json', {}) or {}
    notable = []
    for sel in NOTABLE_CVES:
        it = ids.get(sel['id'])
        if not it:
            continue
        r = nvd.parse_cve(it, retrieved)
        r['nickname'] = sel['nickname']
        r['why'] = sel['why']
        r['kev'] = ({'added': kev_ids[r['id']]['added'], 'ransomware': kev_ids[r['id']]['ransomware']} if r['id'] in kev_ids else None)
        r['epss'] = epss.get(r['id'])
        notable.append(r)
    notable.sort(key=lambda r: r['published'] or '')
    return recent, {'count': len(notable), 'items': notable,
                    'note': 'The selection of these CVEs is editorial. Every date, score and description in them comes from NVD.'}


def build_trends(raw: Path, kev: dict) -> dict:
    counts = load(raw, 'nvd-counts.json', {}) or {}
    nvd_m = [{'month': k, 'total': v.get('total'), 'critical': v.get('critical'), 'high': v.get('high'), 'asOf': v.get('asOf')} for k, v in sorted(counts.items())]
    by_m: dict[str, dict] = {}
    for it in kev['items']:
        m = month_key(it['added'])
        if not m:
            continue
        b = by_m.setdefault(m, {'month': m, 'added': 0, 'ransomware': 0})
        b['added'] += 1
        b['ransomware'] += 1 if it['ransomware'] else 0
    kev_m = [by_m[k] for k in sorted(by_m)]
    top_vendors = Counter(it['vendor'] for it in kev['items']).most_common(15)
    top_cwes = Counter(c for it in kev['items'] for c in it['cwes']).most_common(15)
    return {
        'nvdMonthly': nvd_m, 'kevMonthly': kev_m,
        'kevTopVendors': [{'vendor': v, 'count': n} for v, n in top_vendors],
        'kevTopCwes': [{'cwe': c, 'count': n} for c, n in top_cwes],
        'kevRansomwareCount': sum(1 for it in kev['items'] if it['ransomware']),
        'notes': {
            'nvdMonthly': 'Monthly totals are NVD\'s own totalResults for each publication month. critical and high count CVEs with a CVSS v3.x severity of CRITICAL or HIGH (older CVEs and recent unanalysed ones may carry no v3 score).',
            'kevMonthly': 'KEV additions per month by dateAdded. KEV began on 2021-11-03, when 300+ older entries were added together, so early months are not a measure of that month\'s exploitation.',
        },
    }


def build_news(raw: Path, archive_path: Path, retrieved: str) -> tuple[dict, list]:
    fresh_path = raw / 'news-fetch.json'
    fresh = read_json(fresh_path, {'items': [], 'status': []}) or {'items': [], 'status': []}
    archive = read_json(archive_path, {'items': []}) or {'items': []}
    by_id = {i['id']: i for i in archive['items']}
    for i in fresh['items']:
        old = by_id.get(i['id'])
        if old:
            i['firstSeen'] = old.get('firstSeen', i['firstSeen'])
        by_id[i['id']] = i
    cutoff = max((i['published'] or '' for i in by_id.values()), default=retrieved)
    keep = []
    for i in by_id.values():
        if i['published'] and cutoff and _days_between(i['published'], cutoff) > NEWS_KEEP_DAYS:
            continue
        keep.append(i)
    keep.sort(key=lambda r: (r.get('publishedAt') or r['published'] or '', r['id']), reverse=True)
    stories = feeds.cluster(keep)
    status = fresh['status']
    pubs = Counter(s['publisher'] for s in stories)
    news = {
        'count': len(stories), 'itemsBeforeGrouping': len(keep), 'retrieved': retrieved,
        'feeds': status,
        'kinds': {k: v[2] for k, v in feeds.KIND.items()},
        'items': stories,
        'byPublisher': [{'publisher': p, 'count': n} for p, n in pubs.most_common()],
    }
    return news, keep


def _days_between(a: str, b: str) -> int:
    from datetime import date
    y1, m1, d1 = map(int, a.split('-'))
    y2, m2, d2 = map(int, b.split('-'))
    return abs((date(y2, m2, d2) - date(y1, m1, d1)).days)


def build_incidents(raw: Path, retrieved: str) -> tuple[dict, dict]:
    hibp_raw = load(raw, 'hibp.json', []) or []
    wd_raw = load(raw, 'wikidata-events.json', []) or []
    countries = load(raw, 'countries.json', []) or []
    a2 = {c['alpha2'].lower(): c for c in countries}
    a2['uk'] = a2.get('gb')
    hibp = incidents.compact_hibp(hibp_raw, retrieved)
    for r in hibp['items']:
        tld = (r['domain'] or '').rsplit('.', 1)[-1].lower()
        c = a2.get(tld) if tld not in GENERIC_CCTLD else None
        r['country'] = ({'alpha2': c['alpha2'], 'name': c['name'], 'iso': c['iso'], 'basis': 'country-code domain suffix (an estimate of where the service is based)'} if c else None)
    wd = incidents.compact_wikidata(wd_raw, retrieved)
    return {'hibp': hibp, 'events': wd}, {'countries': [{k: c[k] for k in ('name', 'iso', 'alpha2', 'alpha3')} for c in countries]}


def build_timeline(vul_notable: dict, adv: list[dict], inc: dict, kev: dict, retrieved: str) -> dict:
    ev = []

    def add(**e):
        ev.append(e)

    for m in MILESTONES:
        add(id='ms-' + m['date'], date=m['date'], precision=m['precision'], title=m['title'], category=m['category'], detail=m['detail'], type='milestone',
            **prov(m['source'], m['url'], m['date'], 'EDITORIAL', 'MEDIUM', retrieved))
    for v in vul_notable['items']:
        add(id='cve-' + v['id'], date=v['published'], precision='day', title=f"{v['nickname']} ({v['id']})", category='Vulnerability', detail=v['why'], type='vulnerability',
            cve=v['id'], cvss=v['cvss'], kev=v['kev'], **prov(nvd.SOURCE, v['url'], v['published'], 'OFFICIAL', 'HIGH', retrieved))
    for e in inc['events']['items']:
        add(id=e['id'], date=e['date'], precision=e['precision'], title=e['name'], category='Incident', detail=e['description'] or None, type='incident',
            countries=[c['name'] for c in e['countries']], kind=e['kind'],
            **{k: e[k] for k in cwlib.PROV_FIELDS})
    top = sorted(inc['hibp']['items'], key=lambda r: r['accounts'] or 0, reverse=True)[:25]
    for b in top:
        d = b['breachDate'] or b['addedDate']
        if not d:
            continue
        add(id=b['id'], date=d, precision='day', title=f"{b['name']} breach: {b['accounts']:,} accounts", category='Data breach',
            detail='One of the 25 largest breaches in the Have I Been Pwned dataset.', type='breach', accounts=b['accounts'],
            **{k: b[k] for k in cwlib.PROV_FIELDS})
    for a in adv:
        if a['severity'] in ('Critical',):
            add(id=a['id'], date=a['issued'], precision='day', title=f"{a['id']}: {a['title']}", category='CERT-In advisory', detail=None, type='advisory',
                **{k: a[k] for k in cwlib.PROV_FIELDS})
    first = kev['items'][-1]['added'] if kev['items'] else None
    if first:
        add(id='kev-first', date=first, precision='day', title='CISA\'s Known Exploited Vulnerabilities catalogue gains its first entries', category='Milestone',
            detail='The earliest dateAdded in the catalogue. Many older CVEs were added on that day.', type='milestone',
            **prov('CISA Known Exploited Vulnerabilities Catalog', kev['catalogUrl'], first, 'OFFICIAL', 'HIGH', retrieved))
    ev = [e for e in ev if e.get('date') and re.match(r'\d{4}-\d{2}-\d{2}$', e['date'])]
    ev.sort(key=lambda e: (e['date'], e['id']))
    cats = Counter(e['category'] for e in ev)
    return {'count': len(ev), 'categories': dict(cats), 'items': ev}


def build(raw: Path, out: Path, archive_dir: Path, retrieved: str):
    out.mkdir(parents=True, exist_ok=True)
    kev_raw = load(raw, 'kev.json')
    kev = kevmod.compact_kev(kev_raw, retrieved)
    kev_ids = {i['id']: i for i in kev['items']}
    cwe = load(raw, 'cwe.json', []) or []
    recent, notable = build_vulns(raw, kev_ids, retrieved)
    trends = build_trends(raw, kev)
    adv = certin.load_all(retrieved)
    news, news_archive = build_news(raw, archive_dir / 'news-archive.json', retrieved)
    inc, countries = build_incidents(raw, retrieved)
    timeline = build_timeline(notable, adv, inc, kev, retrieved)

    # Historical records: one line per run, kept forever. The news archive is kept too so older stories survive a feed rotating out.
    write_json(archive_dir / 'news-archive.json', {'items': news_archive})
    hist_path = archive_dir / 'history.json'
    hist = read_json(hist_path, {'runs': []}) or {'runs': []}
    row = {'date': retrieved, 'kevCount': kev['count'], 'kevRelease': kev['dateReleased'], 'vulnSnapshot': recent['count'],
           'advisories': len(adv), 'newsStories': news['count'], 'breaches': inc['hibp']['count'], 'events': inc['events']['count']}
    hist['runs'] = [r for r in hist['runs'] if r['date'] != retrieved] + [row]
    hist['runs'].sort(key=lambda r: r['date'])
    write_json(hist_path, hist)

    def adv_section():
        c = Counter(a['severity'] or 'Unrated' for a in adv)
        by_year = Counter(a['issued'][:4] for a in adv)
        cats = Counter(x for a in adv for x in a['categories'])
        return {'count': len(adv), 'items': adv, 'bySeverity': dict(c), 'byYear': dict(sorted(by_year.items())), 'byCategory': dict(cats.most_common()),
                'officialIndex': 'https://www.cert-in.org.in/s2cMainServlet?pageid=PUBADVLIST',
                'note': 'CERT-In publishes advisories as web pages with no feed. This dataset holds the title, date, severity and a short excerpt; read the full text on cert-in.org.in.'}

    files = {
        'kev.json': kev, 'cwe.json': {'count': len(cwe), 'items': cwe, 'source': kevmod.CWE_URL},
        'vulns.json': recent, 'notable.json': notable, 'trends.json': trends,
        'advisories.json': adv_section(), 'news.json': news, 'incidents.json': inc,
        'countries.json': countries, 'timeline.json': timeline, 'history.json': hist,
    }
    for name, obj in files.items():
        write_json(out / name, obj)

    sources = [
        ds('nvd-recent', 'NVD: recent critical and high CVEs', 'vulns.json', recent['count'], nvd.SOURCE, 'https://nvd.nist.gov/developers/vulnerabilities', 'OFFICIAL', 'HIGH',
           'US government (public domain). Snapshot of the last ' + str(recent['windowDays']) + ' days; the explorer queries NVD live.', recent['fetched']),
        ds('nvd-notable', 'NVD: widely discussed CVEs', 'notable.json', notable['count'], nvd.SOURCE, 'https://nvd.nist.gov/', 'OFFICIAL', 'HIGH', 'Editorial selection; NVD data.', recent['fetched']),
        ds('nvd-trends', 'NVD: monthly CVE volume', 'trends.json', len(trends['nvdMonthly']), nvd.SOURCE, 'https://nvd.nist.gov/vuln/data-feeds', 'OFFICIAL', 'HIGH', 'Totals from NVD totalResults per publication month.', retrieved),
        ds('kev', 'CISA Known Exploited Vulnerabilities', 'kev.json', kev['count'], 'CISA', kev['catalogUrl'], 'OFFICIAL', 'HIGH', 'US government (public domain). Catalogue version ' + str(kev['catalogVersion']) + '.', kev['dateReleased']),
        ds('cwe', 'MITRE Common Weakness Enumeration', 'cwe.json', len(cwe), 'MITRE', 'https://cwe.mitre.org/', 'OFFICIAL', 'HIGH', 'Weakness names and short descriptions, used to explain vulnerabilities.', retrieved),
        ds('certin', 'CERT-In advisories', 'advisories.json', len(adv), certin.SOURCE, 'https://www.cert-in.org.in/s2cMainServlet?pageid=PUBADVLIST', 'OFFICIAL', 'HIGH', 'Government of India. Titles, dates, severity and short excerpts; full text on the official site.', retrieved),
        ds('news', 'Security news and official feeds', 'news.json', news['count'], '12 publishers (see the feed list)', None, 'REPORTED', 'MEDIUM', 'Headlines, dates, links and short excerpts only; articles stay with their publishers.', retrieved),
        ds('hibp', 'Have I Been Pwned breaches', 'incidents.json', inc['hibp']['count'], 'Have I Been Pwned', 'https://haveibeenpwned.com/PwnedWebsites', 'COMMUNITY', 'MEDIUM', inc['hibp']['license'] + '. Excluded: ' + json.dumps(inc['hibp']['excluded']), retrieved),
        ds('wikidata', 'Wikidata cyber incidents', 'incidents.json', inc['events']['count'], 'Wikidata', 'https://www.wikidata.org/', 'COMMUNITY', 'LOW', inc['events']['license'] + '. Community-edited; many events lack a country.', retrieved),
        ds('timeline', 'Threat timeline', 'timeline.json', timeline['count'], 'Composite (each event cites its own source)', 'https://www.cert-in.org.in/', 'EDITORIAL', 'MEDIUM', 'Built from the datasets above plus cited milestones.', retrieved),
    ]
    manifest = {
        'generatedAt': cwlib.now_iso(), 'retrieved': retrieved,
        'verification': VERIFICATION, 'confidence': CONFIDENCE, 'datasets': sources,
        'counts': {'kev': kev['count'], 'vulnSnapshot': recent['count'], 'notable': notable['count'], 'advisories': len(adv), 'newsStories': news['count'],
                   'breaches': inc['hibp']['count'], 'events': inc['events']['count'], 'timeline': timeline['count'], 'cwe': len(cwe)},
        'files': {n: len((out / n).read_bytes()) for n in files},
    }
    write_json(out / 'manifest.json', manifest)
    return manifest


def ds(id_, label, file, count, source, url, ver, conf, note, retrieved):
    return {'id': id_, 'label': label, 'file': file, 'records': count, 'source': source, 'url': url, 'verification': ver, 'confidence': conf, 'note': note, 'retrieved': retrieved}


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(cwlib.PUBLIC))
    ap.add_argument('--raw', default=str(cwlib.RAW))
    ap.add_argument('--archive', default=str(cwlib.ROOT / 'data-sources' / 'archive'))
    ap.add_argument('--date', default=today())
    a = ap.parse_args()
    m = build(Path(a.raw), Path(a.out), Path(a.archive), a.date)
    print(json.dumps(m['counts']))
