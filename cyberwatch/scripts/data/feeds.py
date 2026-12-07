"""Security news and official feeds: fetch, normalise, de-duplicate.

Only each feed's own headline, link, date, tags and a short excerpt are kept; the article stays with its publisher.
Stories reported by more than one outlet are grouped, the earliest item in these feeds is shown first and the others are listed
as "also reported by". That is "earliest we saw", not proof of who broke the story.
"""
from __future__ import annotations

import re
import sys
import xml.etree.ElementTree as ET
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from cwlib import FetchError, clip, cves_in, fetch, log, prov, strip_html, to_iso_datetime

FEEDS = [
    # id, publisher, site, feed url, kind
    ('thehackernews', 'The Hacker News', 'https://thehackernews.com', 'https://feeds.feedburner.com/TheHackersNews', 'report'),
    ('bleepingcomputer', 'BleepingComputer', 'https://www.bleepingcomputer.com', 'https://www.bleepingcomputer.com/feed/', 'report'),
    ('krebs', 'Krebs on Security', 'https://krebsonsecurity.com', 'https://krebsonsecurity.com/feed/', 'report'),
    ('securityweek', 'SecurityWeek', 'https://www.securityweek.com', 'https://www.securityweek.com/feed/', 'report'),
    ('darkreading', 'Dark Reading', 'https://www.darkreading.com', 'https://www.darkreading.com/rss.xml', 'report'),
    ('helpnet', 'Help Net Security', 'https://www.helpnetsecurity.com', 'https://www.helpnetsecurity.com/feed/', 'report'),
    ('cyberscoop', 'CyberScoop', 'https://cyberscoop.com', 'https://cyberscoop.com/feed/', 'report'),
    ('therecord', 'The Record', 'https://therecord.media', 'https://therecord.media/feed', 'report'),
    ('schneier', 'Schneier on Security', 'https://www.schneier.com', 'https://www.schneier.com/feed/atom/', 'analysis'),
    ('sansisc', 'SANS Internet Storm Center', 'https://isc.sans.edu', 'https://isc.sans.edu/rssfeed_full.xml', 'analysis'),
    ('ncsc-uk', 'UK National Cyber Security Centre', 'https://www.ncsc.gov.uk', 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml', 'advisory'),
    ('cert-eu', 'CERT-EU', 'https://cert.europa.eu', 'https://cert.europa.eu/publications/security-advisories-rss', 'advisory'),
]

KIND = {
    'report': ('REPORTED', 'MEDIUM', 'Reporting: a journalist\'s account, not a confirmation by the vendor or an authority'),
    'analysis': ('REPORTED', 'MEDIUM', 'Analysis or commentary by a researcher or an incident-handling community'),
    'advisory': ('OFFICIAL', 'HIGH', 'Official advisory or guidance from a national security agency'),
}

STOP = set('a an the and or of to in on for with from by at as is are was were be been it its this that these those new how why what who after before into over under about via your you our their has have had will can could may might more most than not no but vs says say said report reports'.split())
TRACKING = {'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref', 'ref_src', 'source'}


def canonical_url(u: str) -> str:
    p = urlparse(u.strip())
    q = [(k, v) for k, v in parse_qsl(p.query) if k.lower() not in TRACKING]
    host = p.netloc.lower().removeprefix('www.')
    return urlunparse(('https', host, p.path.rstrip('/'), '', urlencode(q), ''))


def tokens(title: str) -> set[str]:
    return {w for w in re.findall(r'[a-z0-9][a-z0-9\-\.]+', title.lower()) if w not in STOP and len(w) > 2}


def _t(el, *names):
    for n in names:
        for c in el:
            if c.tag.split('}')[-1] == n:
                return c
    return None


def parse_feed(xml_bytes: bytes) -> list[dict]:
    """RSS 2.0 or Atom. Returns title/link/date/summary/tags per entry."""
    root = ET.fromstring(xml_bytes)
    out = []
    for it in root.iter():
        name = it.tag.split('}')[-1]
        if name not in ('item', 'entry'):
            continue
        title = strip_html((_t(it, 'title').text if _t(it, 'title') is not None else '') or '')
        link = ''
        if name == 'item':
            le = _t(it, 'link')
            link = (le.text or '').strip() if le is not None else ''
            if not link:
                g = _t(it, 'guid')
                link = (g.text or '').strip() if g is not None and (g.text or '').startswith('http') else ''
        else:
            for c in it:
                if c.tag.split('}')[-1] == 'link' and c.get('rel', 'alternate') == 'alternate':
                    link = c.get('href', '')
                    break
        d = _t(it, 'pubDate', 'published', 'updated', 'date')
        date = to_iso_datetime(d.text if d is not None else None)
        desc = _t(it, 'description', 'summary', 'content', 'encoded')
        summary = strip_html(desc.text if desc is not None else '')
        tags = []
        for c in it:
            if c.tag.split('}')[-1] in ('category', 'subject') and (c.text or c.get('term')):
                tags.append(strip_html(c.text or c.get('term')))
        if title and link.startswith('http'):
            out.append({'title': title, 'link': link, 'date': date, 'summary': summary, 'tags': tags[:4]})
    return out


def normalise(entries: list[dict], feed: tuple, retrieved: str) -> list[dict]:
    fid, publisher, site, _url, kind = feed
    ver, conf, kind_text = KIND[kind]
    out = []
    for e in entries:
        text = e['title'] + ' ' + e['summary']
        rec = {
            'id': fid + '-' + re.sub(r'[^a-z0-9]+', '-', canonical_url(e['link']).lower())[-70:].strip('-'),
            'kind': kind,
            'title': clip(e['title'], 220),
            'publisher': publisher,
            'publisherSite': site,
            'excerpt': clip(e['summary'], 230),
            'tags': e['tags'],
            'cves': cves_in(text)[:6],
            'firstSeen': retrieved,
        }
        rec.update(prov(publisher, e['link'], (e['date'] or '')[:10] or None, ver, conf, retrieved))
        rec['publishedAt'] = e['date']
        out.append(rec)
    return out


def cluster(items: list[dict]) -> list[dict]:
    """Group items about the same story. Same canonical URL, a shared CVE number, or heavy headline overlap."""
    items = sorted(items, key=lambda r: (r.get('publishedAt') or r['published'] or '', r['id']))
    groups: list[dict] = []
    for it in items:
        tk = tokens(it['title'])
        placed = False
        for g in groups:
            if g['primary']['publisher'] == it['publisher']:
                if canonical_url(g['primary']['url']) == canonical_url(it['url']):
                    placed = True
                    break
                continue
            shared_cve = set(it['cves']) & set(g['cves'])
            inter = len(tk & g['tokens'])
            union = len(tk | g['tokens']) or 1
            same = inter >= 4 and inter / union >= 0.5
            close = (it.get('published') or '0') >= (g['primary'].get('published') or '0')
            if (shared_cve and len(shared_cve) >= 1 and inter >= 2) or same:
                if close and not any(a['publisher'] == it['publisher'] for a in g['also']):
                    g['also'].append({'publisher': it['publisher'], 'url': it['url'], 'title': it['title'], 'published': it['published'], 'kind': it['kind']})
                placed = True
                break
        if not placed:
            groups.append({'primary': it, 'tokens': tk, 'cves': set(it['cves']), 'also': []})
    out = []
    for g in groups:
        p = dict(g['primary'])
        p['also'] = g['also']
        out.append(p)
    out.sort(key=lambda r: (r.get('publishedAt') or r['published'] or ''), reverse=True)
    return out


def fetch_all(retrieved: str) -> tuple[list[dict], list[dict]]:
    items, status = [], []
    for feed in FEEDS:
        fid, publisher, _site, url, kind = feed
        try:
            xml = fetch(url, timeout=60, retries=2, backoff=4.0)
            norm = normalise(parse_feed(xml), feed, retrieved)
            items += norm
            status.append({'id': fid, 'publisher': publisher, 'url': url, 'kind': kind, 'ok': True, 'items': len(norm)})
            log(f'  {publisher}: {len(norm)}')
        except (FetchError, ET.ParseError) as e:
            status.append({'id': fid, 'publisher': publisher, 'url': url, 'kind': kind, 'ok': False, 'error': str(e)[:140], 'items': 0})
            log(f'  {publisher}: FAILED {e}')
    return items, status


def cmd_fetch():
    from cwlib import save_raw, today
    its, st = fetch_all(today())
    save_raw('news-fetch.json', __import__('json').dumps({'items': its, 'status': st}))
    log(f'{len(its)} items from {sum(1 for s in st if s["ok"])} of {len(st)} feeds')


if __name__ == '__main__' and len(sys.argv) > 1 and sys.argv[1] == 'fetch':
    cmd_fetch()
elif __name__ == '__main__':
    its, st = fetch_all('2026-11-25')
    cl = cluster(its)
    print(len(its), '->', len(cl), 'stories;', sum(1 for c in cl if c['also']), 'with multiple outlets')
    for c in cl[:3]:
        print(c['publisher'], '|', c['title'], '|', c['published'], [a['publisher'] for a in c['also']])
