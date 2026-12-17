"""Builds public/data/india/josaa.json from a JoSAA opening/closing-rank export.

Input: a CSV with columns year, round, institute_id, institute_name_raw, institute_type,
program_name_raw, degree, quota, seat_type, gender, open_rank_raw, close_rank_raw
plus institutes.csv (institute_id, name, short_name, type, state).
Run:  python3 -I tools/build_josaa.py <cutoffs.csv> <institutes.csv> public/data/india/josaa.json
"""
import csv, json, sys, re
from collections import defaultdict

cut_path, inst_path, out_path = sys.argv[1:4]

def num(s):
    s = (s or "").strip().rstrip("P").strip()
    try:
        return int(round(float(s)))
    except ValueError:
        return None

insts = {r["institute_id"]: r for r in csv.DictReader(open(inst_path, encoding="utf-8"))}
latest_round = defaultdict(int)
rows = list(csv.DictReader(open(cut_path, encoding="utf-8")))
for r in rows:
    latest_round[int(r["year"])] = max(latest_round[int(r["year"])], int(r["round"]))

# key = (institute_id, program, degree, quota, seat_type, gender)
data = defaultdict(dict)
for r in rows:
    y, rd = int(r["year"]), int(r["round"])
    prog = re.sub(r"\s*\(.*$", "", r["program_name_raw"]).strip()
    dur = re.search(r"\((\d) Years?", r["program_name_raw"])
    key = (r["institute_id"], prog, r["degree"], dur.group(1) if dur else "", r["quota"], r["seat_type"], r["gender"])
    c, o = num(r["close_rank_raw"]), num(r["open_rank_raw"])
    if c is None:
        continue
    d = data[key]
    if rd == latest_round[y]:
        d[f"c{y}"] = c
        d[f"o{y}"] = o
    if y == max(latest_round) and rd == 1:
        d["r1"] = c
    d["basis"] = "ADV" if r["rank_basis"] == "JEE_ADV_AIR" else "MAIN"

inst_ids = sorted({k[0] for k in data})
inst_index = {iid: i for i, iid in enumerate(inst_ids)}
programs, prog_index, out_rows = [], {}, []
Y = max(latest_round)
for key, d in sorted(data.items()):
    if f"c{Y}" not in d and f"c{Y-1}" not in d:
        continue
    iid, prog, deg, dur, quota, seat, gender = key
    pk = (iid, prog, deg, dur)
    if pk not in prog_index:
        prog_index[pk] = len(programs)
        programs.append([inst_index[iid], prog, deg, int(dur) if dur else None])
    out_rows.append([prog_index[pk], quota, seat, gender, d.get(f"o{Y}"), d.get(f"c{Y}"), d.get("r1"), d.get(f"c{Y-1}"), d.get(f"c{Y-2}")])

institutes = []
for iid in inst_ids:
    m = insts.get(iid, {})
    institutes.append({"id": iid, "name": m.get("name") or iid, "short": m.get("short_name") or m.get("name") or iid, "type": m.get("type"), "state": m.get("state")})

out = {
    "source": "JoSAA opening & closing ranks (josaa.admissions.nic.in archive)",
    "years": {"latest": Y, "latestRound": latest_round[Y], "prev": Y - 1, "prevRound": latest_round.get(Y - 1), "prev2": Y - 2, "prev2Round": latest_round.get(Y - 2)},
    "columns": ["program", "quota", "seat", "gender", "open", "close", "close_r1", "close_prev", "close_prev2"],
    "institutes": institutes,
    "programs": programs,
    "rows": out_rows,
}
json.dump(out, open(out_path, "w"), separators=(",", ":"))
print("institutes", len(institutes), "programs", len(programs), "rows", len(out_rows), "years", dict(latest_round))
