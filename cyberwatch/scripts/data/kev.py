"""CISA Known Exploited Vulnerabilities (KEV) catalogue and the MITRE CWE list.

KEV is CISA's list of CVEs for which it has evidence of exploitation in the wild. Being listed is stronger than a high CVSS
score: it means somebody has used the flaw. Not being listed does not mean a flaw is unexploited.
CWE (Common Weakness Enumeration, MITRE) names the class of mistake behind a vulnerability, e.g. CWE-79 cross-site scripting.
"""
from __future__ import annotations

import io
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

from cwlib import clip, fetch, fetch_json, log, prov, save_raw

KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'
CWE_URL = 'https://cwe.mitre.org/data/xml/cwec_latest.xml.zip'


def compact_kev(raw: dict, retrieved: str | None = None) -> dict:
    rows = []
    for v in raw.get('vulnerabilities', []):
        cid = v.get('cveID')
        if not cid:
            continue
        rec = {
            'id': cid,
            'vendor': v.get('vendorProject'),
            'product': v.get('product'),
            'name': v.get('vulnerabilityName'),
            'added': v.get('dateAdded'),
            'due': v.get('dueDate') or None,
            'ransomware': v.get('knownRansomwareCampaignUse') == 'Known',
            'cwes': [c for c in (v.get('cwes') or []) if c.startswith('CWE-')],
            'summary': clip(v.get('shortDescription') or '', 420),
            'action': clip(v.get('requiredAction') or '', 260),
        }
        rec.update(prov('CISA Known Exploited Vulnerabilities Catalog', f'https://nvd.nist.gov/vuln/detail/{cid}', v.get('dateAdded'), 'OFFICIAL', 'HIGH', retrieved))
        rows.append(rec)
    rows.sort(key=lambda r: (r['added'] or '', r['id']), reverse=True)
    return {
        'catalogVersion': raw.get('catalogVersion'),
        'dateReleased': (raw.get('dateReleased') or '')[:10],
        'count': len(rows),
        'catalogUrl': 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
        'items': rows,
    }


def parse_cwe_xml(xml_bytes: bytes) -> list[dict]:
    root = ET.fromstring(xml_bytes)
    ns = re.match(r'\{(.*)\}', root.tag)
    q = (lambda t: f'{{{ns.group(1)}}}{t}') if ns else (lambda t: t)
    out = []
    for w in root.iter(q('Weakness')):
        wid = w.get('ID')
        if not wid:
            continue
        d = w.find(q('Description'))
        out.append({'id': f'CWE-{wid}', 'name': w.get('Name'), 'abstraction': w.get('Abstraction'),
                    'summary': clip((d.text or '').strip(), 300) if d is not None else ''})
    out.sort(key=lambda r: int(r['id'][4:]))
    return out


def fetch_kev() -> dict:
    log('KEV…')
    d = fetch_json(KEV_URL, timeout=120)
    save_raw('kev.json', __import__('json').dumps(d))
    return d


def fetch_cwe() -> list[dict]:
    log('CWE…')
    z = zipfile.ZipFile(io.BytesIO(fetch(CWE_URL, timeout=180)))
    name = [n for n in z.namelist() if n.endswith('.xml')][0]
    rows = parse_cwe_xml(z.read(name))
    save_raw('cwe.json', __import__('json').dumps(rows))
    return rows


if __name__ == '__main__':
    k = compact_kev(fetch_kev())
    print(k['count'], k['dateReleased'])
    c = fetch_cwe()
    print(len(c), c[:2])
