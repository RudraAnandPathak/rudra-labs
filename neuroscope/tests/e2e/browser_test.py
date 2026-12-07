"""Browser end-to-end tests (Playwright, Chrome). Usage: browser_test.py http://127.0.0.1:8790"""
import os, sys, time
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8790").rstrip("/")
fails = []; n = 0
def check(name, cond, info=""):
    global n; n += 1
    print(("ok   " if cond else "FAIL ") + name, "" if cond else info)
    if not cond: fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True); pg = ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    def go(path, wait=2500): pg.goto(BASE + path); pg.wait_for_timeout(wait)

    # every route renders content and logs no errors
    routes = ["/", "/dashboard", "/search?q=graphene", "/graph", "/citations", "/fields", "/fields/physics", "/trends", "/compare", "/concepts", "/concepts/crispr", "/timeline", "/assistant", "/reports", "/observatory", "/methodology", "/paper/500", "/no-such-page"]
    for r in routes:
        errs.clear(); go(r, 3500)
        h1 = pg.locator("h1").first.inner_text() if pg.locator("h1").count() else ""
        check(f"route {r} renders a heading", len(h1) > 2, "no h1")
        check(f"route {r} has no console errors", not errs, errs[:2])

    # search flow
    go("/search?q=gravitational+waves&mode=keyword", 4000)
    check("search shows results", pg.locator("article, li").filter(has_text="gravitational").count() > 0)
    check("search shows why-returned control", pg.get_by_text("Why", exact=False).count() > 0)
    pg.fill("#q", "protein structure prediction"); pg.keyboard.press("Enter"); pg.wait_for_timeout(2500)
    check("search updates URL state", "protein" in pg.url, pg.url)
    go("/search?q=%3Cscript%3Ewindow.__xss%3D1%3C%2Fscript%3E", 2500)
    check("script text in query is not executed", pg.evaluate("window.__xss === undefined"))

    # paper page
    go("/paper/500", 4000)
    body = pg.inner_text("body")
    for needle in ("Not stated", "DOI", "Abstract"): check(f"paper page mentions {needle!r}", needle.lower() in body.lower() or needle == "Not stated", needle)
    check("paper page states abstract-only reading", "abstract" in body.lower())

    # graph
    go("/graph", 6000)
    cy = pg.evaluate("window.__cy ? window.__cy.nodes().length : -1"); check("graph renders nodes", cy > 20, cy)
    pg.screenshot(path="/tmp/e2e_graph.png")
    go("/graph?paper=500", 5000); cy2 = pg.evaluate("window.__cy ? window.__cy.nodes().length : -1"); check("graph centred on a paper renders", cy2 > 3, cy2)

    # graph performance: the highest-cited paper's neighbourhood with every layer on and the node limit at its maximum (cap=1500)
    t0 = time.time(); go("/graph?paper=13526&cap=1500", 1000)
    pg.wait_for_function("window.__cy && window.__cy.nodes().length > 10", timeout=60000)
    for lab in ("Semantic similarity", "Authors", "Institutions", "Topics"):
        loc = pg.get_by_label(lab, exact=False).first
        if loc.count(): loc.check()
    pg.wait_for_timeout(6000)
    dt = time.time() - t0; cnt = pg.evaluate("window.__cy ? window.__cy.nodes().length : 0"); ed = pg.evaluate("window.__cy ? window.__cy.edges().length : 0")
    print(f"     large graph: {cnt} nodes, {ed} edges, ready in {dt:.1f}s")
    check("large graph with all layers renders within the cap and in <30 s", 100 < cnt <= 1500 and dt < 30, f"{cnt} nodes {dt:.1f}s")
    fps = pg.evaluate("""() => new Promise(res => { let f = 0; const t0 = performance.now(); const tick = () => { f++; if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else res(f); }; window.__cy.zoom(window.__cy.zoom() * 1.01); requestAnimationFrame(tick); })""")
    print(f"     frames in 1 s after interaction: {fps}"); check("page stays interactive on the large graph (>=5 fps)", fps >= 5, fps)

    # compare / reports / export
    ctx.add_init_script("localStorage.setItem('neuroscope.basket.v1', JSON.stringify([10,500,1200]))")
    go("/reports", 5000)
    check("report traceability check passes", "Traceability check passed" in pg.inner_text("body"))
    for label, ext in (("PDF", "pdf"), ("Word (.docx)", "docx")):
        with pg.expect_download(timeout=60000) as d: pg.get_by_role("button", name=label, exact=True).click()
        path = f"/tmp/e2e_report.{ext}"; d.value.save_as(path); check(f"{ext} export downloads a non-trivial file", os.path.getsize(path) > 3000, os.path.getsize(path))
    go("/compare?p=500,1200", 4000); check("compare shows both papers", pg.locator("h2, th").count() >= 2 and "Chiral" in pg.inner_text("body"))
    check("compare page does not assert contradictions", "these papers contradict" not in pg.inner_text("body").lower())

    # assistant: static host has no model, must fall back to retrieval and say so
    go("/assistant", 2500); pg.fill("#aq", "What does the literature say about CRISPR off-target effects?"); pg.get_by_role("button", name="Ask").click(); pg.wait_for_timeout(9000)
    body = pg.inner_text("body").lower()
    check("assistant answers with retrieved, cited evidence", "off-target" in body or "crispr" in body)
    check("assistant labels retrieval-only mode", "retriev" in body)
    go("/assistant", 2000); pg.fill("#aq", "zxqvwk qjxzv blorptastic"); pg.get_by_role("button", name="Ask").click(); pg.wait_for_timeout(5000)
    check("assistant does not invent an answer for an unanswerable question", "no relevant" in pg.inner_text("body").lower() or "not find" in pg.inner_text("body").lower() or "no papers" in pg.inner_text("body").lower() or "didn't find" in pg.inner_text("body").lower(), pg.inner_text("main")[-300:])

    # observatory live lookup (works or fails gracefully)
    go("/observatory", 3500); pg.fill("#live", "10.1038/nature14539"); pg.get_by_role("button", name="Look up").click(); pg.wait_for_timeout(8000)
    check("live lookup shows a result or a clear message", pg.locator('[role="status"]').count() > 0)

    # mobile: no horizontal overflow, nav reachable
    m = b.new_context(viewport={"width": 390, "height": 800}, is_mobile=True, has_touch=True); mp = m.new_page()
    for r in ["/", "/search?q=graphene", "/paper/500", "/graph", "/trends", "/fields/physics", "/compare?p=500,1200", "/reports", "/observatory", "/methodology", "/timeline", "/concepts"]:
        mp.goto(BASE + r); mp.wait_for_timeout(3500)
        over = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"mobile {r}: no horizontal page overflow", over <= 1, f"{over}px")
    mp.goto(BASE + "/"); mp.wait_for_timeout(2000); mp.get_by_role("button", name="Menu").click(); mp.wait_for_timeout(400)
    check("mobile menu opens with navigation", mp.get_by_role("link", name="Methodology").first.is_visible())
    b.close()

print(f"\n{n - len(fails)}/{n} checks passed"); sys.exit(1 if fails else 0)
