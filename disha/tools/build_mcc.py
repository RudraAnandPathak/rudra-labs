"""Builds public/data/india/mcc.json from an MCC NEET-UG seat-allotment list
(columns: sno, rank, quota, institute, course, allottedCategory, candidateCategory, phase, state).
Each group (institute, course, quota, allotted category) keeps its opening rank, closing rank
(last rank allotted in that round) and number of seats allotted.
Run: python3 -I tools/build_mcc.py <allotment.csv> <year> <round> public/data/india/mcc.json
"""
import csv, json, sys, re
from collections import defaultdict

src, year, rnd, out_path = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
KEEP = {
    "All India": "AIQ",
    "Open Seat Quota": "OPEN_SEAT",
    "Self-Financed Merit Seat": "DEEMED",
    "Delhi University Quota": "DU",
    "IP University Quota": "IPU",
}
COURSES = {"MBBS", "BDS"}

def short_name(full):
    parts = [p.strip() for p in full.split(",") if p.strip()]
    name = parts[0]
    if len(name) <= 10 and len(parts) > 1:
        name = f"{name}, {parts[1]}"
    name = re.sub(r"\s+", " ", name)
    if name.isupper():
        name = " ".join(w if w in {"AIIMS", "JIPMER", "ESIC", "ESI", "GMC", "PGIMER", "KGMU", "BHU", "AMU"} else w.capitalize() for w in name.split(" "))
    return name

groups = defaultdict(lambda: {"ranks": [], "full": "", "state": ""})
for r in csv.DictReader(open(src, encoding="utf-8")):
    q = KEEP.get(r["quota"])
    if not q or r["course"] not in COURSES:
        continue
    key = (short_name(r["institute"]), r["course"], q, r["allottedCategory"])
    g = groups[key]
    g["ranks"].append(int(r["rank"]))
    g["full"] = r["institute"]
    g["state"] = r["state"]

insts, idx, rows = [], {}, []
for (name, course, quota, cat), g in sorted(groups.items()):
    if name not in idx:
        idx[name] = len(insts)
        insts.append({"name": name, "state": g["state"], "full": re.sub(r"\s+", " ", g["full"])[:220]})
    rk = sorted(g["ranks"])
    rows.append([idx[name], course, quota, cat, rk[0], rk[-1], len(rk)])

json.dump({
    "source": f"MCC NEET-UG counselling {year}, Round {rnd} seat allotment list (mcc.nic.in)",
    "year": year, "round": rnd,
    "quotas": {"AIQ": "All India Quota (15%, government colleges)", "OPEN_SEAT": "Open seats (AIIMS, JIPMER, central institutions)", "DEEMED": "Deemed universities (paid seats)", "DU": "Delhi University quota (Delhi students)", "IPU": "IP University quota (Delhi students)"},
    "columns": ["institute", "course", "quota", "category", "open", "close", "allotted"],
    "institutes": insts, "rows": rows,
}, open(out_path, "w"), separators=(",", ":"))
print("institutes", len(insts), "rows", len(rows))
