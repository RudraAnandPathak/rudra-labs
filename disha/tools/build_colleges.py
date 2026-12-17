"""Builds public/data/abroad/colleges.json from Quadfile discovery files
(schools-core*.json and schools-extended*.json; CC BY 4.0, from each school's Common Data Set + IPEDS).
Run: python3 -I tools/build_colleges.py <core.json> <extended.json> public/data/abroad/colleges.json
"""
import json, sys

core, ext, out_path = sys.argv[1:4]
schools = json.load(open(core))["schools"] + json.load(open(ext))["schools"]

# Need-blind for international applicants (meet full need), as published by each college (checked Dec 2026).
NEED_BLIND_INTL = {"harvard", "yale", "princeton", "mit", "amherst", "dartmouth", "bowdoin", "brown"}

out, seen = [], set()
for s in schools:
    rate = (s.get("admit") or {}).get("rate_pct")
    if rate is None or (s.get("admit") or {}).get("open_admission"):
        continue
    if (s.get("ug") or 0) < 400 or s["unitid"] in seen:
        continue
    seen.add(s["unitid"])
    cds = (s.get("cds") or {})
    adm = cds.get("admissions") or {}
    merit = cds.get("merit") or {}
    out.append({
        "n": s["name"], "slug": s.get("slug"), "st": s.get("state"), "city": s.get("city"),
        "ctl": {1: "public", 2: "private", 3: "private (for-profit)"}.get(s.get("control")),
        "admit": rate, "src": s["admit"].get("source"),
        "sat25": adm.get("sat25"), "sat75": adm.get("sat75"),
        "ug": s.get("ug"), "intl": (s.get("enrollment") or {}).get("intl"),
        "intlAid": merit.get("intl_aid_avg"),
        "net": ((s.get("cost") or {}).get("net_price") or {}).get("avg"),
        "earn": (s.get("cost") or {}).get("earnings_10yr"),
        "cs": "computer_science" in (s.get("majors") or {}),
        "nbi": s.get("slug") in NEED_BLIND_INTL,
    })
out.sort(key=lambda c: c["admit"])
json.dump({
    "source": "Quadfile (CC BY 4.0) — values from each college's Common Data Set (sections C1, C9) or, where none is published, IPEDS Fall 2024.",
    "count": len(out), "colleges": out,
}, open(out_path, "w"), separators=(",", ":"))
print(len(out), "colleges;", sum(1 for c in out if c["sat25"]), "with SAT ranges;", [c["n"] for c in out if c["nbi"]])
