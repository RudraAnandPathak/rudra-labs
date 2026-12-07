"""End-to-end tests (Playwright). Usage: python3 tests/e2e.py <base_url> <shots_dir>
Serves nothing itself: run `npm run build && npx vite preview` (or any static server on dist/) first."""
import sys, asyncio, os
from playwright.async_api import async_playwright
BASE, SHOTS = sys.argv[1], sys.argv[2]
os.makedirs(SHOTS, exist_ok=True)
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
NOGL = ['--disable-gpu', '--disable-3d-apis', '--disable-webgl', '--disable-software-rasterizer']
results = []
def check(name, ok, detail=''):
    results.append((name, ok)); print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail) if detail and not ok else ''))

async def newpage(b, w, h, errs):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'exoplanetarchive.ipac.caltech.edu' not in m.text and 'net::ERR' not in m.text else None)
    return pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=GL)
        errs = []
        pg = await newpage(b, 1440, 900, errs)
        await pg.goto(BASE); await pg.wait_for_timeout(2500)
        check('intro visible', await pg.is_visible('#intro'))
        await pg.screenshot(path=f'{SHOTS}/d-intro.png')
        await pg.click('#begin'); await pg.wait_for_timeout(5500)
        check('atlas active after Begin', await pg.evaluate("document.body.classList.contains('view-atlas')"))
        check('coach tour shown first time', await pg.is_visible('#coach'))
        await pg.screenshot(path=f'{SHOTS}/d-atlas-tour.png')
        for _ in range(4):
            if await pg.is_visible('#coach .primary-btn'): await pg.click('#coach .primary-btn')
        check('tour dismissed', not await pg.is_visible('#coach'))
        # menu
        await pg.click('#menu-btn'); await pg.wait_for_timeout(600)
        n = await pg.locator('.view .card.feature').count()
        check('menu shows 11 feature cards', n == 11, n)
        await pg.screenshot(path=f'{SHOTS}/d-menu.png')
        routes = ['journeys', 'scale', 'explorer', 'exoplanets', 'missions', 'missions/voyager', 'time', 'quiz', 'tools', 'tools/stellar', 'tools/planets', 'about']
        for r in routes:
            await pg.goto(f'{BASE}/#/{r}'); await pg.wait_for_timeout(700)
            t = await pg.locator('.view h1').first.inner_text()
            check(f'route #/{r} renders ("{t}")', len(t) > 2 and await pg.locator('.view-body').count() == 1)
            await pg.screenshot(path=f"{SHOTS}/d-{r.replace('/', '_')}.png")
        # explorer interaction
        await pg.goto(f'{BASE}/#/explorer'); await pg.wait_for_timeout(500)
        await pg.fill('.view input[type=search]', 'orion'); await pg.wait_for_timeout(300)
        check('explorer search filters', await pg.locator('.view .card').count() == 1)
        await pg.click('.view .card'); await pg.wait_for_timeout(800)
        check('object modal opens with sources', await pg.is_visible('.modal .sources'))
        check('modal shows honest image state', await pg.locator('.modal .gallery').count() == 1)
        await pg.screenshot(path=f'{SHOTS}/d-detail.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        check('Esc closes modal', await pg.locator('.modal').count() == 0)
        # scale view log toggle
        await pg.goto(f'{BASE}/#/scale'); await pg.wait_for_timeout(400)
        await pg.click('.view .chip:has-text("Galaxies vs clusters")'); await pg.check('#logs'); await pg.wait_for_timeout(200)
        check('scale view renders bars', await pg.locator('.bar-row').count() == 6)
        await pg.screenshot(path=f'{SHOTS}/d-scale-log.png')
        # exoplanets
        await pg.goto(f'{BASE}/#/exoplanets'); await pg.wait_for_timeout(500)
        await pg.click('.view .card:has-text("TRAPPIST-1 e")'); await pg.wait_for_timeout(500)
        check('planet card has HZ text + disclaimer', await pg.is_visible('.modal .note-box') and 'within' in await pg.inner_text('.modal'))
        await pg.screenshot(path=f'{SHOTS}/d-planet.png'); await pg.keyboard.press('Escape')
        await pg.select_option('.view .toolbar select >> nth=0', 'candidate'); await pg.wait_for_timeout(200)
        check('status filter separates candidates', await pg.locator('.view .card').count() == 2)
        # observatory (computed + live panels must degrade honestly)
        await pg.goto(f'{BASE}/#/observatory'); await pg.wait_for_timeout(600)
        await pg.fill('.view input[aria-label^="Latitude"]', '28.6'); await pg.fill('.view input[aria-label^="Longitude"]', '77.2'); await pg.dispatch_event('.view input[aria-label^="Longitude"]', 'change'); await pg.wait_for_timeout(400)
        check('sky table lists Sun/Moon/planets', await pg.locator('.view table.data tbody tr').count() == 9)
        await pg.screenshot(path=f'{SHOTS}/d-sky.png')
        await pg.click('.tabbtn:has-text("Live from NASA")'); await pg.wait_for_timeout(5000)
        txt = await pg.inner_text('.view')
        check('live panels show data or honest "Unavailable"', ('Unavailable right now' in txt) or ('fetched' in txt))
        await pg.screenshot(path=f'{SHOTS}/d-live.png')
        # time machine
        await pg.goto(f'{BASE}/#/time/dawn'); await pg.wait_for_timeout(500)
        check('time machine selects epoch from route', 'Cosmic dawn' in await pg.inner_text('.epoch'))
        # tools
        await pg.goto(f'{BASE}/#/tools/distance'); await pg.wait_for_timeout(400)
        await pg.fill('.view input[type=number] >> nth=0', '4.25'); await pg.select_option('.view select >> nth=0', 'ly'); await pg.wait_for_timeout(200)
        txt = await pg.inner_text('.view')
        check('distance calc 4.25 ly ≈ 268,800 AU', '268' in txt.replace(',', ''), txt[:300])
        await pg.fill('.view input[type=number] >> nth=0', '-3'); await pg.wait_for_timeout(200)
        check('distance calc rejects negative input', 'zero or greater' in await pg.inner_text('.view'))
        # quiz
        await pg.goto(f'{BASE}/#/quiz'); await pg.wait_for_timeout(400)
        await pg.click('.view .primary-btn')
        for i in range(10):
            await pg.click('.view .opt >> nth=0'); await pg.wait_for_timeout(100)
            await pg.click('.view .primary-btn.small')
        check('quiz finishes with a score + badge', 'You scored' in await pg.inner_text('.view'))
        await pg.screenshot(path=f'{SHOTS}/d-quiz-end.png')
        check('quiz progress persisted', await pg.evaluate("JSON.parse(localStorage.getItem('ua.quiz')).answered") == 10)
        # search + back to position
        await pg.goto(BASE + '/#solar-system'); await pg.wait_for_timeout(3500)
        await pg.focus('#search'); await pg.keyboard.type('jupiter'); await pg.wait_for_timeout(300)
        check('search shows results', await pg.locator('#search-results li').count() >= 1)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(4500)
        check('search flies to Jupiter in atlas', 'Jupiter' in await pg.inner_text('#info'))
        check('previous-position button appears', await pg.is_visible('#back-pos'))
        await pg.screenshot(path=f'{SHOTS}/d-search-jupiter.png')
        await pg.click('#back-pos'); await pg.wait_for_timeout(800)
        check('back to previous position clears selection', 'Jupiter' not in await pg.inner_text('#info h2'))
        # 3D journey
        await pg.goto(f'{BASE}/#/journeys/solar'); await pg.wait_for_timeout(3500)
        check('3D journey player visible', await pg.is_visible('#jplayer .jcard'))
        await pg.screenshot(path=f'{SHOTS}/d-journey-sun.png')
        await pg.click('#jplayer .jctl button:has-text("Pause")'); await pg.wait_for_timeout(200)
        check('pause toggles to Resume', await pg.is_visible('#jplayer button:has-text("Resume")'))
        check('checkpoint appears on first stop', await pg.is_visible('#jplayer .checkpoint'))
        await pg.click('#jplayer .opt >> nth=1'); await pg.wait_for_timeout(300)
        check('checkpoint feedback shown', len(await pg.inner_text('#jplayer .feedback')) > 10)
        await pg.click('#jplayer .jctl button:has-text("Skip")'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{SHOTS}/d-journey-venus.png')
        for jid in ['universe', 'lifecycle', 'history', 'nurseries']:
            await pg.goto(f'{BASE}/#/journeys/{jid}'); await pg.wait_for_timeout(800)
            ok = await pg.locator('.jcard').count() == 1
            for _ in range(14):
                if await pg.locator('.jcard h2:has-text("Journey complete")').count(): break
                await pg.click('.jcard .jctl button:has-text("Skip"), .jcard .jctl button:has-text("Finish")'); await pg.wait_for_timeout(120)
            check(f'journey {jid} runs to completion', ok and await pg.locator('.jcard h2:has-text("Journey complete")').count() == 1)
            if jid == 'universe': await pg.screenshot(path=f'{SHOTS}/d-journey-universe-end.png')
        await pg.goto(f'{BASE}/#/journeys/universe'); await pg.wait_for_timeout(800)
        for _ in range(3): await pg.click('.jcard .jctl button:has-text("Skip")'); await pg.wait_for_timeout(150)
        await pg.screenshot(path=f'{SHOTS}/d-journey-universe.png')
        await pg.goto(f'{BASE}/#/journeys/lifecycle'); await pg.wait_for_timeout(800)
        await pg.screenshot(path=f'{SHOTS}/d-journey-life.png')
        check('journey completion recorded', len(await pg.evaluate("JSON.parse(localStorage.getItem('ua.journeysDone')||'[]')")) >= 4)
        check('Voyager badge awarded after 3 journeys', 'journeys' in await pg.evaluate("(JSON.parse(localStorage.getItem('ua.quiz'))||{}).badges||[]"))
        check('desktop: no JS errors', not errs, errs[:5])
        await pg.close()

        # ---------- mobile
        merrs = []
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        mp = await ctx.new_page()
        mp.on('pageerror', lambda e: merrs.append(str(e)))
        await mp.goto(BASE); await mp.wait_for_timeout(2500)
        await mp.click('#begin'); await mp.wait_for_timeout(4500)
        await mp.screenshot(path=f'{SHOTS}/m-atlas-tour.png')
        for _ in range(4):
            if await mp.is_visible('#coach .primary-btn'): await mp.click('#coach .primary-btn')
        await mp.screenshot(path=f'{SHOTS}/m-atlas.png')
        await mp.click('#menu-btn'); await mp.wait_for_timeout(500)
        await mp.screenshot(path=f'{SHOTS}/m-menu.png')
        hs = await mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
        check('mobile: no horizontal overflow on menu', hs)
        for r in ['explorer', 'scale', 'exoplanets', 'observatory', 'quiz', 'tools/stellar', 'about', 'time']:
            await mp.goto(f'{BASE}/#/{r}'); await mp.wait_for_timeout(600)
            ov = await mp.evaluate("document.querySelector('.view').scrollWidth <= document.querySelector('.view').clientWidth + 1")
            check(f'mobile: #/{r} fits width', ov)
            await mp.screenshot(path=f"{SHOTS}/m-{r.replace('/', '_')}.png")
        await mp.goto(f'{BASE}/#/journeys/solar'); await mp.wait_for_timeout(3500)
        await mp.screenshot(path=f'{SHOTS}/m-journey.png')
        check('mobile: journey card within viewport', await mp.evaluate("(()=>{const r=document.querySelector('#jplayer .jcard').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"))
        await mp.goto(f'{BASE}/#solar-system'); await mp.wait_for_timeout(3000)
        await mp.fill('#search', 'andromeda'); await mp.keyboard.press('Enter'); await mp.wait_for_timeout(5000)
        await mp.screenshot(path=f'{SHOTS}/m-search-andromeda.png')
        check('mobile: no JS errors', not merrs, merrs[:5])
        await ctx.close()
        await b.close()

        # ---------- no WebGL
        b2 = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=NOGL)
        nerrs = []
        np_ = await newpage(b2, 1280, 800, nerrs)
        await np_.goto(BASE); await np_.wait_for_timeout(1500)
        gl = await np_.evaluate("(()=>{try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'))}catch(e){return false}})()")
        check('no-WebGL browser really lacks WebGL (test premise)', not gl)
        await np_.click('#begin'); await np_.wait_for_timeout(1500)
        check('no-WebGL: Begin opens the menu', await np_.is_visible('.view .card.feature'))
        check('no-WebGL: explanatory note shown', 'WebGL' in await np_.inner_text('.view'))
        await np_.screenshot(path=f'{SHOTS}/n-menu.png')
        await np_.goto(f'{BASE}/#/journeys/solar'); await np_.wait_for_timeout(800)
        check('no-WebGL: 3D journey falls back to cards', await np_.is_visible('.jstage .jcard') and 'cards' in await np_.inner_text('.view'))
        await np_.screenshot(path=f'{SHOTS}/n-journey.png')
        await np_.goto(f'{BASE}/#/explorer'); await np_.wait_for_timeout(500)
        check('no-WebGL: other views work', await np_.locator('.view .card').count() > 10)
        check('no-WebGL: no JS errors', not nerrs, nerrs[:5])
        await b2.close()
    bad = [n for n, ok in results if not ok]
    print(f'\n{len(results) - len(bad)}/{len(results)} checks passed'); sys.exit(1 if bad else 0)
asyncio.run(main())
