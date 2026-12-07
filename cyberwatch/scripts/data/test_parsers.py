"""Unit tests for the parsers and the de-duplication. Fixtures are small and written by hand in the shape of the real responses.
Nothing here touches the network."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import certin, cwlib, feeds, incidents, kev, nvd  # noqa: E402

NVD_ITEM = {'cve': {
    'id': 'CVE-2099-0001', 'published': '2099-01-02T10:00:00.000', 'lastModified': '2099-01-05T10:00:00.000', 'vulnStatus': 'Analyzed',
    'descriptions': [{'lang': 'es', 'value': 'hola'}, {'lang': 'en', 'value': 'A test flaw.\n  Two lines.'}],
    'metrics': {
        'cvssMetricV31': [
            {'source': 'vendor@example', 'type': 'Secondary', 'cvssData': {'version': '3.1', 'baseScore': 5.0, 'baseSeverity': 'MEDIUM', 'vectorString': 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N'}},
            {'source': 'nvd@nist.gov', 'type': 'Primary', 'cvssData': {'version': '3.1', 'baseScore': 9.8, 'baseSeverity': 'CRITICAL', 'vectorString': 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H'}}],
        'cvssMetricV2': [{'type': 'Primary', 'baseSeverity': 'HIGH', 'cvssData': {'baseScore': 7.5, 'vectorString': 'AV:N/AC:L/Au:N/C:P/I:P/A:P'}}],
    },
    'weaknesses': [{'description': [{'lang': 'en', 'value': 'CWE-79'}, {'lang': 'en', 'value': 'NVD-CWE-Other'}]}],
    'configurations': [{'nodes': [{'cpeMatch': [
        {'vulnerable': True, 'criteria': 'cpe:2.3:a:acme:widget_server:*:*:*:*:*:*:*:*', 'versionStartIncluding': '1.0', 'versionEndExcluding': '1.4.2'},
        {'vulnerable': False, 'criteria': 'cpe:2.3:o:acme:os:1.0:*:*:*:*:*:*:*'},
        {'vulnerable': True, 'criteria': 'cpe:2.3:a:acme:other:2.1:*:*:*:*:*:*:*'}]}]}],
    'references': [{'url': 'https://example.org/blog', 'tags': []}, {'url': 'https://example.org/advisory', 'tags': ['Vendor Advisory']}, {'url': 'ftp://nope', 'tags': []}],
    'cisaExploitAdd': '2099-01-06', 'cisaActionDue': '2099-01-27', 'cisaRequiredAction': 'Apply updates.'}}


class Nvd(unittest.TestCase):
    def test_parse(self):
        r = nvd.parse_cve(NVD_ITEM, '2099-02-01')
        self.assertEqual(r['published'], '2099-01-02')
        self.assertEqual(r['description'], 'A test flaw. Two lines.')
        self.assertEqual(r['cwes'], ['CWE-79'])  # NVD-CWE-Other is not a CWE and is dropped
        self.assertEqual(r['verification'], 'OFFICIAL')
        self.assertEqual(r['retrieved'], '2099-02-01')
        self.assertEqual(r['url'], 'https://nvd.nist.gov/vuln/detail/CVE-2099-0001')
        self.assertEqual(r['kev']['added'], '2099-01-06')

    def test_cvss_prefers_newest_version_then_nvd_primary(self):
        c = nvd.pick_cvss(NVD_ITEM['cve']['metrics'])
        self.assertEqual((c['version'], c['score'], c['severity'], c['scoredBy']), ('3.1', 9.8, 'CRITICAL', 'NVD'))
        self.assertIsNone(nvd.pick_cvss({}))
        v2 = nvd.pick_cvss({'cvssMetricV2': NVD_ITEM['cve']['metrics']['cvssMetricV2']})
        self.assertEqual((v2['version'], v2['severity']), ('2.0', 'HIGH'))

    def test_affected_ranges_and_non_vulnerable_skipped(self):
        a = nvd.affected(NVD_ITEM['cve']['configurations'])
        self.assertEqual([(x['vendor'], x['product']) for x in a], [('acme', 'widget server'), ('acme', 'other')])
        self.assertEqual(a[0]['versions'], ['≥ 1.0 and < 1.4.2'])
        self.assertEqual(a[1]['versions'], ['= 2.1'])

    def test_references_ranked_and_filtered(self):
        refs = nvd.pick_refs(NVD_ITEM['cve']['references'])
        self.assertEqual(refs[0]['url'], 'https://example.org/advisory')
        self.assertTrue(all(r['url'].startswith('http') for r in refs))

    def test_month_ranges_are_contiguous_and_ordered(self):
        r = nvd.month_ranges(14)
        self.assertEqual(len(r), 14)
        keys = [k for _, _, k in r]
        self.assertEqual(keys, sorted(keys))
        for (_, e1, _), (s2, _, _) in zip(r, r[1:]):
            self.assertEqual((s2 - e1).total_seconds(), 1)


class Kev(unittest.TestCase):
    def test_compact(self):
        raw = {'catalogVersion': '2099.01.01', 'dateReleased': '2099-01-01T00:00:00.000Z', 'vulnerabilities': [
            {'cveID': 'CVE-2099-0001', 'vendorProject': 'Acme', 'product': 'Widget', 'vulnerabilityName': 'Acme Widget flaw', 'dateAdded': '2099-01-01',
             'shortDescription': 'x' * 900, 'requiredAction': 'Patch', 'dueDate': '2099-01-22', 'knownRansomwareCampaignUse': 'Known', 'cwes': ['CWE-79', 'bad']},
            {'cveID': 'CVE-2098-0002', 'vendorProject': 'B', 'product': 'P', 'vulnerabilityName': 'n', 'dateAdded': '2098-05-05', 'shortDescription': 's',
             'requiredAction': 'a', 'dueDate': '', 'knownRansomwareCampaignUse': 'Unknown', 'cwes': []},
            {'vendorProject': 'no id'}]}
        k = kev.compact_kev(raw, '2099-02-01')
        self.assertEqual(k['count'], 2)
        self.assertEqual(k['items'][0]['id'], 'CVE-2099-0001')  # newest first
        self.assertTrue(k['items'][0]['ransomware'])
        self.assertFalse(k['items'][1]['ransomware'])
        self.assertEqual(k['items'][0]['cwes'], ['CWE-79'])
        self.assertLessEqual(len(k['items'][0]['summary']), 421)
        self.assertIsNone(k['items'][1]['due'])

    def test_cwe_xml(self):
        xml = b'<Weakness_Catalog xmlns="http://cwe.mitre.org/cwe-7"><Weaknesses><Weakness ID="79" Name="Cross-site Scripting" Abstraction="Base"><Description>Bad neutralisation.</Description></Weakness><Weakness ID="20" Name="Input Validation" Abstraction="Class"/></Weaknesses></Weakness_Catalog>'
        rows = kev.parse_cwe_xml(xml)
        self.assertEqual([r['id'] for r in rows], ['CWE-20', 'CWE-79'])
        self.assertEqual(rows[1]['summary'], 'Bad neutralisation.')


ADVISORY_HTML = b'''<html><body><p>Advisories</p>
<table><tr><td>CERT-In Advisory</td></tr><tr><td>CIAD-2099-0007</td></tr><tr><td>Multiple Vulnerabilities in Acme Widget (CVE-2099-1111)</td></tr>
<tr><td>Original Issue Date: March 3, 2099</td></tr><tr><td>Severity Rating: High</td></tr><tr><td>Description</td></tr>
<tr><td>Multiple vulnerabilities have been reported in Acme Widget which could allow a remote attacker to execute arbitrary code on the affected system, see also CVE-2099-2222.</td></tr>
<tr><td>Recommended Actions</td></tr><tr><td>Apply the appropriate updates as mentioned by the vendor in their security bulletin published recently for all supported versions.</td></tr>
<tr><td>References</td></tr><tr><td><a href="https://vendor.example/bulletin">bulletin</a> <a href="http://www.first.org/">FIRST</a></td></tr>
<tr><td>Disclaimer</td></tr><tr><td>never shown</td></tr></table></body></html>'''


class CertIn(unittest.TestCase):
    def test_list(self):
        self.assertEqual(certin.parse_list('a VLCODE=CIAD-2099-0002 b VLCODE=CIAD-2099-0001 c VLCODE=CIAD-2099-0002'), ['CIAD-2099-0002', 'CIAD-2099-0001'])

    def test_advisory(self):
        r = certin.parse_advisory(ADVISORY_HTML, 'CIAD-2099-0007', '2099-03-04')
        self.assertEqual(r['title'], 'Multiple Vulnerabilities in Acme Widget (CVE-2099-1111)')
        self.assertEqual((r['issued'], r['severity']), ('2099-03-03', 'High'))
        self.assertEqual(r['cves'], ['CVE-2099-1111', 'CVE-2099-2222'])
        self.assertIn('Software vulnerability', r['categories'])
        self.assertNotIn('never shown', r['summary'])
        self.assertEqual(r['externalReferences'], ['https://vendor.example/bulletin'])  # the FIRST footer link is boilerplate
        self.assertEqual(r['verification'], 'OFFICIAL')

    def test_missing_page_is_none(self):
        self.assertIsNone(certin.parse_advisory(b'<p>Page Requested Currently Not available</p>', 'CIAD-2099-0009'))


RSS = b'''<?xml version="1.0"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
<item><title>Hackers exploit CVE-2099-1111 in Acme Widget servers</title><link>https://a.example/p/1?utm_source=x</link><pubDate>Tue, 24 Nov 2099 10:00:00 GMT</pubDate>
<description>&lt;p&gt;Attackers are exploiting a flaw in Acme Widget.&lt;/p&gt;</description><category>Vulnerability</category></item>
<item><title>No link here</title></item></channel></rss>'''
ATOM = b'''<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Acme Widget zero-day CVE-2099-1111 exploited in the wild</title>
<link rel="alternate" href="https://b.example/2099/acme"/><updated>2099-11-24T12:30:00Z</updated><summary>Details.</summary></entry></feed>'''


class Feeds(unittest.TestCase):
    def test_rss_and_atom(self):
        a = feeds.parse_feed(RSS)
        self.assertEqual(len(a), 1)  # the item without a link is dropped
        self.assertEqual(a[0]['summary'], 'Attackers are exploiting a flaw in Acme Widget.')
        self.assertEqual(a[0]['date'], '2099-11-24T10:00:00Z')
        b = feeds.parse_feed(ATOM)
        self.assertEqual(b[0]['link'], 'https://b.example/2099/acme')

    def test_canonical_url_strips_tracking(self):
        self.assertEqual(feeds.canonical_url('https://www.A.example/p/1/?utm_source=x&id=3'), 'https://a.example/p/1?id=3')

    def test_cluster_groups_same_story_across_publishers_and_labels(self):
        fa = ('a', 'Outlet A', 'https://a.example', 'u', 'report')
        fb = ('b', 'Outlet B', 'https://b.example', 'u', 'report')
        fc = ('c', 'Agency C', 'https://c.example', 'u', 'advisory')
        items = feeds.normalise(feeds.parse_feed(RSS), fa, '2099-11-25') + feeds.normalise(feeds.parse_feed(ATOM), fb, '2099-11-25')
        items += feeds.normalise([{'title': 'Unrelated report on phishing kits', 'link': 'https://a.example/p/2', 'date': '2099-11-24T09:00:00Z', 'summary': '', 'tags': []}], fa, '2099-11-25')
        items += feeds.normalise([{'title': 'Patch Acme Widget now', 'link': 'https://c.example/a/1', 'date': '2099-11-25T09:00:00Z', 'summary': 'See CVE-2099-1111 for details of the flaw.', 'tags': []}], fc, '2099-11-25')
        groups = feeds.cluster(items)
        story = next(g for g in groups if 'Acme' in g['title'] and g['publisher'] == 'Outlet A')
        self.assertEqual(sorted(x['publisher'] for x in story['also']), ['Agency C', 'Outlet B'])
        self.assertEqual(len(groups), 2)
        self.assertEqual(story['verification'], 'REPORTED')  # reporting never becomes OFFICIAL by being grouped with an advisory
        self.assertEqual(next(x for x in story['also'] if x['publisher'] == 'Agency C')['kind'], 'advisory')

    def test_same_url_twice_from_one_outlet_is_one_story(self):
        fa = ('a', 'Outlet A', 'https://a.example', 'u', 'report')
        e = {'title': 'Same story', 'link': 'https://a.example/x', 'date': '2099-11-24T09:00:00Z', 'summary': '', 'tags': []}
        e2 = dict(e, link='https://a.example/x?utm_campaign=z')
        g = feeds.cluster(feeds.normalise([e], fa, '2099-11-25') + feeds.normalise([e2], fa, '2099-11-25'))
        self.assertEqual(len(g), 1)


class Incidents(unittest.TestCase):
    def test_hibp_excludes_fabricated_and_sensitive(self):
        raw = [
            {'Name': 'Real', 'Title': 'Real Site', 'Domain': 'real.example', 'BreachDate': '2020-01-01', 'AddedDate': '2020-02-02T00:00:00Z', 'PwnCount': 10,
             'DataClasses': ['Emails'], 'IsVerified': True, 'IsFabricated': False, 'IsSensitive': False, 'IsRetired': False, 'Description': '<b>Bold</b> text'},
            {'Name': 'Fake', 'AddedDate': '2020-02-02T00:00:00Z', 'IsFabricated': True},
            {'Name': 'Sens', 'AddedDate': '2020-02-02T00:00:00Z', 'IsSensitive': True},
            {'Name': 'Unv', 'Title': 'Unverified', 'AddedDate': '2021-02-02T00:00:00Z', 'PwnCount': 5, 'IsVerified': False, 'Description': ''}]
        out = incidents.compact_hibp(raw, '2021-03-03')
        self.assertEqual(out['count'], 2)
        self.assertEqual(out['excluded'], {'fabricated': 1, 'sensitive': 1})
        by = {r['name']: r for r in out['items']}
        self.assertEqual(by['Real Site']['description'], 'Bold text')
        self.assertEqual((by['Real Site']['confidence'], by['Unverified']['confidence']), ('MEDIUM', 'LOW'))
        self.assertTrue(all(r['verification'] == 'COMMUNITY' for r in out['items']))

    def test_wikidata_skips_unlabelled_and_undated_and_sets_precision(self):
        def row(q, label, date, country=None, art=None):
            r = {'e': {'value': 'http://www.wikidata.org/entity/' + q}, 'eLabel': {'value': label}, 'kind': {'value': 'cyberattack'}}
            if date:
                r['date'] = {'value': date}
            if country:
                r['countryLabel'] = {'value': country}
                r['iso'] = {'value': '356'}
                r['alpha2'] = {'value': 'IN'}
            if art:
                r['article'] = {'value': art}
            return r
        rows = [row('Q1', 'Event A', '2020-05-17T00:00:00Z', 'India', 'https://en.wikipedia.org/wiki/A'), row('Q2', 'Q2', '2020-01-01T00:00:00Z'),
                row('Q3', 'Undated', None), row('Q4', 'Year only', '2015-01-01T00:00:00Z'), row('Q1', 'Event A', '2020-05-17T00:00:00Z', 'India')]
        out = incidents.compact_wikidata(rows, '2021-01-01')
        self.assertEqual([i['qid'] for i in out['items']], ['Q1', 'Q4'])
        a = out['items'][0]
        self.assertEqual((a['precision'], a['confidence'], len(a['countries'])), ('day', 'MEDIUM', 1))
        self.assertEqual((out['items'][1]['precision'], out['items'][1]['confidence']), ('approx', 'LOW'))


class Lib(unittest.TestCase):
    def test_dates(self):
        self.assertEqual(cwlib.to_iso_date('November 20, 2026'), '2026-11-20')
        self.assertEqual(cwlib.to_iso_date('Tue, 24 Nov 2026 10:00:00 GMT'), '2026-11-24')
        self.assertEqual(cwlib.to_iso_date('2026-11-24T10:00:00Z'), '2026-11-24')
        self.assertIsNone(cwlib.to_iso_date('not a date'))
        self.assertIsNone(cwlib.to_iso_date(None))

    def test_clip_never_cuts_a_word(self):
        out = cwlib.clip('alpha beta gamma delta', 12)
        self.assertEqual(out, 'alpha beta…')
        self.assertEqual(cwlib.clip('short', 12), 'short')

    def test_cves_in_dedupes_and_uppercases(self):
        self.assertEqual(cwlib.cves_in('cve-2021-44228 and CVE-2021-44228, CVE-2022-0001'), ['CVE-2021-44228', 'CVE-2022-0001'])

    def test_prov_rejects_unknown_vocabulary(self):
        with self.assertRaises(AssertionError):
            cwlib.prov('s', 'https://x', '2020-01-01', 'TRUSTME', 'HIGH')


if __name__ == '__main__':
    unittest.main(verbosity=1)
