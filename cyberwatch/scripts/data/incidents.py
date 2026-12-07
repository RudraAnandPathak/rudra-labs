"""Publicly reported cyber incidents from two community-maintained datasets.

* Have I Been Pwned (HIBP): breaches whose stolen data has circulated. Licensed CC BY 4.0, attribution required.
  Fabricated breaches (IsFabricated) and breaches HIBP flags as sensitive (IsSensitive) are excluded from the public dataset.
* Wikidata: events classed as cyberattacks or data breaches, with a date and a country. Community-edited, so confidence is
  MEDIUM when the event has an English Wikipedia article to check and LOW when it does not.

Neither dataset is a complete register of incidents. Nothing here says how many incidents there were; it says how many are
recorded in these two sources.
"""
from __future__ import annotations

import json
import re
import sys
import urllib.parse

from cwlib import (FetchError, clip, fetch, fetch_json, log, prov, save_raw, strip_html, today)

HIBP_URL = 'https://haveibeenpwned.com/api/v3/breaches'
WDQS = 'https://query.wikidata.org/sparql'

def sparql(klass: str, closure: bool) -> str:
    path = 'wdt:P31/wdt:P279*' if closure else 'wdt:P31'
    return f"""
SELECT ?e ?eLabel ?eDescription ?date ?end ?country ?countryLabel ?iso ?alpha2 WHERE {{
  ?e {path} wd:{klass} .
  OPTIONAL {{ ?e wdt:P585 ?d1 }} OPTIONAL {{ ?e wdt:P580 ?d2 }}
  BIND(COALESCE(?d1, ?d2) AS ?date)
  OPTIONAL {{ ?e wdt:P582 ?end }}
  OPTIONAL {{ ?e (wdt:P17|wdt:P1001|(wdt:P276/wdt:P17)) ?country . OPTIONAL {{ ?country wdt:P299 ?iso }} OPTIONAL {{ ?country wdt:P297 ?alpha2 }} }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
}} LIMIT 3000
"""


def sparql_articles(klass: str, closure: bool) -> str:
    path = 'wdt:P31/wdt:P279*' if closure else 'wdt:P31'
    return f"""
SELECT ?e ?article WHERE {{
  ?e {path} wd:{klass} .
  ?article schema:about ?e ; schema:isPartOf <https://en.wikipedia.org/> .
}} LIMIT 3000
"""


# (class, follow subclasses?, label). Cyberattack with subclasses is quick; data breach is queried for direct instances only,
# because following its subclasses makes the public endpoint time out. English articles are fetched in a second query for the
# same reason.
CLASSES = [('Q4071928', True, 'cyberattack'), ('Q1172486', False, 'data breach')]


def slug(s: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def compact_hibp(raw: list[dict], retrieved: str | None = None) -> dict:
    items, dropped = [], {'fabricated': 0, 'sensitive': 0}
    for b in raw:
        if b.get('IsFabricated'):
            dropped['fabricated'] += 1
            continue
        if b.get('IsSensitive'):
            dropped['sensitive'] += 1
            continue
        name = b.get('Name') or b.get('Title')
        added = (b.get('AddedDate') or '')[:10] or None
        rec = {
            'id': 'hibp-' + slug(name),
            'name': b.get('Title') or name,
            'domain': b.get('Domain') or None,
            'breachDate': b.get('BreachDate') or None,
            'addedDate': added,
            'accounts': b.get('PwnCount'),
            'dataClasses': b.get('DataClasses') or [],
            'verified': bool(b.get('IsVerified')),
            'retired': bool(b.get('IsRetired')),
            'description': clip(strip_html(b.get('Description')), 300),
        }
        rec.update(prov('Have I Been Pwned', f'https://haveibeenpwned.com/PwnedWebsites#{name}', added, 'COMMUNITY',
                        'MEDIUM' if rec['verified'] else 'LOW', retrieved))
        items.append(rec)
    items.sort(key=lambda r: (r['addedDate'] or '', r['id']), reverse=True)
    return {'count': len(items), 'excluded': dropped, 'items': items,
            'license': 'Creative Commons Attribution 4.0 (Have I Been Pwned)', 'licenseUrl': 'https://haveibeenpwned.com/API/v3#License'}


def compact_wikidata(rows: list[dict], retrieved: str | None = None) -> dict:
    by: dict[str, dict] = {}
    for r in rows:
        qid = r['e']['value'].rsplit('/', 1)[-1]
        label = r.get('eLabel', {}).get('value', '')
        if not label or re.fullmatch(r'Q\d+', label):
            continue  # no English label: skip rather than show a bare identifier
        date = r.get('date', {}).get('value', '')[:10]
        if not date or date.startswith('-'):
            continue
        e = by.setdefault(qid, {
            'id': 'wd-' + qid, 'qid': qid, 'name': label,
            'description': clip(r.get('eDescription', {}).get('value', ''), 200),
            'date': date, 'precision': 'day' if date[8:10] != '01' else 'approx', 'endDate': (r.get('end', {}).get('value', '') or '')[:10] or None,
            'countries': [], 'wikipedia': r.get('article', {}).get('value'),
            'kind': r.get('kind', {}).get('value', 'cyberattack'),
        })
        if 'countryLabel' in r and r['countryLabel']['value'] and not re.fullmatch(r'Q\d+', r['countryLabel']['value']):
            c = {'name': r['countryLabel']['value'], 'iso': int(r['iso']['value']) if r.get('iso', {}).get('value', '').isdigit() else None,
                 'alpha2': r.get('alpha2', {}).get('value')}
            if c['name'] not in [x['name'] for x in e['countries']]:
                e['countries'].append(c)
    items = []
    for e in by.values():
        e['countries'] = e['countries'][:4]
        url = e['wikipedia'] or f"https://www.wikidata.org/wiki/{e['qid']}"
        e.update(prov('Wikidata (community-edited)', url, e['date'], 'COMMUNITY', 'MEDIUM' if e['wikipedia'] else 'LOW', retrieved))
        items.append(e)
    items.sort(key=lambda r: (r['date'], r['id']), reverse=True)
    return {'count': len(items), 'items': items, 'license': 'CC0 (Wikidata)', 'licenseUrl': 'https://www.wikidata.org/wiki/Wikidata:Licensing'}


def fetch_hibp() -> list[dict]:
    log('HIBP…')
    d = fetch_json(HIBP_URL, timeout=120)
    save_raw('hibp.json', json.dumps(d))
    return d


def wdqs(query: str) -> list[dict]:
    url = WDQS + '?' + urllib.parse.urlencode({'query': query})
    d = json.loads(fetch(url, headers={'Accept': 'application/sparql-results+json'}, timeout=100, retries=2, backoff=15).decode())
    return d['results']['bindings']


def fetch_wikidata() -> list[dict]:
    log('Wikidata events…')
    rows: list[dict] = []
    for klass, closure, label in CLASSES:
        part = wdqs(sparql(klass, closure))
        arts = {r['e']['value']: r['article']['value'] for r in wdqs(sparql_articles(klass, closure))}
        for r in part:
            r['kind'] = {'value': label}
            if r['e']['value'] in arts:
                r['article'] = {'value': arts[r['e']['value']]}
        log(f'  {label}: {len(part)} rows, {len(arts)} with an English article')
        rows += part
    save_raw('wikidata-events.json', json.dumps(rows))
    return rows


if __name__ == '__main__':
    h = compact_hibp(fetch_hibp())
    print('hibp', h['count'], h['excluded'])
    w = compact_wikidata(fetch_wikidata())
    print('wikidata', w['count'], sum(1 for i in w['items'] if i['countries']), 'with country')
    for i in w['items'][:5]: print(i['date'], i['name'], [c['name'] for c in i['countries']])
