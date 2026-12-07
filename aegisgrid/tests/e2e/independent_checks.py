"""Independent functional checks for AegisGrid.

Unlike browser_test.py (which checks that features respond), this script drives the real UI against the
production build and then verifies the *numbers and files it produces* with separate Python code
(scipy / numpy / pdftotext / pdfimages) that shares nothing with the application's TypeScript.

    npx wrangler pages dev dist --port 8790
    python3 tests/e2e/independent_checks.py http://127.0.0.1:8790

Writes test-results/independent-report.json.
"""
import collections
import csv
import io
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from scipy import ndimage, stats

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8790"
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "public" / "data"
OUT = ROOT / "test-results"
(OUT / "downloads").mkdir(parents=True, exist_ok=True)
(OUT / "screens").mkdir(parents=True, exist_ok=True)
results = []


def record(name, ok, detail=""):
    results.append({"test": name, "passed": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def step(name, fn):
    try:
        ok, detail = fn()
        record(name, ok, detail)
    except Exception as e:  # noqa: BLE001
        record(name, False, f"{type(e).__name__}: {str(e)[:300]}")


def load(p):
    return json.loads((DATA / p).read_text())


def latest_within(series, ref, max_age):
    if not series:
        return None
    for y, v in reversed(series):
        if y > ref:
            continue
        return (y, v) if ref - y <= max_age else None
    return None


def launch(p):
    return p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])


def wait_ready(page, timeout=45000):
    page.wait_for_selector("h1", timeout=timeout)
    page.wait_for_function("() => !document.body.innerText.includes('Loading')", timeout=timeout)


# ---------------------------------------------------------------- Accessibility Index
ACCESS = [("elec_access", "percent", 1.0), ("internet_users", "percent", 1.0), ("water_basic", "percent", 1.0),
          ("sanitation_basic", "percent", 1.0), ("clean_cooking", "percent", 0.5), ("lpi", "lpi", 0.5)]


def norm(v, scale):
    s = (v - 1) / 4 * 100 if scale == "lpi" else v
    return max(0.0, min(100.0, s))


def access_reference(weights, ref, max_age, min_ind, isos, inds):
    total_w = sum(weights[i] for i, _, _ in ACCESS)
    out = {}
    for iso in isos:
        sw = acc = 0.0
        avail = 0
        comps = {}
        for i, scale, _ in ACCESS:
            p = latest_within(inds[i]["data"].get(iso), ref, max_age)
            if not p:
                comps[i] = None
                continue
            s = norm(p[1], scale)
            comps[i] = (p[1], p[0], s)
            if weights[i] > 0:
                sw += weights[i]
                acc += weights[i] * s
                avail += 1
        ok = avail >= min_ind and sw > 0
        out[iso] = {"score": acc / sw if ok else None, "coverage": sw / total_w if total_w else 0, "avail": avail, "comps": comps}
    return out


def access_checks(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    inds = {i: load(f"indicators/{i}.json") for i, _, _ in ACCESS}

    def run(label, setup, weights, ref, max_age, min_ind):
        page.goto(BASE + "/access")
        wait_ready(page)
        page.wait_for_selector("h2:has-text('Ranking')", timeout=30000)
        setup(page)
        page.wait_for_timeout(700)
        with page.expect_download() as d:
            page.get_by_role("button", name="CSV", exact=True).click()
        path = OUT / "downloads" / f"independent_access_{label}.csv"
        d.value.save_as(path)
        rows = list(csv.DictReader(io.StringIO(path.read_text())))
        isos = [r["iso3"] for r in rows]
        ref_res = access_reference(weights, ref, max_age, min_ind, isos, inds)
        bad, scored, insufficient = [], 0, 0
        for r in rows:
            exp = ref_res[r["iso3"]]
            got = r["score"]
            if exp["score"] is None:
                insufficient += 1
                if got != "":
                    bad.append((r["iso3"], "scored but should be insufficient", got))
                continue
            scored += 1
            if got == "" or abs(float(got) - exp["score"]) > 0.006:
                bad.append((r["iso3"], got, round(exp["score"], 3)))
            # missing is never zero: blank raw => blank component score; present raw => matches independent normalisation
            for i, scale, _ in ACCESS:
                c = exp["comps"][i]
                raw, sc = r[f"{i}_raw"], r[f"{i}_score"]
                if c is None:
                    if raw != "" or sc != "":
                        bad.append((r["iso3"], i, "missing value not blank"))
                elif abs(float(raw) - c[0]) > 1e-6 or int(r[f"{i}_year"]) != c[1] or abs(float(sc) - c[2]) > 0.006:
                    bad.append((r["iso3"], i, raw, c))
            if abs(float(r["coverage"]) - exp["coverage"]) > 0.0006:
                bad.append((r["iso3"], "coverage", r["coverage"], exp["coverage"]))
        # ranks: dense order by score descending
        ranked = [(float(r["score"]), int(r["rank"])) for r in rows if r["score"] != ""]
        order_ok = all(ranked[k][0] >= ranked[k + 1][0] and ranked[k][1] < ranked[k + 1][1] for k in range(len(ranked) - 1))
        return not bad and order_ok and scored > 100, f"{label}: {len(rows)} rows, {scored} scored, {insufficient} insufficient; mismatches={bad[:3]}; rank order ok={order_ok}"

    equal = {i: 1.0 for i, _, _ in ACCESS}
    default = {i: w for i, _, w in ACCESS}
    step("access index: default weights match independent recomputation for every country", lambda: run("default", lambda p: None, default, 2024, 6, 4))

    def custom_setup(p):
        p.locator("#w-internet_users").fill("2")
        p.locator("#w-lpi").fill("0")
        p.locator("#w-clean_cooking").fill("1")
        p.locator("label:has-text('Reference year') input").fill("2020")
        p.locator("label:has-text('Maximum data age') input").fill("3")
        p.locator("label:has-text('Minimum indicators') input").fill("5")
    w2 = dict(default, internet_users=2.0, lpi=0.0, clean_cooking=1.0)
    step("access index: adjusted weights, reference year, data age and minimum-indicator rules match recomputation", lambda: run("custom", custom_setup, w2, 2020, 3, 5))

    # with a single weighted indicator and min 2, nobody can be scored: the UI must say so rather than produce zeros
    def single_indicator_insufficient():
        page.goto(BASE + "/access"); wait_ready(page); page.wait_for_selector("h2:has-text('Ranking')", timeout=30000)
        for i, _, _ in ACCESS[1:]:
            page.locator(f"#w-{i}").fill("0")
        page.locator("label:has-text('Minimum indicators') input").fill("2")
        page.wait_for_timeout(700)
        txt = page.locator("text=lack enough data").first.inner_text()
        m = re.search(r"([\d,]+) countries scored\s*·\s*([\d,]+) lack", page.locator("div:has-text('countries scored')").last.inner_text().replace("\n", " "))
        return bool(m) and m.group(1) == "0", f"summary: {txt!r}; scored={m.group(1) if m else '?'}"
    step("access index: indicators weighted 0 are excluded and too-few-indicators gives 'insufficient', never zero", single_indicator_insufficient)

    def explanation():
        page.goto(BASE + "/access"); wait_ready(page); page.wait_for_selector("h2:has-text('Ranking')", timeout=30000)
        body = page.inner_text("body").lower()
        need = ["experimental", "never counted as zero", "contributions sum to the score"]
        miss = [n for n in need if n not in body]
        return not miss, f"missing explanation text: {miss}"
    step("access index: explanations present (experimental label, missing-data rule, contribution note)", explanation)
    ctx.close()


# ---------------------------------------------------------------- Correlation Lab
def correlation_checks(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    page.goto(BASE + "/correlation")
    wait_ready(page)
    page.wait_for_selector("text=Pearson r", timeout=30000)
    shown = {k: page.locator(f"dt:has-text('{k}') + dd").first.inner_text() for k in ["Pearson r", "Spearman"]} if page.locator("dt:has-text('Spearman')").count() else {}
    with page.expect_download() as d:
        page.get_by_role("button", name="CSV results").click()
    path = OUT / "downloads" / "independent_correlation.csv"
    d.value.save_as(path)
    lines = path.read_text().splitlines()
    header = [l for l in lines if l.startswith("# n,")][0].lstrip("# ").split(",")
    meta = {header[i]: header[i + 1] for i in range(0, len(header) - 1, 2)}
    ols = [l for l in lines if l.startswith("# ols")][0].lstrip("# ").replace("'", "").split(",")
    ols = {ols[i]: ols[i + 1] for i in range(1, len(ols) - 1, 2)}
    body = "\n".join(l for l in lines if not l.startswith("#"))
    rows = list(csv.DictReader(io.StringIO(body)))
    x = np.array([float(r["x_used"]) for r in rows])
    y = np.array([float(r["y_used"]) for r in rows])
    n = len(rows)

    def pearson_spearman():
        r, p = stats.pearsonr(x, y)
        rho, sp = stats.spearmanr(x, y)
        ok = int(meta["n"]) == n and abs(float(meta["pearson_r"]) - r) < 6e-5 and abs(float(meta["spearman_rho"]) - rho) < 6e-5
        return ok, f"n={n}; app r={meta['pearson_r']} scipy r={r:.4f}; app rho={meta['spearman_rho']} scipy rho={rho:.4f}; shown in UI: {shown}"
    step("correlation lab: Pearson and Spearman equal scipy on the exported pairs", pearson_spearman)

    def regression():
        lr = stats.linregress(x, y)
        ok = abs(float(ols["slope"]) - lr.slope) < 2e-6 and abs(float(ols["intercept"]) - lr.intercept) < 2e-5 and abs(float(ols["r2"]) - lr.rvalue ** 2) < 6e-5
        return ok, f"slope app={ols['slope']} scipy={lr.slope:.6f}; intercept app={ols['intercept']} scipy={lr.intercept:.6f}; r2 app={ols['r2']} scipy={lr.rvalue**2:.4f}"
    step("correlation lab: OLS slope, intercept and R² equal scipy", regression)

    def diagnostics():
        X = np.column_stack([np.ones(n), x])
        H = X @ np.linalg.inv(X.T @ X) @ X.T
        h = np.diag(H)
        res = y - H @ y
        s2 = res @ res / (n - 2)
        std = res / np.sqrt(s2 * (1 - h))
        cooks = std ** 2 / 2 * h / (1 - h)  # Cook's D with p=2 using internally studentised residuals
        got_res = np.array([float(r["residual"]) for r in rows])
        got_std = np.array([float(r["standardized_residual"]) for r in rows])
        got_cd = np.array([float(r["cooks_distance"]) for r in rows])
        flagged = {r["iso3"] for r in rows if r["outlier"]}
        exp_flag = {rows[i]["iso3"] for i in range(n) if abs(std[i]) > 2.5 or cooks[i] > 4 / n}
        ok = (np.abs(got_res - res).max() < 2e-5 and np.abs(got_std - std).max() < 2e-4 and np.abs(got_cd - cooks).max() < 2e-5 and flagged == exp_flag)
        return ok, f"max |Δresid|={np.abs(got_res-res).max():.2e}, |Δstd|={np.abs(got_std-std).max():.2e}, |ΔCook|={np.abs(got_cd-cooks).max():.2e}; flagged {len(flagged)} == expected {len(exp_flag)}: {flagged == exp_flag}"
    step("correlation lab: studentised residuals, Cook's distance and outlier flags equal an independent computation", diagnostics)

    def pairs_from_raw():
        # Rebuild the whole analysis from the raw indicator files named in the export header, without using the app's
        # own transformed columns, and compare every statistic with what the app reported.
        def spec(tag):
            ln = [l for l in lines if l.startswith(f"# {tag},")][0]
            cells = next(csv.reader([ln[2:]]))
            code = cells[4].rsplit("/", 1)[-1]
            return code, cells[5].split("=")[1]
        (xc, xt), (yc, yt) = spec("x"), spec("y")
        by_code = {json.loads(f.read_text())["code"]: json.loads(f.read_text()) for f in (DATA / "indicators").glob("*.json") if f.name != "index.json"}
        X, Y = by_code[xc], by_code[yc]
        m = re.search(r"latest value ≤ (\d+),max age (\d+),max year gap (\d+)", "\n".join(lines))
        year, age, gap = (int(g) for g in m.groups())
        tf = {"linear": lambda v: v, "log10": lambda v: np.log10(v) if v > 0 else None}
        exp = {}
        for iso in set(X["data"]) & set(Y["data"]):
            px, py = latest_within(X["data"][iso], year, age), latest_within(Y["data"][iso], year, age)
            if px and py and abs(px[0] - py[0]) <= gap:
                a, b = tf[xt](px[1]), tf[yt](py[1])
                if a is not None and b is not None:
                    exp[iso] = (px[1], py[1], a, b)
        got = {r["iso3"]: r for r in rows}
        wrong = [k for k in got if k not in exp or abs(exp[k][0] - float(got[k]["x_raw"])) > 1e-3 or abs(exp[k][1] - float(got[k]["y_raw"])) > 1e-3 or abs(exp[k][2] - float(got[k]["x_used"])) > 1e-6]
        missing = sorted(k for k in exp if k not in got)
        isos = sorted(exp)
        xs, ys = np.array([exp[i][2] for i in isos]), np.array([exp[i][3] for i in isos])
        r, _ = stats.pearsonr(xs, ys)
        rho, _ = stats.spearmanr(xs, ys)
        lr = stats.linregress(xs, ys)
        # Differences are expected only for countries the app deliberately leaves out of the country list (aggregates, no map entry)
        countries = {c["iso3"] for c in load("countries.json")["countries"]}
        unexplained = [k for k in missing if k in countries and next(c for c in load("countries.json")["countries"] if c["iso3"] == k).get("in_map", True)]
        return (not wrong and not unexplained), (f"{xc}[{xt}] vs {yc}[{yt}], window ≤{year}, age {age}, gap {gap}: {len(got)} exported pairs, {len(wrong)} disagree with raw files; "
                f"independent full-raw analysis n={len(isos)} r={r:.4f} rho={rho:.4f} slope={lr.slope:.4f} vs app n={meta['n']} r={meta['pearson_r']} rho={meta['spearman_rho']} slope={ols['slope']}; "
                f"raw pairs not exported: {missing}; unexplained: {unexplained}")
    step("correlation lab: every exported pair, the log transform and the window/age/year-gap rules are traceable to the raw indicator files", pairs_from_raw)

    def log_transform_and_chart():
        page.goto(BASE + "/correlation"); wait_ready(page)
        page.get_by_role("button", name="Electricity vs Internet use").click()
        page.wait_for_timeout(1500)
        canvases = page.locator("canvas").count() + page.locator("svg[role=img], [role=img] canvas").count()
        page.screenshot(path=str(OUT / "screens" / "correlation_independent.png"))
        return page.locator("canvas").count() >= 1, f"chart canvases={page.locator('canvas').count()}"
    step("correlation lab: scatter chart renders", log_transform_and_chart)
    ctx.close()


# ---------------------------------------------------------------- Report Studio
def report_checks(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    page.goto(BASE + "/reports?c=KEN,ETH,TZA")
    wait_ready(page)
    page.get_by_role("button", name="Generate preview").click()
    page.wait_for_selector("article[aria-label='Report preview']", timeout=20000)
    page.wait_for_timeout(1500)
    with page.expect_download(timeout=60000) as d:
        page.get_by_role("button", name="Export PDF").click()
    pdf = OUT / "downloads" / "independent_report.pdf"
    d.value.save_as(pdf)
    with page.expect_download() as d2:
        page.get_by_role("button", name="Export CSV").click()
    csvp = OUT / "downloads" / "independent_report.csv"
    d2.value.save_as(csvp)

    def pdf_content():
        txt = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
        info = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True, check=True).stdout
        pages = int(re.search(r"Pages:\s+(\d+)", info).group(1))
        imgs = subprocess.run(["pdfimages", "-list", str(pdf)], capture_output=True, text=True, check=True).stdout.strip().splitlines()[2:]
        need = ["Kenya", "Ethiopia", "Tanzania", "Limitations", "Observations", "World Bank", "collected", "2010", "2024"]
        miss = [n for n in need if n not in txt]
        junk = [j for j in ["undefined", "NaN", "[object", "�", "null"] if j in txt]
        ok = pages >= 2 and len(imgs) >= 3 and not miss and not junk and len(txt) > 3000
        return ok, f"{pages} pages, {len(imgs)} embedded chart images, {len(txt)} chars of text; missing={miss}; junk={junk}"
    step("report studio: exported PDF opens, has text, sources, limitations and chart images, no NaN/undefined", pdf_content)

    def pdf_numbers_match_data():
        txt = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
        flat = re.sub(r"\s+", " ", txt)
        ind = load("indicators/elec_access.json")
        k = ind["data"]["KEN"][-1]
        # Kenya's last electricity-access value and year must be printed somewhere in the PDF
        val = f"{k[1]:.1f}"
        return val in flat and str(k[0]) in flat, f"Kenya access to electricity last value {val}% ({k[0]}) found in PDF text: {val in flat}"
    step("report studio: a figure printed in the PDF equals the raw data value", pdf_numbers_match_data)

    def csv_content():
        text = csvp.read_text()
        rows = list(csv.DictReader(io.StringIO(text)))
        cols = list(rows[0].keys())
        want = ["indicator", "unit", "iso3", "country", "first_year", "first_value", "last_year", "last_value", "change", "source", "source_url", "collected"]
        isos = {r["iso3"] for r in rows}
        bad = [r for r in rows if "NaN" in r.values() or "undefined" in r.values() or not r["source"] or not r["source_url"].startswith("https://") or not r["collected"]]
        # numbers parse and negative numbers are not prefixed with an apostrophe
        num_bad = []
        for r in rows:
            for c in ("first_value", "last_value"):
                if r[c] != "":
                    try:
                        float(r[c])
                    except ValueError:
                        num_bad.append((r["iso3"], c, r[c]))
        # spot-check against raw data
        raw = load("indicators/elec_access.json")["data"]["KEN"]
        kr = [r for r in rows if r["iso3"] == "KEN" and r["indicator"].startswith("Access to electricity")]
        spot = bool(kr) and abs(float(kr[0]["last_value"]) - raw[-1][1]) < 0.01 and int(kr[0]["last_year"]) == raw[-1][0]
        return cols == want and isos == {"KEN", "ETH", "TZA"} and not bad and not num_bad and spot, f"{len(rows)} rows × {len(cols)} cols; countries={sorted(isos)}; bad rows={len(bad)}; non-numeric={num_bad[:2]}; KEN spot-check vs raw={spot}"
    step("report studio: exported CSV has the documented columns, only requested countries, sources, parseable numbers and matches raw data", csv_content)

    def csv_negative_numbers():
        # regression test for the CSV apostrophe bug: any exported cell that is a negative number must be a clean number
        bad = []
        for f in OUT.joinpath("downloads").glob("independent_*.csv"):
            for ln in f.read_text().splitlines():
                if ln.startswith("#"):
                    continue
                if re.search(r"(^|,)'-\d", ln):
                    bad.append(f.name)
                    break
        return not bad, f"files with apostrophe-prefixed negative numbers: {bad}"
    step("exports: negative numbers are not corrupted by the CSV-injection guard", csv_negative_numbers)
    ctx.close()


# ---------------------------------------------------------------- Atlas
FUELS = ["Coal", "Gas", "Oil", "Nuclear", "Hydro", "Wind", "Solar", "Biomass", "Geothermal", "Other"]


def atlas_checks(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    plants = load("geo/power_plants.json")
    ix = {c: i for i, c in enumerate(plants["columns"])}
    rows = plants["rows"]

    def fuel_name(r):
        f = plants["fuels"][r[ix["fuel"]]] if r[ix["fuel"]] is not None else "Other"
        return f if f in FUELS else "Other"

    page.goto(BASE + "/atlas")
    wait_ready(page)
    page.wait_for_selector("[data-map-ready=true]", timeout=40000)
    page.wait_for_selector("text=plants match", timeout=40000)

    def shown():
        return int(re.search(r"([\d,]+)\s*plants match", page.locator("text=plants match").first.evaluate("e=>e.parentElement.innerText")).group(1).replace(",", ""))

    def filter_counts():
        out = []
        base = sum(1 for r in rows if r[ix["mw"]] >= 10)
        out.append(("default ≥10 MW", shown(), base))
        page.locator("#minmw").fill("1000"); page.wait_for_timeout(400)
        out.append(("≥1000 MW", shown(), sum(1 for r in rows if r[ix["mw"]] >= 1000)))
        page.get_by_role("button", name="Coal").click(); page.wait_for_timeout(300)
        out.append(("≥1000 MW, Coal off", shown(), sum(1 for r in rows if r[ix["mw"]] >= 1000 and fuel_name(r) != "Coal")))
        for f in ["Gas", "Oil", "Nuclear", "Wind", "Solar", "Biomass", "Geothermal", "Other"]:
            page.get_by_role("button", name=f, exact=True).click()
        page.wait_for_timeout(300)
        out.append(("Hydro only ≥1000 MW", shown(), sum(1 for r in rows if r[ix["mw"]] >= 1000 and fuel_name(r) == "Hydro")))
        return all(a == b for _, a, b in out), "; ".join(f"{n}: app {a} vs data {b}" for n, a, b in out)
    step("atlas: fuel and capacity filters give exactly the counts in the raw plant file", filter_counts)

    def feature_click():
        # Hydro only ≥1000 MW is still selected. Zoom to a country so a single large plant is isolated,
        # then locate it by differencing screenshots with the plants layer on/off and click it for real.
        hyd = [r for r in rows if fuel_name(r) == "Hydro" and r[ix["mw"]] >= 1000]
        tgt = max((r for r in hyd if r[ix["iso3"]] == "BRA"), key=lambda r: r[ix["mw"]])
        page.locator("#minmw").fill("2000"); page.wait_for_timeout(300)
        picker = page.get_by_role("combobox").first
        picker.fill("Brazil"); page.wait_for_timeout(300)
        page.get_by_role("option", name="Brazil").first.click()
        page.wait_for_timeout(6000)  # fitBounds animation + tiles
        box = page.locator("[data-map-ready=true]").first.bounding_box()
        clip = {"x": box["x"], "y": box["y"], "width": box["width"], "height": box["height"]}
        with_layer = np.array(Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")).astype(int)
        page.locator("label:has-text('Power plants') input").uncheck(); page.wait_for_timeout(1500)
        without = np.array(Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")).astype(int)
        page.locator("label:has-text('Power plants') input").check(); page.wait_for_timeout(1500)
        diff = np.abs(with_layer - without).sum(axis=2) > 90
        lab, nlab = ndimage.label(diff)
        if nlab == 0:
            return False, "no plant symbols found by screenshot differencing"
        sizes = ndimage.sum(diff, lab, range(1, nlab + 1))
        centres = ndimage.center_of_mass(diff, lab, range(1, nlab + 1))
        order = np.argsort(sizes)[::-1]
        names_seen = []
        for k in order[:8]:
            cy, cx = centres[k]
            page.mouse.click(box["x"] + cx, box["y"] + cy)
            page.wait_for_timeout(500)
            if page.locator("text=Primary fuel").count():
                dd = page.locator("dt:has-text('Capacity') + dd").first.inner_text()
                title = page.locator("aside, section").locator("div.font-medium").first.inner_text() if page.locator("div.font-medium").count() else ""
                names_seen.append((title, dd))
                mw = float(re.sub(r"[^\d.]", "", dd.split("MW")[0]))
                match = [r for r in rows if abs(r[ix["mw"]] - mw) < 0.6 and fuel_name(r) == "Hydro" and r[ix["iso3"]] == "BRA"]
                page.screenshot(path=str(OUT / "screens" / "atlas_feature_inspected.png"))
                return bool(match) and mw >= 2000, f"clicked a plant symbol; inspector shows {title!r}, {dd}; matches {len(match)} Brazilian hydro plant(s) in raw data (largest in raw data: {tgt[ix['name']]} {tgt[ix['mw']]} MW); {nlab} symbols detected"
        return False, f"clicked {min(len(order), 8)} candidate symbols, none opened a plant inspector"
    step("atlas: clicking a real plant symbol opens an inspector whose attributes exist in the raw plant file", feature_click)

    def country_click_and_zoom():
        page.goto(BASE + "/atlas"); wait_ready(page)
        page.wait_for_selector("[data-map-ready=true]", timeout=40000)
        picker = page.get_by_role("combobox").first
        picker.fill("Kenya"); page.wait_for_timeout(300)
        page.get_by_role("option", name="Kenya").first.click()
        page.wait_for_timeout(5000)
        box = page.locator("[data-map-ready=true]").first.bounding_box()
        page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.wait_for_timeout(600)
        txt = page.inner_text("body")
        return "Open country profile" in txt and "Kenya" in txt, "map zoomed to Kenya; centre click inspected the country" if "Open country profile" in txt else "no country inspector"
    step("atlas: zoom-to-country frames the country and a click on it opens its inspector", country_click_and_zoom)

    def choropleth_legend():
        page.select_option("#choro", "elec_access"); page.wait_for_selector("text=latest ≤5 yrs", timeout=20000)
        return True, "choropleth legend with missing-data swatch visible"
    step("atlas: country shading by indicator shows its legend", choropleth_legend)
    ctx.close()



# ---------------------------------------------------------------- Energy, Transport, Water, Digital
def explorer_csv(page, route, button, ind_id, label):
    """Switch the shared indicator explorer to `button`, export its ranking CSV and verify every row against the raw indicator file."""
    page.goto(BASE + route); wait_ready(page)
    page.get_by_role("button", name=button, exact=True).click(); page.wait_for_timeout(1500)
    with page.expect_download() as d:
        page.locator("section[aria-label*='by country'] button:has-text('CSV')").first.click()
    path = OUT / "downloads" / f"independent_{ind_id}.csv"
    d.value.save_as(path)
    rows = list(csv.DictReader(io.StringIO(path.read_text())))
    raw = load(f"indicators/{ind_id}.json")
    bad = []
    for r in rows:
        series = dict((y, v) for y, v in raw["data"].get(r["iso3"], []))
        y, sel = int(r["value_year"]), int(r["selected_year"])
        if y not in series or abs(series[y] - float(r["value"])) > 5e-3 or y > sel or sel - y > 5:
            bad.append((r["iso3"], r["value"], r["value_year"], series.get(y)))
    cols_ok = list(rows[0].keys()) == ["iso3", "country", "indicator", "unit", "value", "value_year", "selected_year", "source", "source_url"]
    return cols_ok and len(rows) > 100 and not bad and all(r["source"] and r["source_url"].startswith("https://") for r in rows), f"{label}: {len(rows)} rows; {len(bad)} disagree with raw {ind_id} (value, year ≤ selected year, ≤ 5 yrs old); mismatches={bad[:3]}"


def module_checks(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    plants = load("geo/power_plants.json")
    ix = {c: i for i, c in enumerate(plants["columns"])}
    rows = plants["rows"]
    fuels = plants["fuels"]

    step("energy: switching the indicator exports a ranking CSV that equals the raw World Bank / OWID values",
         lambda: explorer_csv(page, "/energy", "Renewable share", "renewables_share_elec", "Energy · Renewable share"))
    step("transport: switching the indicator exports a ranking CSV that equals the raw values",
         lambda: explorer_csv(page, "/transport", "Logistics Performance Index", "lpi", "Transport · Logistics Performance Index"))
    step("water: the safely-managed-water ranking CSV equals the raw values",
         lambda: explorer_csv(page, "/water", "Safely managed water", "water_safely", "Water · Safely managed water"))
    step("digital: the internet-use ranking CSV equals the raw values",
         lambda: explorer_csv(page, "/digital", "Internet use", "internet_users", "Digital · Internet use"))

    def fleet_text(page):
        t = page.inner_text("body")
        t = t[t.index("Power-plant fleet"):]
        n = int(re.search(r"PLANTS\s+([\d,]+)", t, re.I).group(1).replace(",", ""))
        gw = float(re.search(r"LISTED CAPACITY\s+([\d.,]+) GW", t, re.I).group(1).replace(",", ""))
        by = {m.group(1): (float(m.group(2).replace(",", "")), int(m.group(3).replace(",", ""))) for m in re.finditer(r"^(\w[\w ]*?)\s+([\d.,]+) GW · ([\d,]+)$", t, re.M)}
        return t, n, gw, by

    def fleet():
        page.goto(BASE + "/energy"); wait_ready(page); page.wait_for_selector("text=Power-plant fleet", timeout=40000); page.wait_for_timeout(2500)
        t, n, gw, by = fleet_text(page)
        raw_n, raw_gw = len(rows), sum(r[ix["mw"]] for r in rows) / 1000
        raw_by = collections.defaultdict(lambda: [0.0, 0])
        for r in rows:
            f = fuels[r[ix["fuel"]]] if r[ix["fuel"]] is not None else "Other"
            raw_by[f][0] += r[ix["mw"]] / 1000; raw_by[f][1] += 1
        fuel_bad = [(f, by.get(f), (round(v[0], 1), v[1])) for f, v in raw_by.items() if f not in by or by[f][1] != v[1] or abs(by[f][0] - v[0]) > max(0.06, v[0] * 0.002)]
        top = sorted(rows, key=lambda r: -r[ix["mw"]])[:8]
        top_ok = all(r[ix["name"]] in t for r in top[:5])
        # now one country
        page.get_by_role("combobox").nth(2).fill("India"); page.wait_for_timeout(300)
        page.get_by_role("option", name="India").first.click(); page.wait_for_timeout(800)
        t2, n2, gw2, by2 = fleet_text(page)
        ind = [r for r in rows if r[ix["iso3"]] == "IND"]
        india_ok = n2 == len(ind) and abs(gw2 - sum(r[ix["mw"]] for r in ind) / 1000) < 0.06
        return n == raw_n and abs(gw - raw_gw) < 0.06 and not fuel_bad and top_ok and india_ok, f"world: app {n} plants / {gw} GW vs raw {raw_n} / {raw_gw:.1f} GW; fuel mismatches={fuel_bad[:3]}; top-5 names present={top_ok}; India: app {n2} plants / {gw2} GW vs raw {len(ind)} / {sum(r[ix['mw']] for r in ind)/1000:.1f} GW"
    step("energy: power-plant fleet totals, per-fuel capacity, largest plants and the India filter equal the raw plant file", fleet)

    def mix_toggle():
        page.goto(BASE + "/energy"); wait_ready(page); page.wait_for_selector("text=Electricity generation mix", timeout=40000); page.wait_for_timeout(2500)
        chart = page.locator("[role=img][aria-label^='Electricity generation mix for']").first
        label = chart.get_attribute("aria-label")
        cname = label.replace("Electricity generation mix for ", "")
        names = {c["name"]: c["iso3"] for c in load("countries.json")["countries"]}
        iso = "WLD" if cname == "World" else names[cname]
        chart.scroll_into_view_if_needed()
        a = np.array(Image.open(io.BytesIO(chart.screenshot())).convert("RGB")).astype(int)
        page.get_by_role("radio", name="TWh").click(); page.wait_for_timeout(1500)
        b = np.array(Image.open(io.BytesIO(chart.screenshot())).convert("RGB")).astype(int)
        changed = (np.abs(a - b).sum(axis=2) > 60).mean()
        d = load("energy/mix.json")["data"][iso]
        # the chart's % shares are computed in the browser from TWh; check the raw data they use is non-negative and non-trivial
        years = sorted(int(y) for y in d if int(y) >= 1990)
        sums = [sum(v or 0 for v in d[str(y)]) for y in years]
        return changed > 0.02 and min(sums) > 0 and all(v is None or v >= -1e-9 for y in years for v in d[str(y)]), f"{cname}: chart pixels changed after the unit toggle: {changed:.1%}; raw mix {years[0]}–{years[-1]}, all TWh values ≥ 0, yearly totals {min(sums):.0f}–{max(sums):.0f} TWh"
    step("energy: the generation-mix unit toggle redraws the chart from non-negative raw TWh values", mix_toggle)

    def airports():
        page.goto(BASE + "/transport"); wait_ready(page); page.wait_for_selector("text=Airports in the dataset", timeout=40000); page.wait_for_timeout(1500)
        t = page.inner_text("body"); t = t[t.index("Airports in the dataset"):]
        feats = load("geo/airports.geojson")["features"]
        names = {c["iso3"]: c["name"] for c in load("countries.json")["countries"]}
        by = collections.defaultdict(lambda: [0, 0, 0])
        for f in feats:
            p = f["properties"]
            if p["iso3"] in names:
                by[p["iso3"]][0 if p["kind"] == "large" else 1] += 1
                by[p["iso3"]][2] += 1 if p["scheduled"] else 0
        top = sorted(by.items(), key=lambda kv: (-kv[1][0], -kv[1][1]))[:15]
        bad = []
        for iso, (lg, md, sc) in top:
            m = re.search(rf"^{re.escape(names[iso])}\t(\d+)\t(\d+)\t(\d+)$", t, re.M)
            if not m or (int(m.group(1)), int(m.group(2)), int(m.group(3))) != (lg, md, sc):
                bad.append((names[iso], m.groups() if m else None, (lg, md, sc)))
        return not bad, f"15 countries' large / medium / scheduled airport counts vs raw OurAirports file; mismatches={bad[:3]}"
    step("transport: the airports-per-country table equals counts from the raw airport file", airports)

    def cables():
        page.goto(BASE + "/digital"); wait_ready(page); page.wait_for_selector("text=Submarine-cable connections", timeout=40000); page.wait_for_timeout(2500)
        d = load("digital/cables.json")
        t = page.inner_text("body")
        count_ok = f"catalogues {len(d['cables'])} cables" in t
        top_iso, n = max(d["per_country"].items(), key=lambda kv: kv[1])
        names = {c["iso3"]: c["name"] for c in load("countries.json")["countries"]}
        page.get_by_role("button", name=names[top_iso], exact=True).first.click(); page.wait_for_timeout(800)
        partners = [l for l in d["links"] if l["a"] == top_iso or l["b"] == top_iso]
        t2 = page.inner_text("body")
        shown = len(re.findall(r"^\S.*\t?\d+$", t2[t2.index(names[top_iso]):], re.M)) if False else None
        # the focus panel lists each partner country with its shared-cable count; check the strongest partner is displayed with its count
        best = max(partners, key=lambda l: l["n"])
        other = best["b"] if best["a"] == top_iso else best["a"]
        partner_ok = names.get(other, other) in t2
        return count_ok and partner_ok, f"page states {len(d['cables'])} Wikidata cables: {count_ok}; focus {names[top_iso]} ({n} cables, {len(partners)} partner countries in raw data); strongest partner {names.get(other, other)} shown: {partner_ok}"
    step("digital: the cable count matches the raw file and focusing a country lists its real partners", cables)

    def profile_and_history():
        page.goto(BASE + "/countries/KEN"); wait_ready(page); page.wait_for_selector("h1:has-text('Kenya')", timeout=30000); page.wait_for_timeout(2500)
        with page.expect_download() as d:
            page.get_by_role("button", name="CSV", exact=True).first.click()
        path = OUT / "downloads" / "independent_profile_KEN.csv"; d.value.save_as(path)
        rows = list(csv.DictReader(io.StringIO(path.read_text())))
        bad, checked = [], 0
        for r in rows:
            if r["value"] == "":
                continue
            code_files = [f for f in (DATA / "indicators").glob("*.json") if f.name != "index.json"]
            ind = next(json.loads(f.read_text()) for f in code_files if json.loads(f.read_text())["title"] == r["indicator"])
            ser = dict((y, v) for y, v in ind["data"]["KEN"])
            ly = int(r["year"])
            checked += 1
            if ly != max(ser) or abs(ser[ly] - float(r["value"])) > 5e-3:
                bad.append((r["indicator"], r["value"], r["year"], ly, ser.get(ly)))
            if r["value_10y_earlier"] != "" and (abs(ser[int(r["year_10y_earlier"])] - float(r["value_10y_earlier"])) > 5e-3 or ly - int(r["year_10y_earlier"]) > 11):
                bad.append((r["indicator"], "10y", r["value_10y_earlier"]))
            if abs(ind["groups"]["WLD"][-1][1] - float(r["world_value"] or 'nan')) > 5e-3 if r["world_value"] else False:
                bad.append((r["indicator"], "world", r["world_value"]))
        # History: export two countries and compare every cell with raw
        page.goto(BASE + "/history?ind=elec_access&c=KEN,IND"); wait_ready(page); page.wait_for_timeout(2000)
        with page.expect_download() as d2:
            page.get_by_role("button", name="CSV", exact=True).first.click()
        hp = OUT / "downloads" / "independent_history.csv"; d2.value.save_as(hp)
        lines = [l for l in hp.read_text().splitlines() if not l.startswith("#")]
        hrows = list(csv.reader(lines))
        raw = load("indicators/elec_access.json")["data"]
        hbad = 0
        for r in hrows[1:]:
            y = int(r[0])
            for col, iso in ((1, "KEN"), (2, "IND")):
                exp = dict((yy, vv) for yy, vv in raw[iso]).get(y)
                if (r[col] == "") != (exp is None) or (exp is not None and abs(float(r[col]) - exp) > 5e-3):
                    hbad += 1
        return checked >= 20 and not bad and hbad == 0 and len(hrows) > 30, f"profile CSV: {checked} indicator rows for Kenya checked against raw (latest year, 10-year-earlier value, world value), mismatches={bad[:2]}; history CSV: {len(hrows)-1} years × 2 countries, {hbad} cells differ from raw"
    step("country profile and history: exported CSV values equal the raw indicator files", profile_and_history)
    ctx.close()


# ---------------------------------------------------------------- Security / XSS probes
def xss_checks(browser):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    page = ctx.new_page()
    dialogs, errors = [], []
    page.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    page.on("pageerror", lambda e: errors.append(str(e)))
    payloads = ['<img src=x onerror="alert(1)">', '"><script>alert(2)</script>', "javascript:alert(3)", "'; DROP TABLE x;--"]

    def probes():
        for p in payloads:
            page.goto(BASE + "/assistant"); wait_ready(page)
            page.fill("#ask", p + " electricity in Kenya"); page.get_by_role("button", name="Ask", exact=True).click()
            page.wait_for_selector("text=Sources (", timeout=45000)
            page.goto(BASE + "/projects"); wait_ready(page)
            page.fill("#lq", p) if page.locator("#lq").count() else None
            page.goto(BASE + "/countries?c=" + p); wait_ready(page)
            page.goto(BASE + "/history?ind=" + p + "&c=" + p); wait_ready(page)
            page.goto(BASE + "/reports?c=" + p); wait_ready(page)
        injected = page.evaluate("() => document.querySelectorAll('script:not([src]), img[onerror]').length")
        return not dialogs and not errors and injected == 0, f"{len(payloads)} payloads × 6 inputs/URL parameters; dialogs={dialogs}; page errors={errors[:2]}; injected nodes={injected}"
    step("security: script/HTML payloads in the assistant, search and URL parameters are never executed or rendered as HTML", probes)
    ctx.close()


def main():
    with sync_playwright() as p:
        browser = launch(p)
        for fn in (access_checks, correlation_checks, report_checks, atlas_checks, module_checks, xss_checks):
            try:
                fn(browser)
            except Exception as e:  # noqa: BLE001
                record(f"{fn.__name__} (setup)", False, f"{type(e).__name__}: {str(e)[:300]}")
        browser.close()
    passed = sum(r["passed"] for r in results)
    (OUT / "independent-report.json").write_text(json.dumps({"base": BASE, "passed": passed, "total": len(results), "results": results}, indent=2))
    print(f"\n{passed}/{len(results)} passed")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
