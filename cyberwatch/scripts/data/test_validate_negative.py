"""The validator must fail when the promises are broken. Each case copies the real data, breaks one thing, and expects a failure."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / 'public' / 'data'
VALIDATOR = Path(__file__).resolve().parent / 'validate_data.py'


def run(dirp: Path):
    return subprocess.run([sys.executable, '-I', str(VALIDATOR), str(dirp)], capture_output=True, text=True)


class Negative(unittest.TestCase):
    def broken(self, fname, mutate):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t) / 'data'
            shutil.copytree(DATA, d)
            obj = json.loads((d / fname).read_text())
            mutate(obj)
            (d / fname).write_text(json.dumps(obj))
            return run(d)

    def test_real_data_passes(self):
        r = run(DATA)
        self.assertEqual(r.returncode, 0, r.stdout)

    def fails(self, fname, mutate, expect):
        r = self.broken(fname, mutate)
        self.assertNotEqual(r.returncode, 0, 'validator accepted broken data')
        self.assertIn(expect, r.stdout)

    def test_missing_source_url(self):
        self.fails('kev.json', lambda o: o['items'][0].update(url='not a url'), 'url is not http')

    def test_unknown_verification(self):
        self.fails('news.json', lambda o: o['items'][0].update(verification='TRUSTED'), 'unknown verification')

    def test_news_cannot_claim_official(self):
        def m(o):
            s = next(i for i in o['items'] if i['kind'] == 'report')
            s.update(verification='OFFICIAL', confidence='HIGH')
        self.fails('news.json', m, 'must be labelled REPORTED')

    def test_cvss_out_of_range(self):
        self.fails('vulns.json', lambda o: o['items'][0]['cvss'].update(score=11.5), 'out of range')

    def test_published_after_retrieved(self):
        self.fails('advisories.json', lambda o: o['items'][0].update(published='2099-01-01'), 'after retrieved')

    def test_count_mismatch_with_manifest(self):
        self.fails('manifest.json', lambda o: o['counts'].update(kev=1), 'manifest: count kev')

    def test_duplicate_ids(self):
        def m(o):
            o['items'].append(dict(o['items'][0]))
            o['count'] = len(o['items'])
        self.fails('kev.json', m, 'duplicate id')

    def test_story_lists_its_own_publisher_as_also(self):
        def m(o):
            s = next(i for i in o['items'] if i['also'])
            s['also'][0]['publisher'] = s['publisher']
        self.fails('news.json', m, 'appears twice')

    def test_timeline_must_be_sorted(self):
        def m(o):
            o['items'][0], o['items'][-1] = o['items'][-1], o['items'][0]
        self.fails('timeline.json', m, 'not sorted')

    def test_bare_wikidata_id_as_name(self):
        self.fails('incidents.json', lambda o: o['events']['items'][0].update(name='Q12345'), 'bare Wikidata id')


if __name__ == '__main__':
    unittest.main(verbosity=1)
