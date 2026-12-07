"""Loading-cost check against the production build (run with wrangler pages dev serving dist/).

Measures, per route, the JS/CSS/data actually requested (gzip size, as Cloudflare would serve it), time to load and
Largest Contentful Paint in headless Chrome with software WebGL. Timings in this environment are *indicative only*
(no GPU, no CDN); the byte counts are exact. Asserts the architectural budgets that matter:
  * jsPDF / html2canvas / DOMPurify are not requested until a PDF is exported
  * MapLibre is not requested on routes without a map
  * the initial route shell stays small
Writes test-results/perf-report.json.
"""
import gzip, json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8790"
OUT = Path("test-results"); OUT.mkdir(exist_ok=True)
DIST = Path("dist")
ROUTES = ["/", "/atlas", "/energy", "/transport", "/water", "/digital", "/projects", "/countries/KEN", "/access", "/correlation", "/history", "/reports", "/assistant", "/data", "/methodology"]
HEAVY = ("pdf-", "html2canvas", "purify", "index.es-")
MAPLIBRE = ("MapView-", "maplibre-gl-worker")
res, fails = [], []

def gz(b): return len(gzip.compress(b, 6))

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for route in ROUTES:
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        reqs = []
        def on_resp(r):
            try:
                u = r.url
                if not u.startswith(BASE): return
                path = u[len(BASE):].split("?")[0]
                if path.startswith("/assets/") or path.startswith("/data/") or path == "/":
                    body = r.body()
                    reqs.append((path, len(body), gz(body)))
            except Exception: pass
        page.on("response", on_resp)
        page.add_init_script("window.__lcp=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});")
        t0 = time.time()
        page.goto(BASE + route, wait_until="networkidle", timeout=90000)
        page.wait_for_selector("h1", timeout=45000)
        page.wait_for_timeout(1500)
        load_s = time.time() - t0
        lcp = page.evaluate("window.__lcp")
        js = [r for r in reqs if r[0].endswith(".js")]; css = [r for r in reqs if r[0].endswith(".css")]
        data = [r for r in reqs if r[0].startswith("/data/")]
        heavy = [r[0] for r in js if any(h in r[0] for h in HEAVY)]
        maps = [r[0] for r in js + css if any(m in r[0] for m in MAPLIBRE)]
        row = {"route": route, "js_gz_kb": round(sum(r[2] for r in js) / 1024, 1), "css_gz_kb": round(sum(r[2] for r in css) / 1024, 1),
               "data_gz_kb": round(sum(r[2] for r in data) / 1024, 1), "requests": len(reqs), "load_s": round(load_s, 2), "lcp_ms": round(lcp), "pdf_libs_loaded": heavy, "maplibre_loaded": bool(maps)}
        res.append(row); print(row, flush=True)
        if heavy: fails.append(f"{route}: PDF libraries loaded before export: {heavy}")
        ctx.close()
    b.close()

no_map = {"/correlation", "/history", "/reports", "/assistant", "/data", "/methodology"}  # routes that have no map must not pull MapLibre
for r in res:
    if r["route"] in no_map and r["maplibre_loaded"]:
        fails.append(f"{r['route']}: MapLibre loaded on a route without a map")
    if r["route"] in ("/history", "/correlation", "/methodology", "/assistant", "/data") and r["js_gz_kb"] > 450:
        fails.append(f"{r['route']}: {r['js_gz_kb']} KB gzip JS exceeds 450 KB budget")
(OUT / "perf-report.json").write_text(json.dumps({"routes": res, "failures": fails}, indent=2))
print("FAILURES:", fails if fails else "none")
sys.exit(1 if fails else 0)
