"""End-to-end browser tests for TerraPulse.

Run against a local Cloudflare Pages dev server (Functions included):
    npx wrangler pages dev dist --port 8788
    python3 tests/e2e/browser_test.py http://127.0.0.1:8788
Writes screenshots to test-results/screens and a JSON report to test-results/e2e-report.json.
"""
import json
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8788"
OUT = Path("test-results")
(OUT / "screens").mkdir(parents=True, exist_ok=True)
ROUTES = ["/", "/explorer", "/atmosphere", "/forests", "/oceans", "/wildfires", "/climate", "/water", "/risk", "/space", "/history", "/learn",
          "/assistant", "/data", "/methodology", "/no-such-page"]
results = []
IGNORED_CONSOLE = ("Failed to load resource",)  # individual satellite tiles can 404 where no imagery exists for that tile/date


def record(name, ok, detail=""):
    results.append({"test": name, "passed": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def wait_ready(page, timeout=45000):
    page.wait_for_load_state("networkidle", timeout=timeout)
    page.wait_for_function("() => !document.querySelector('[role=status]')", timeout=timeout)


def launch(p):
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    return p.chromium.launch(channel="chrome", headless=True,
                             args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
                             proxy={"server": proxy, "bypass": "127.0.0.1,localhost"} if proxy else None)


def run_pages(browser, label, viewport, mobile=False):
    ctx = browser.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile, device_scale_factor=1)
    for route in ROUTES:
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m, e=errors: e.append(m.text) if m.type == "error" and not m.text.startswith(IGNORED_CONSOLE) else None)
        page.on("pageerror", lambda ex, e=errors: e.append(f"pageerror: {ex}"))
        t0 = time.time()
        page.goto(BASE + route, wait_until="domcontentloaded")
        try:
            wait_ready(page)
        except Exception as ex:  # noqa: BLE001
            errors.append(f"not ready: {str(ex)[:120]}")
        dt = time.time() - t0
        h1 = page.locator("h1").first
        has_h1 = h1.count() > 0 and h1.inner_text().strip() != ""
        alerts = [a for a in page.locator("[role=alert]").all_inner_texts() if a.strip()]
        overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        page.screenshot(path=str(OUT / "screens" / f"{label}{route.replace('/', '_') if route != '/' else '_home'}.png"))
        ok = has_h1 and not errors and not alerts and overflow <= 2
        record(f"[{label}] {route} renders", ok, f"{dt:.1f}s; h1={has_h1}; errors={errors[:2]}; alerts={alerts[:2]}; overflow={overflow}px")
        page.close()
    ctx.close()


def step(name, fn):
    try:
        r = fn()
        if isinstance(r, tuple):
            record(name, r[0], r[1])
        else:
            record(name, r is not False)
    except Exception as ex:  # noqa: BLE001
        record(name, False, f"exception: {str(ex)[:200]}")


def interactions(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))

    def nav():
        page.goto(BASE + "/"); wait_ready(page)
        links = page.locator("nav[aria-label=Primary] a")
        n, bad = links.count(), []
        for i in range(n):
            links.nth(i).click(); page.wait_for_load_state("networkidle")
            page.wait_for_selector("h1", timeout=20000)
            if not page.locator("h1").first.inner_text().strip():
                bad.append(page.url)
        return n == 12 and not bad, f"{n} links; failures {bad}"
    step("every primary navigation item opens a working page", nav)

    def overview():
        page.goto(BASE + "/"); wait_ready(page)
        page.wait_for_selector("[data-map-ready=true]", timeout=40000)
        cards = page.locator("a.card:has(svg)").count()
        return cards >= 9, f"{cards} indicator cards; globe ready"
    step("overview: 9 indicator cards and WebGL globe", overview)
    step("overview: live daily CO₂ from the Pages Function", lambda: page.locator("text=Mauna Loa ·").count() >= 1)

    def explorer_tiles():
        page.goto(BASE + "/explorer"); wait_ready(page)
        page.wait_for_selector("[data-map-ready=true]", timeout=40000)
        page.locator("aside label:has-text('Vegetation health – NDVI') input[type=checkbox]").check()
        page.wait_for_timeout(3000)
        n = page.evaluate("() => performance.getEntriesByType('resource').filter(r => r.name.includes('gibs.earthdata.nasa.gov') && r.name.includes('NDVI')).length")
        return n > 0, f"{n} NDVI tile requests"
    step("explorer: toggling NDVI requests GIBS tiles", explorer_tiles)

    def date_validation():
        page.fill("input[aria-label='Imagery date']", "1999-01-01"); page.wait_for_timeout(400)
        bad = page.locator("text=Date outside the available range").count() == 1
        page.fill("input[aria-label='Imagery date']", "2026-11-01"); page.wait_for_timeout(400)
        good = page.locator("text=Date outside the available range").count() == 0
        return bad and good, f"warning shown={bad}, cleared={good}"
    step("explorer: date range validation", date_validation)

    def hotspots():
        page.select_option("#choro", "hotspots")
        page.wait_for_selector("text=Environmental pressure index (0–100, relative)", timeout=40000)
    step("explorer: environmental hotspots overlay loads", hotspots)

    def point():
        box = page.locator("[aria-label='Earth Explorer map']").bounding_box()
        page.mouse.click(box["x"] + box["width"] * 0.68, box["y"] + box["height"] * 0.42)
        page.wait_for_selector("text=Selected location", timeout=10000)
        page.wait_for_selector("text=Annual means:", timeout=45000)
        page.wait_for_selector("text=Model value for", timeout=45000)
    step("explorer: map click returns NASA POWER climate and CAMS air quality", point)

    def compare():
        page.get_by_role("button", name="Compare dates").click(); page.wait_for_timeout(1500)
        return page.locator("[aria-label='Comparison map']").count() == 1
    step("explorer: compare mode shows a second map", compare)

    def search():
        page.locator("input[aria-label='Search countries']").first.fill("Brazil"); page.keyboard.press("Enter"); page.wait_for_timeout(2000)
        page.screenshot(path=str(OUT / "screens" / "explorer_interaction.png"))
        return page.locator("h3:has-text('Brazil')").count() >= 1
    step("explorer: country search shows country indicators", search)

    def atmos():
        page.goto(BASE + "/atmosphere"); wait_ready(page)
        page.get_by_role("button", name="CO₂ per person").click(); page.wait_for_timeout(2000)
        switched = page.locator("h3:has-text('CO₂ emissions per person')").count() >= 1
        canv = page.locator("div[role=img] canvas").count()
        page.get_by_role("radio", name="10 yr").first.click(); page.wait_for_timeout(500)
        return switched and canv >= 5, f"switched={switched}; {canv} chart canvases"
    step("atmosphere: indicator switching, charts and period selector", atmos)

    def firms():
        page.goto(BASE + "/wildfires"); wait_ready(page)
        page.locator("input[aria-label='Search countries']").first.fill("Australia"); page.keyboard.press("Enter")
        page.wait_for_selector("text=Awaiting credentials", timeout=25000)
    step("wildfires: FIRMS query honestly reports 'Awaiting credentials' without a key", firms)

    def climate():
        page.goto(BASE + "/climate"); wait_ready(page)
        return page.locator("td:has-text('SSP5-8.5')").count() >= 1
    step("climate: CMIP6 projections table rendered", climate)

    def risk():
        page.goto(BASE + "/risk"); wait_ready(page, 60000)
        rows = page.locator("ol li button").count()
        page.locator("input[aria-label='Weight for PM2.5 exposure']").fill("0"); page.wait_for_timeout(500)
        expl = page.locator("text=Scores compare countries with each other").count() >= 1
        return rows > 100 and expl, f"{rows} countries ranked; explanation={expl}"
    step("risk: ranking, adjustable weights and explanation", risk)

    def history():
        page.goto(BASE + "/history"); wait_ready(page)
        page.locator("input[aria-label='Start year']").fill("2020"); page.locator("input[aria-label='End year']").fill("1990"); page.wait_for_timeout(500)
        rejected = page.locator("text=start year must not be after").count() >= 1
        page.get_by_role("button", name="Country indicator").click(); wait_ready(page)
        country = page.locator("text=Selected: India").count() == 1 and page.locator("text=Linear trend").count() >= 1
        return rejected and country, f"reversed range rejected={rejected}; country analysis={country}"
    step("history: input validation and country analysis", history)

    def assistant():
        page.goto(BASE + "/assistant"); wait_ready(page)
        page.get_by_role("button", name="Compare environmental indicators between India and Brazil.").click()
        page.wait_for_selector("text=Sources (", timeout=45000)
        page.screenshot(path=str(OUT / "screens" / "assistant_answer.png"))
        return page.locator("text=Retrieved data").count() >= 1
    step("assistant: answers with labelled sections and cited sources", assistant)

    def data():
        page.goto(BASE + "/data"); wait_ready(page)
        page.wait_for_selector("text=Checked", timeout=45000)
        rows = page.locator("tbody tr").count()
        page.locator("tbody tr").first.click()
        return rows >= 40 and page.locator("text=Validation checks").count() >= 1, f"{rows} table rows"
    step("data observatory: datasets, live checks, layers and expandable validation", data)

    record("no uncaught page errors during interactions", not errs, str(errs[:3]))
    ctx.close()


def api_failure(browser):
    """Simulate unavailable live APIs and a missing dataset: pages must degrade gracefully."""
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    ctx.route("**/api/**", lambda r: r.fulfill(status=503, body="down", content_type="text/plain"))
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))

    def ov():
        page.goto(BASE + "/"); wait_ready(page)
        return page.locator("text=offline").count() >= 1 and page.locator("a.card:has(svg)").count() >= 9
    step("API down: overview renders with CO₂ marked offline", ov)

    def asst():
        page.goto(BASE + "/assistant"); wait_ready(page)
        page.get_by_role("button", name="Why are global temperatures increasing?").click()
        page.wait_for_selector("text=Offline retrieval (no AI)", timeout=45000)
    step("API down: assistant falls back to in-browser retrieval", asst)

    def obs():
        page.goto(BASE + "/data"); wait_ready(page)
        return page.locator("text=Live status check unavailable").count() == 1
    step("API down: data observatory explains live checks are unavailable", obs)

    def missing():
        ctx.route("**/data/indicators/pm25.json", lambda r: r.fulfill(status=500, body="x"))
        page.goto(BASE + "/atmosphere"); wait_ready(page)
        return page.locator("text=Try again").count() >= 1
    step("missing dataset: explorer shows an error with a retry button", missing)

    def empty_country():
        page.goto(BASE + "/history"); wait_ready(page)
        page.get_by_role("button", name="Country indicator").click(); wait_ready(page)
        page.get_by_role("button", name="Water stress").click(); wait_ready(page)
        page.locator("input[aria-label='Search countries']").first.fill("Antarctica")
        return page.locator("text=No country matches").count() == 1
    step("empty search result explains missing small territories", empty_country)
    record("API down: no uncaught errors", not errs, str(errs[:2]))
    ctx.close()


def performance(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    page.goto(BASE + "/", wait_until="load")
    wait_ready(page)
    nav = page.evaluate("() => { const n = performance.getEntriesByType('navigation')[0]; const p = performance.getEntriesByType('paint').find(x => x.name === 'first-contentful-paint'); return { dcl: n.domContentLoadedEventEnd, fcp: p ? p.startTime : null }; }")
    res = page.evaluate("() => performance.getEntriesByType('resource').filter(r => r.name.startsWith(location.origin)).reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0)")
    record("performance: overview first contentful paint < 2.5 s (local)", nav["fcp"] is not None and nav["fcp"] < 2500,
           f"FCP {nav['fcp']:.0f} ms, DOMContentLoaded {nav['dcl']:.0f} ms, same-origin transfer {res / 1024:.0f} KiB")
    ctx.close()


if __name__ == "__main__":
    only = os.environ.get("ONLY")
    with sync_playwright() as p:
        b = launch(p)
        if not only or only == "pages":
            run_pages(b, "desktop", {"width": 1440, "height": 900})
            run_pages(b, "tablet", {"width": 820, "height": 1180}, mobile=True)
            run_pages(b, "mobile", {"width": 390, "height": 844}, mobile=True)
        if not only or only == "interactions":
            interactions(b)
            api_failure(b)
            performance(b)
        b.close()
    passed = sum(r["passed"] for r in results)
    (OUT / "e2e-report.json").write_text(json.dumps({"base": BASE, "passed": passed, "total": len(results), "results": results}, indent=1))
    print(f"\n{passed}/{len(results)} browser checks passed")
    sys.exit(0 if passed == len(results) else 1)
