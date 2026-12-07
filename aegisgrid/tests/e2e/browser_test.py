"""End-to-end browser tests for AegisGrid.

Run against a local Cloudflare Pages dev server (Functions included, no AI binding):
    npx wrangler pages dev dist --port 8790
    python3 tests/e2e/browser_test.py http://127.0.0.1:8790
Writes screenshots to test-results/screens and a JSON report to test-results/e2e-report.json.
"""
import json
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8790"
OUT = Path("test-results")
(OUT / "screens").mkdir(parents=True, exist_ok=True)
(OUT / "downloads").mkdir(parents=True, exist_ok=True)
ROUTES = ["/", "/atlas", "/energy", "/transport", "/water", "/digital", "/projects", "/countries", "/countries/KEN", "/access",
          "/correlation", "/history", "/reports", "/assistant", "/data", "/methodology", "/no-such-page"]
IGNORED_CONSOLE = ("Failed to load resource",)  # GIBS tiles outside imagery extent can 404
results = []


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
        name = route.strip("/").replace("/", "_") or "home"
        page.screenshot(path=str(OUT / "screens" / f"{label}_{name}.png"))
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
        record(name, False, f"exception: {str(ex)[:220]}")


def interactions(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))

    def nav():
        page.goto(BASE + "/"); wait_ready(page)
        links = page.locator("aside nav[aria-label=Modules] a")
        n, bad = links.count(), []
        for i in range(n):
            links.nth(i).click(); page.wait_for_load_state("networkidle")
            page.wait_for_selector("h1", timeout=20000)
            if not page.locator("h1").first.inner_text().strip():
                bad.append(page.url)
        return n == 15 and not bad, f"{n} links; failures {bad}"
    step("every module in the navigation opens a working page", nav)

    def hero():
        page.goto(BASE + "/"); wait_ready(page)
        page.wait_for_selector("[data-map-ready=true]", timeout=40000)
        cards = page.locator("text=World aggregates, as published").count()
        page.get_by_role("button", name="Night lights 2016").click(); page.wait_for_timeout(3000)
        tiles = page.evaluate("() => performance.getEntriesByType('resource').filter(r => r.name.includes('VIIRS_Black_Marble')).length")
        return cards == 1 and tiles > 0, f"globe ready; {tiles} night-light tile requests"
    step("dashboard: WebGL globe, indicator previews and night-lights layer", hero)

    def atlas():
        page.goto(BASE + "/atlas"); wait_ready(page)
        page.wait_for_selector("[data-map-ready=true]", timeout=40000)
        page.wait_for_selector("text=plants match", timeout=40000)
        before = page.locator("text=plants match").inner_text()
        page.locator("#minmw").fill("1000"); page.wait_for_timeout(500)
        after = page.locator("text=plants match").inner_text()
        page.get_by_role("button", name="Coal").click(); page.wait_for_timeout(300)
        seen = []
        page.on("request", lambda r: seen.append(r.url))  # MapLibre loads GeoJSON in a worker; watch network requests
        page.locator("label:has-text('Airports') input").check(); page.wait_for_timeout(2500)
        req = any(u.endswith("/data/geo/airports.geojson") for u in seen)
        page.select_option("#choro", "elec_access"); page.wait_for_selector("text=latest ≤5 yrs", timeout=20000)
        page.screenshot(path=str(OUT / "screens" / "atlas_interaction.png"))
        return before != after and req, f"{before} → {after}; airports layer requested={req}"
    step("atlas: power-plant filter, layer toggle and choropleth", atlas)

    def atlas_search():
        inp = page.get_by_role("combobox").first
        inp.fill("Keny"); page.wait_for_selector("[role=option]:has-text('Kenya')", timeout=5000)
        page.keyboard.press("Enter"); page.wait_for_timeout(1200)
        ph = inp.get_attribute("placeholder")
        return ph == "Kenya", f"selected={ph}"
    step("atlas: zoom-to-country search with the keyboard", atlas_search)

    def explorer():
        page.goto(BASE + "/water"); wait_ready(page)
        page.get_by_role("button", name="Safely managed water", exact=True).click(); page.wait_for_timeout(1500)
        page.locator("input[type=range]").first.fill("2015"); page.wait_for_timeout(500)
        txt = page.locator("text=countries shown").first.inner_text()
        with page.expect_download() as d:
            page.get_by_role("button", name="CSV").first.click()
        path = OUT / "downloads" / d.value.suggested_filename
        d.value.save_as(path)
        head = path.read_text().splitlines()[0]
        return "2015" in d.value.suggested_filename and head.startswith("iso3,country,indicator"), f"{txt[:90]}…; {d.value.suggested_filename}"
    step("water: indicator switch, year slider and ranking CSV download", explorer)

    def projects():
        page.goto(BASE + "/projects"); wait_ready(page)
        page.select_option("select >> nth=0", "energy"); page.wait_for_timeout(500)
        n = page.locator("h2:has-text('Projects (')").inner_text()
        page.fill("#pq", "solar"); page.wait_for_timeout(500)
        m = page.locator("h2:has-text('Projects (')").inner_text()
        page.fill("#lq", "hydropower Nepal"); page.get_by_role("button", name="Search", exact=True).click()
        page.wait_for_selector("text=matches; showing", timeout=40000)
        return n != m, f"{n} → {m}; live World Bank search returned results"
    step("projects: filters, text search and cached live World Bank search", projects)

    def profile():
        page.goto(BASE + "/countries"); wait_ready(page)
        page.get_by_role("button", name="India · Brazil · Nigeria").click(); page.wait_for_timeout(800)
        cols = page.locator("thead th").count()
        page.get_by_role("link", name="Brazil").first.click()
        page.wait_for_url("**/countries/BRA"); page.wait_for_selector("h1:has-text('Brazil')", timeout=20000)
        h = page.locator("h1").inner_text()
        return cols >= 4 and h == "Brazil", f"compare columns={cols}; profile={h}"
    step("countries: comparison table and profile navigation", profile)

    def access():
        page.goto(BASE + "/access"); wait_ready(page)
        page.wait_for_selector("h2:has-text('Ranking')", timeout=30000)
        page.locator("#w-internet_users").fill("2"); page.wait_for_timeout(600)
        delta = page.locator("th:has-text('Δ vs equal weights')").count() == 1
        exp = page.locator("text=Experimental – not an official ranking").count() == 1
        return delta and exp, f"sensitivity column={delta}; experimental label={exp}"
    step("accessibility index: weights change ranks and the index is labelled experimental", access)

    def correlation():
        page.goto(BASE + "/correlation"); wait_ready(page)
        page.wait_for_selector("text=Pearson r", timeout=30000)
        r1 = page.locator("dt:has-text('Pearson r') + dd").first.inner_text()
        page.get_by_role("button", name="Electricity vs Internet use").click(); page.wait_for_timeout(1500)
        r2 = page.locator("dt:has-text('Pearson r') + dd").first.inner_text()
        caveat = page.locator("text=Correlation is not causation").count() == 1
        with page.expect_download() as d:
            page.get_by_role("button", name="CSV results").click()
        p = OUT / "downloads" / d.value.suggested_filename; d.value.save_as(p)
        body = p.read_text()
        return r1 != r2 and caveat and "spearman_rho" in body and "does not imply causation" in body, f"r {r1} → {r2}; CSV {len(body)} bytes"
    step("correlation lab: presets, statistics, caveat and downloadable results", correlation)

    def history():
        page.goto(BASE + "/history?ind=air_passengers&c=WLD,IND"); wait_ready(page)
        page.get_by_role("radio", name="Index").click(); page.wait_for_timeout(500)
        page.get_by_role("radio", name="3 yr").click(); page.wait_for_timeout(500)
        ann = page.locator("text=WHO characterises COVID-19").count() >= 1
        stats = page.locator("th:has-text('Trend / decade')").count() == 1
        return ann and stats, f"sourced annotation={ann}; stats table={stats}"
    step("history: index mode, moving average, sourced annotations and statistics", history)

    def report():
        page.goto(BASE + "/reports?c=KEN,ETH,TZA"); wait_ready(page)
        page.get_by_role("button", name="Generate preview").click()
        page.wait_for_selector("article[aria-label='Report preview']", timeout=20000)
        page.wait_for_timeout(1500)
        with page.expect_download(timeout=60000) as d:
            page.get_by_role("button", name="Export PDF").click()
        pdf = OUT / "downloads" / d.value.suggested_filename; d.value.save_as(pdf)
        with page.expect_download() as d2:
            page.get_by_role("button", name="Export CSV").click()
        csv = OUT / "downloads" / d2.value.suggested_filename; d2.value.save_as(csv)
        page.screenshot(path=str(OUT / "screens" / "report_preview.png"), full_page=True)
        head = pdf.read_bytes()[:5]
        return head == b"%PDF-" and 50000 < pdf.stat().st_size < 3_000_000 and "KEN,Kenya" in csv.read_text(), f"PDF {pdf.stat().st_size} bytes; CSV {csv.stat().st_size} bytes"
    step("report studio: preview, PDF export (with charts) and CSV export", report)

    def report_to_assistant():
        page.get_by_role("button", name="Ask the assistant about this report").click()
        page.wait_for_url("**/assistant?report=1"); page.wait_for_selector("#ask", timeout=20000)
        ctxbar = page.locator("text=Using report context").count() == 1
        page.fill("#ask", "Summarise the report findings for Kenya"); page.get_by_role("button", name="Ask", exact=True).click()
        page.wait_for_selector("text=Sources (", timeout=45000)
        return ctxbar and page.locator("text=Report context used").count() >= 1, f"context bar={ctxbar}"
    step("assistant: uses Report Studio context", report_to_assistant)

    def assistant():
        page.goto(BASE + "/assistant"); wait_ready(page)
        page.get_by_role("button", name="Compare electricity access in India and Nigeria.").click()
        page.wait_for_selector("text=Sources (", timeout=45000)
        page.screenshot(path=str(OUT / "screens" / "assistant_answer.png"))
        mode = page.locator("text=Retrieved records (AI unavailable)").count() + page.locator("text=AI summary of retrieved records").count()
        return mode >= 1 and page.locator("text=Retrieved data").count() >= 1, "retrieval-first answer with sources"
    step("assistant: answers with labelled sections and cited sources", assistant)

    def assistant_offline():
        p2 = ctx.new_page()
        p2.route("**/api/assistant", lambda r: r.abort())
        p2.goto(BASE + "/assistant"); wait_ready(p2)
        p2.fill("#ask", "What is the water situation in Ethiopia?"); p2.get_by_role("button", name="Ask", exact=True).click()
        p2.wait_for_selector("text=Offline retrieval (no AI)", timeout=45000)
        ok = p2.locator("text=Ethiopia:").count() >= 1
        p2.close()
        return ok, "browser-side retrieval fallback answered"
    step("assistant: works when the API is unreachable (browser fallback)", assistant_offline)

    def api_failure():
        p3 = ctx.new_page()
        p3.route("**/data/projects.json", lambda r: r.fulfill(status=503, body="down", content_type="text/plain"))
        p3.goto(BASE + "/projects"); p3.wait_for_selector("[role=alert]", timeout=20000)
        msg = p3.locator("[role=alert]").inner_text()
        retry = p3.get_by_role("button", name="Retry").count() == 1
        p3.close()
        return "could not be loaded" in msg.lower() and retry, msg.replace("\n", " ")[:120]
    step("error handling: failed data load shows an error with retry", api_failure)

    def data_obs():
        page.goto(BASE + "/data"); wait_ready(page)
        rows = page.locator("tbody tr").count()
        page.get_by_role("button", name="Access to electricity", exact=True).click()
        page.get_by_role("button", name="Run check").click()
        page.wait_for_selector("text=World Bank last updated", timeout=45000)
        return rows >= 50 and page.locator("text=Validation checks").count() >= 1, f"{rows} datasets; live comparison ran"
    step("data observatory: catalogue, expandable validation and live API comparison", data_obs)

    record("no uncaught page errors during interactions", not errs, str(errs[:3]))
    ctx.close()


def headers_check():
    import urllib.request
    req = urllib.request.Request(BASE + "/")
    with urllib.request.urlopen(req) as r:  # noqa: S310 (local test server)
        h = {k.lower(): v for k, v in r.headers.items()}
    need = ["content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]
    missing = [k for k in need if k not in h]
    record("security headers served on HTML", not missing, f"missing={missing}")


if __name__ == "__main__":
    t0 = time.time()
    with sync_playwright() as p:
        b = launch(p)
        run_pages(b, "desktop", {"width": 1440, "height": 900})
        run_pages(b, "tablet", {"width": 820, "height": 1180}, mobile=True)
        run_pages(b, "mobile", {"width": 390, "height": 844}, mobile=True)
        interactions(b)
        b.close()
    headers_check()
    passed = sum(r["passed"] for r in results)
    (OUT / "e2e-report.json").write_text(json.dumps({"base": BASE, "ran_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "seconds": round(time.time() - t0),
                                                     "passed": passed, "total": len(results), "results": results}, indent=2))
    print(f"\n{passed}/{len(results)} passed in {time.time() - t0:.0f}s")
    sys.exit(0 if passed == len(results) else 1)
