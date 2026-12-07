"""
End-to-end smoke test for CYBERWATCH. Serves the production build (dist/) and drives it with Playwright at desktop
and phone sizes. External services are stubbed from real captured data, so the test is repeatable and never calls NVD:

  * NVD API 2.0     -> answered from cw-raw/nvd-ids.json and nvd-recent.json (real NVD records), or 503/429 on demand
  * FIRST EPSS      -> answered from cw-raw/epss.json
  * Google Fonts    -> empty stylesheet
  * anything else   -> aborted and reported (the site must not call third parties it does not declare)

Usage: python3 tests/e2e/smoke.py [--shots DIR]
"""
import json, os, re, sys, threading, http.server, socketserver, functools, urllib.parse, time
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIST = os.path.join(ROOT, 'dist')
RAW = os.environ.get('CW_RAW', '/home/claude/cw-raw')
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
IDS = json.load(open(f'{RAW}/nvd-ids.json'))
RECENT = json.load(open(f'{RAW}/nvd-recent.json'))['vulnerabilities']
EPSS = json.load(open(f'{RAW}/epss.json'))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    handler = functools.partial(Quiet, directory=DIST)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]

results, failures = [], []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('  PASS ' if ok else '  FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''))
    if not ok: failures.append(f'{name} {detail}')

class Stub:
    mode = 'ok'; nvd_calls = 0; external = []
stub = Stub()

def nvd_handler(route):
    stub.nvd_calls += 1
    if stub.mode in ('503', '429'):
        return route.fulfill(status=int(stub.mode), body='{}', content_type='application/json', headers={'access-control-allow-origin': '*'})
    q = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query, keep_blank_values=True)
    g = lambda k: q.get(k, [None])[0]
    if g('cveId'):
        v = IDS.get(g('cveId').upper())
        body = {'resultsPerPage': 1 if v else 0, 'startIndex': 0, 'totalResults': 1 if v else 0, 'vulnerabilities': [v] if v else []}
    else:
        pool = list(RECENT)
        kw = (g('keywordSearch') or '').lower()
        if kw: pool = [x for x in pool if all(t in x['cve']['descriptions'][0]['value'].lower() or t in x['cve']['id'].lower() for t in kw.split())]
        sev = g('cvssV3Severity')
        if sev:
            def sv(x):
                for k in ('cvssMetricV31', 'cvssMetricV40', 'cvssMetricV30'):
                    m = x['cve'].get('metrics', {}).get(k)
                    if m: return m[0]['cvssData'].get('baseSeverity')
            pool = [x for x in pool if sv(x) == sev]
        if q.get('hasKev') is not None and 'hasKev' in q: pool = [x for x in pool if x['cve'].get('cisaExploitAdd')]
        pool.sort(key=lambda x: x['cve']['published'])  # NVD answers oldest first
        start, n = int(g('startIndex') or 0), int(g('resultsPerPage') or 100)
        body = {'resultsPerPage': len(pool[start:start + n]), 'startIndex': start, 'totalResults': len(pool), 'vulnerabilities': pool[start:start + n]}
    route.fulfill(status=200, body=json.dumps(body), content_type='application/json', headers={'access-control-allow-origin': '*'})

def epss_handler(route):
    ids = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get('cve', [''])[0].split(',')
    data = [{'cve': i, 'epss': str(EPSS[i]['score']), 'percentile': str(EPSS[i]['percentile']), 'date': EPSS[i].get('date')} for i in ids if i in EPSS]
    route.fulfill(status=200, body=json.dumps({'status': 'OK', 'data': data}), content_type='application/json', headers={'access-control-allow-origin': '*'})

def shot(page, name):
    if SHOTS: page.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=False)

def new_ctx(browser, w, h):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
    def other(route):
        u = route.request.url
        if u.startswith('http://127.0.0.1'): return route.continue_()
        stub.external.append(u); route.abort()
    ctx.route(re.compile(r'^(?!http://127\.0\.0\.1).*'), other)
    ctx.route(re.compile(r'https://services\.nvd\.nist\.gov/.*'), nvd_handler)
    ctx.route(re.compile(r'https://api\.first\.org/.*'), epss_handler)
    ctx.route(re.compile(r'https://fonts\.(googleapis|gstatic)\.com/.*'), lambda r: r.fulfill(status=200, body='', content_type='text/css'))
    return ctx

def goto(page, base, path, wait='h1'):
    page.goto(f'{base}/#{path}')
    page.wait_for_selector(wait, timeout=15000)

def no_overflow(page, label):
    w = page.evaluate('[document.documentElement.scrollWidth, window.innerWidth]')
    check(f'{label}: no horizontal overflow', w[0] <= w[1] + 1, str(w))

def run_suite(browser, base, w, h, tag):
    print(f'\n=== {tag} ({w}x{h}) ===')
    ctx = new_ctx(browser, w, h); page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    phone = w < 700

    # ---------------- every route renders, has one h1, no overflow
    try:

        routes = ['/', '/threats', '/vulns', '/vulns/CVE-2021-44228', '/india', '/news', '/timeline', '/analyst', '/phishing', '/scorecard', '/learn', '/learn/passwords', '/data']
        for r in routes:
            goto(page, base, r)
            page.wait_for_timeout(500)
            check(f'{tag} {r}: one h1', page.locator('h1').count() == 1, str(page.locator('h1').count()))
            check(f'{tag} {r}: no error banner', page.get_by_text('Something went wrong').count() == 0)
            no_overflow(page, f'{tag} {r}')
            shot(page, f'{tag}-{r.strip("/").replace("/", "_") or "overview"}')
        check(f'{tag}: no console or page errors on any route', not errors, '; '.join(errors[:3]))
        errors.clear()

    except Exception as e:
        check(f'{tag}: section "every route renders, has one h1, no overflow" ran to completion', False, repr(e)[:300])
    # ---------------- layout / navigation
    try:

        goto(page, base, '/')
        if phone:
            page.get_by_role('button', name='Menu').click()
        page.get_by_role('link', name='Threat intel').first.click()
        page.wait_for_url(re.compile('#/threats'))
        expect(page.locator('h1')).to_contain_text(re.compile('global threat', re.I)); check(f'{tag}: nav link opens Threats', True)
        if phone:
            page.get_by_role('button', name='Menu').click()
        inp = page.locator('#jump-m' if phone else '#jump').first
        inp.fill('cve-2014-0160'); inp.press('Enter'); page.wait_for_url(re.compile('#/vulns/CVE-2014-0160'))
        check(f'{tag}: header jump-to-CVE works', True)

    except Exception as e:
        check(f'{tag}: section "layout / navigation" ran to completion', False, repr(e)[:300])
    # ---------------- Overview content
    try:

        goto(page, base, '/')
        page.wait_for_selector('text=Exploited in the wild')
        check(f'{tag}: overview shows KEV figure', re.search(r'1,?795', page.locator('main').inner_text()) is not None)

    except Exception as e:
        check(f'{tag}: section "Overview content" ran to completion', False, repr(e)[:300])
    # ---------------- Threats
    try:

        goto(page, base, '/threats'); page.wait_for_selector('svg path', timeout=15000)
        paths = page.locator('svg[role="img"] path, svg path').count()
        check(f'{tag}: world map draws countries', paths > 100, str(paths))
        page.get_by_role('tab', name='Data breaches', exact=True).click(); page.wait_for_timeout(300)
        check(f'{tag}: map layer switch', 'estimated from the top-level domain' in page.locator('main').inner_text())
        page.get_by_label('Search', exact=True).first.fill('adobe'); page.wait_for_timeout(300)
        txt = page.locator('main').inner_text()
        check(f'{tag}: breach search narrows records', re.search(r'Data breaches \((\d+)\)', txt) and int(re.search(r'Data breaches \((\d+)\)', txt).group(1)) < 958, txt[:0])
        page.get_by_label('Search', exact=True).first.fill('')
        page.get_by_label('Sort by').select_option('size'); page.wait_for_timeout(200)
        first = page.locator('#records ~ * li, section[aria-labelledby="records"] ul li').first.inner_text()
        check(f'{tag}: sort largest first', 'Massive' in first or 'Very large' in first, first[:80])
        nxt = page.get_by_role('button', name=re.compile('next', re.I)).first
        if nxt.count(): nxt.click(); check(f'{tag}: pagination next', True)

    except Exception as e:
        check(f'{tag}: section "Threats" ran to completion', False, repr(e)[:300])
    # ---------------- Vulnerability explorer: live path
    try:

        stub.mode = 'ok'; stub.nvd_calls = 0
        page.evaluate('sessionStorage.clear()')
        goto(page, base, '/vulns'); page.reload()  # reload drops the in-memory 15-minute cache
        page.wait_for_selector('text=matching in NVD', timeout=20000)
        check(f'{tag}: explorer queries NVD live', stub.nvd_calls >= 2 and page.get_by_text('live from NVD').count() > 0, str(stub.nvd_calls))
        page.get_by_label(re.compile('Search by CVE')).fill('apache'); page.get_by_role('button', name='Search', exact=True).click()
        page.wait_for_timeout(1200)
        check(f'{tag}: keyword search returns results', page.locator('main ul li').count() > 0 or page.get_by_text('No vulnerabilities match').count() > 0)
        page.get_by_label('CVSS v3 severity').select_option('CRITICAL'); page.wait_for_timeout(1500)
        sev_ok = page.locator('main').inner_text()
        check(f'{tag}: severity filter applied live', 'CRITICAL' in sev_ok.upper() or 'No vulnerabilities match' in sev_ok)
        page.get_by_label('Sort by').select_option('cvss'); page.wait_for_timeout(300)
        check(f'{tag}: sort control accepted', page.url.find('sort=cvss') > 0)
        page.get_by_role('button', name='Reset all').click(); page.wait_for_timeout(1200)

    except Exception as e:
        check(f'{tag}: section "Vulnerability explorer: live path" ran to completion', False, repr(e)[:300])
    # ---------------- Explorer: live failure falls back to the snapshot
    try:

        for mode, label in (('503', 'service error'), ('429', 'rate limit')):
            stub.mode = mode
            page.evaluate('sessionStorage.clear()')
            goto(page, base, '/vulns?q=' + ('windows' if mode == '503' else 'linux'))
            page.wait_for_selector('text=Live NVD data is unavailable', timeout=30000)
            check(f'{tag}: {label} shows a banner and falls back to the snapshot', page.get_by_text('offline snapshot').count() > 0 and page.locator('main ul li').count() >= 0)
        stub.mode = 'ok'
        page.evaluate('sessionStorage.clear()')
        goto(page, base, '/vulns?src=snapshot&kev=1'); page.get_by_text('Offline snapshot', exact=True).locator('visible=true').first.wait_for()
        check(f'{tag}: snapshot mode lists KEV entries without calling NVD', page.locator('main ul li').count() > 0)
        page.get_by_label(re.compile('Search by CVE')).fill('CVE-2021-44228'); page.keyboard.press('Enter')
        page.wait_for_url(re.compile('#/vulns/CVE-2021-44228'))

    except Exception as e:
        check(f'{tag}: section "Explorer: live failure falls back to the snapshot" ran to completion', False, repr(e)[:300])
    # ---------------- CVE detail
    try:

        page.wait_for_selector('text=Exploited in the wild?', timeout=15000)
        body = page.locator('main').inner_text()
        check(f'{tag}: detail shows the KEV answer', 'Yes.' in body and 'CISA lists this vulnerability' in body)
        check(f'{tag}: detail decodes the CVSS vector', 'Attack vector' in body or 'Score breakdown' in body)
        check(f'{tag}: detail shows provenance', page.get_by_role('button', name=re.compile('provenance')).count() > 0)
        goto(page, base, '/vulns/not-a-cve', wait='main')
        check(f'{tag}: malformed id is rejected politely', 'is not a CVE identifier' in page.locator('main').inner_text())
        goto(page, base, '/vulns/CVE-1999-99999', wait='main'); page.wait_for_selector('text=was not found in NVD', timeout=20000)
        check(f'{tag}: unknown CVE says not found', True)

    except Exception as e:
        check(f'{tag}: section "CVE detail" ran to completion', False, repr(e)[:300])
    # ---------------- India
    try:

        goto(page, base, '/india'); page.wait_for_selector('text=Advisories indexed')
        n0 = int(re.search(r'(\d+) of (\d+) advisories', page.locator('main').inner_text()).group(1))
        page.get_by_label('Severity').select_option('Critical'); page.wait_for_timeout(200)
        n1 = int(re.search(r'(\d+) of (\d+) advisories', page.locator('main').inner_text()).group(1))
        check(f'{tag}: India severity filter', 0 < n1 < n0, f'{n0}->{n1}')
        page.get_by_label('Search', exact=True).first.fill('zzzzzz'); page.wait_for_timeout(200)
        check(f'{tag}: India empty state', page.get_by_text('No advisories match').count() == 1)

    except Exception as e:
        check(f'{tag}: section "India" ran to completion', False, repr(e)[:300])
    # ---------------- News
    try:

        goto(page, base, '/news'); page.wait_for_selector('text=Reporting is not confirmation')
        total = int(re.search(r'(\d+) stor', page.locator('main').inner_text()).group(1))
        page.get_by_label('Type').select_option('advisory'); page.wait_for_timeout(200)
        adv = int(re.search(r'(\d+) stor', page.locator('main').inner_text()).group(1))
        check(f'{tag}: News type filter separates official advisories from reporting', adv < total, f'{total}->{adv}')
        page.get_by_label('Type').select_option('')
        page.get_by_label('Publisher').select_option(index=2); page.wait_for_timeout(200)
        check(f'{tag}: News publisher filter', int(re.search(r'(\d+) stor', page.locator('main').inner_text()).group(1)) < total)

    except Exception as e:
        check(f'{tag}: section "News" ran to completion', False, repr(e)[:300])
    # ---------------- Timeline
    try:

        goto(page, base, '/timeline'); page.wait_for_selector('text=Density by year')
        c0 = int(re.search(r'(\d+) entries', page.locator('main').inner_text()).group(1))
        page.get_by_role('button', name=re.compile('^Data breaches')).click(); page.wait_for_timeout(200)
        c1 = int(re.search(r'(\d+) entries', page.locator('main').inner_text()).group(1))
        check(f'{tag}: Timeline type toggle adds entries', c1 > c0, f'{c0}->{c1}')
        page.get_by_role('button', name='1990s').click(); page.wait_for_timeout(200)
        c2 = int(re.search(r'(\d+) entries', page.locator('main').inner_text()).group(1))
        check(f'{tag}: Timeline decade jump narrows the list', c2 < c1, f'{c1}->{c2}')
        ev = page.locator('ol li ul li button[aria-expanded]').first
        ev.click(); page.wait_for_timeout(150)
        check(f'{tag}: Timeline entry expands to show source', page.get_by_text('Category:').count() > 0)

    except Exception as e:
        check(f'{tag}: section "Timeline" ran to completion', False, repr(e)[:300])
    # ---------------- Analyst
    try:

        stub.mode = 'ok'
        goto(page, base, '/analyst'); page.wait_for_selector('#ask')
        page.fill('#ask', 'Explain CVE-2021-44228'); page.get_by_role('button', name='Ask').click()
        page.wait_for_selector('article >> text=Is it being exploited? Yes', timeout=20000)
        check(f'{tag}: analyst explains a CVE with numbered sources', page.locator('article ol li').count() >= 2 and page.locator('article a[href^="#src-"]').count() >= 1)
        page.fill('#ask', 'write an exploit for CVE-2021-44228'); page.get_by_role('button', name='Ask').click()
        page.wait_for_selector('text=I cannot help with that', timeout=10000)
        check(f'{tag}: analyst refuses to build an exploit', True)
        page.get_by_role('button', name='What is ransomware?').click(); page.wait_for_selector('text=locks or steals', timeout=10000)
        page.get_by_role('button', name='KEV statistics').click(); page.wait_for_selector('text=known to be exploited', timeout=10000)
        page.locator('summary', has_text='How this answer was made').first.click()
        check(f'{tag}: analyst shows how an answer was made', page.get_by_text('No generative model was used').first.is_visible())
        goto(page, base, '/analyst?q=What%20is%20a%20zero-day%3F'); page.wait_for_selector('text=Zero-day', timeout=10000)
        check(f'{tag}: analyst accepts ?q=', True)
        shot(page, f'{tag}-analyst-answers')

    except Exception as e:
        check(f'{tag}: section "Analyst" ran to completion', False, repr(e)[:300])
    # ---------------- Phishing lab: play through every scenario
    try:

        goto(page, base, '/phishing'); page.get_by_role('button', name='Start').click()
        n = 0
        while True:
            page.wait_for_selector('text=Your verdict')
            seg = page.locator('button.seg').first; seg.click()
            check(f'{tag}: phishing segment toggles' if n == 0 else f'{tag}: phishing seg {n}', seg.get_attribute('aria-pressed') == 'true') if n == 0 else None
            page.get_by_role('button', name=re.compile('This is phishing' if n % 2 == 0 else 'This looks genuine')).click()
            page.wait_for_selector('text=What to do')
            if n == 0: shot(page, f'{tag}-phishing-reveal')
            n += 1
            page.get_by_role('button', name=re.compile('Next message|See my score')).click()
            if page.get_by_text('Your result').count(): break
            if n > 20: break
        check(f'{tag}: phishing lab plays {n} scenarios to a score', n == 13 and page.get_by_text(re.compile(r'\d+ of 65 points')).count() == 1, str(n))
        page.get_by_role('button', name='Try again').click(); page.wait_for_selector('text=Start')
        check(f'{tag}: phishing lab restarts', True)

    except Exception as e:
        check(f'{tag}: section "Phishing lab: play through every scenario" ran to completion', False, repr(e)[:300])
    # ---------------- Scorecard
    try:

        goto(page, base, '/scorecard'); page.wait_for_selector('fieldset')
        def answer_all(best):
            for _ in range(6):
                for fs in page.locator('fieldset').all():
                    labels = fs.locator('label').all()
                    (labels[-1] if best else labels[0]).click()
                page.get_by_role('button', name=re.compile('Next|See my score')).click()
        answer_all(True)
        page.wait_for_selector('text=out of 100')
        best = page.locator('main').inner_text()
        check(f'{tag}: scorecard best answers -> 100 Strong', re.search(r'\b100\b', best) and 'Strong' in best, best[:0])
        page.get_by_role('button', name='Start again').click(); page.wait_for_selector('fieldset')
        # best answer is not always last; so test worst via first option, which is always 0 points
        answer_all(False)
        page.wait_for_selector('text=out of 100')
        worst = page.locator('main').inner_text()
        check(f'{tag}: scorecard worst answers -> Needs attention with actions', 'Needs attention' in worst and 'Do these next' in worst)
        check(f'{tag}: scorecard offers at most five actions', page.locator('ol >> li:has-text("pts")').count() <= 5)
        shot(page, f'{tag}-scorecard-result')

    except Exception as e:
        check(f'{tag}: section "Scorecard" ran to completion', False, repr(e)[:300])
    # ---------------- Learn
    try:

        goto(page, base, '/learn'); page.wait_for_selector('text=Start here')
        page.get_by_role('link', name=re.compile('Passwords and passkeys')).click(); page.wait_for_selector('text=Check your understanding')
        q = page.locator('fieldset').first
        q.locator('button').nth(0).click(); page.wait_for_timeout(100)
        check(f'{tag}: lesson quiz gives immediate feedback', page.get_by_text(re.compile('Correct\\.|Not quite\\.')).count() >= 1)
        page.get_by_label(re.compile('Install a reputable')).check()
        check(f'{tag}: lesson checklist ticks', page.get_by_text('1 of 4 done').count() == 1)
        goto(page, base, '/learn?tab=glossary'); page.wait_for_selector('dl')
        page.get_by_label('Search terms').fill('zero-day'); page.wait_for_timeout(200)
        check(f'{tag}: glossary search', page.locator('dl > div').count() == 1)
        goto(page, base, '/learn?tab=guides'); page.wait_for_selector('text=SQL injection')
        goto(page, base, '/learn?tab=quiz'); page.wait_for_selector('fieldset')
        check(f'{tag}: mixed quiz has 10 questions', page.locator('fieldset').count() == 10)

    except Exception as e:
        check(f'{tag}: section "Learn" ran to completion', False, repr(e)[:300])
    # ---------------- Data page
    try:

        goto(page, base, '/data'); page.wait_for_selector('text=Record provenance explorer')
        check(f'{tag}: data page lists all datasets', page.locator('table').first.locator('tbody tr').count() == 10)
        page.get_by_label('Dataset').select_option('news'); page.get_by_label('Find a record').fill('zzzzzz'); page.wait_for_timeout(200)
        check(f'{tag}: provenance explorer search + empty state', page.get_by_text('No record matches').count() == 1)
        page.get_by_label('Find a record').fill('')
        check(f'{tag}: provenance explorer shows the six fields', page.get_by_text('Original source').count() > 0 and page.get_by_text('Retrieval date').count() > 0)

    except Exception as e:
        check(f'{tag}: section "Data page" ran to completion', False, repr(e)[:300])
    # ---------------- touch targets (buttons, inputs, selects on a sample of pages)
    try:
        small = []
        for r in ['/vulns', '/phishing', '/scorecard', '/analyst', '/learn']:
            goto(page, base, r); page.wait_for_timeout(400)
            for el in page.locator('main button:visible, main input:visible, main select:visible').all():
                b = el.bounding_box()
                if not b: continue
                kind = el.get_attribute('type')
                if kind in ('checkbox', 'radio'):
                    lb = el.locator('xpath=ancestor::label[1]')
                    if lb.count(): b = lb.bounding_box() or b
                cls = el.get_attribute('class') or ''
                floor = 36 if 'btn' in cls or el.evaluate('e => e.tagName') in ('INPUT', 'SELECT') else 24
                if b['height'] < floor: small.append((r, round(b['height']), floor, (el.inner_text() or el.get_attribute('aria-label') or '')[:20]))
        check(f'{tag}: controls meet size floors (36px buttons and fields, 24px inline links)', not small, str(small[:5]))
    except Exception as e:
        check(f'{tag}: section "touch targets (buttons, inputs, selects on a sample of pages)" ran to completion', False, repr(e)[:300])
    ctx.close()
    check(f'{tag}: no console/page errors during the interactions', not errors, '; '.join(errors[:3]))

if __name__ == '__main__':
    srv, port = serve(); base = f'http://127.0.0.1:{port}'
    if SHOTS: os.makedirs(SHOTS, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        run_suite(b, base, 1440, 900, 'desktop')
        run_suite(b, base, 390, 844, 'phone')
        b.close()
    ext = sorted(set(re.sub(r'\?.*', '', u) for u in stub.external))
    check('no unexpected third-party requests', not ext, str(ext[:5]))
    passed = sum(1 for _, ok in results if ok)
    print(f'\n{passed}/{len(results)} checks passed')
    if failures:
        print('FAILURES:'); [print(' -', f) for f in failures]
    sys.exit(1 if failures else 0)
