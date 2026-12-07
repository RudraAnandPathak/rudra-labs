import fs from "node:fs";
const d = JSON.parse(fs.readFileSync("public/data/dataset.json", "utf8"));
const today = new Date().toISOString().slice(0, 10);
const byUni = (rows, k = "universityId") => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] ?? 0) + 1), m), {});
const real = (d.facts ?? []).filter((x) => !x.description.startsWith("Information unavailable")), gap = (d.facts ?? []).filter((x) => x.description.startsWith("Information unavailable")); const f = byUni(real), g = byUni(gap), ind = byUni(real.filter((x) => x.category === "india")); const p = byUni(d.programs), t = byUni(d.tuition), r = byUni(d.requirements), dl = byUni(d.deadlines), sc = byUni(d.scholarships);
const un = (id) => d.universities.find((u) => u.id === id);
const lines = ["# Data coverage report", "", `Generated ${today} from dataset version ${d.meta.version}. Counts are records, not quality: a count says something exists, not that it is complete.`, "",
  "| Featured university | Position | Level | Researched facts | Recorded gaps | India facts | Programmes | Tuition rows | Requirements | Dates | Scholarships | Coordinates |", "|---|---|---|---|---|---|---|---|---|---|---|---|"];
for (const e of [...(d.featured ?? [])].sort((a, b) => a.position - b.position)) { const u = un(e.universityId); lines.push(`| ${u.name} | ${e.position} | ${e.level} | ${f[u.id] ?? 0} | ${g[u.id] ?? 0} | ${ind[u.id] ?? 0} | ${p[u.id] ?? 0} | ${t[u.id] ?? 0} | ${r[u.id] ?? 0} | ${dl[u.id] ?? 0} | ${sc[u.id] ?? 0} | ${u.lat === null ? "none" : "reference"} |`); }
lines.push("", "Position is the development order from the release brief. It is not an admissions ranking.", "", "A zero means EduRoute has no sourced record, and the app shows Information unavailable. Recorded gaps are facts EduRoute wrote down as not found, so the page shows the gap instead of guessing. Counts say that a record exists, not that the profile is complete.");
fs.writeFileSync("docs/DATA_COVERAGE.md", lines.join("\n") + "\n");
const st = {}; for (const s of d.sources) st[s.verificationStatus] = (st[s.verificationStatus] ?? 0) + 1;
const used = new Set([...(d.facts ?? []).map((x) => x.sourceId), ...d.tuition.map((x) => x.sourceId), ...d.scholarships.map((x) => x.sourceId), ...d.requirements.map((x) => x.sourceId), ...d.deadlines.map((x) => x.sourceId)]);
const v = ["# Source verification report", "", `Generated ${today}. Dataset ${d.meta.version}. ${d.sources.length} sources.`, "", "The date on a source is when EduRoute last read it. Only a source with status verified was checked statement by statement. An official URL does not make a record verified.", "",
  "| Status | Sources |", "|---|---|", ...Object.entries(st).map(([k, n]) => `| ${k} | ${n} |`), "", "## Sources read for featured universities (not fully verified)", "", "| Id | Organization | Status | Read on | Year | Link check |", "|---|---|---|---|---|---|"];
for (const s of d.sources.filter((x) => used.has(x.id) && x.verificationStatus !== "verified" && x.kind === "official")) v.push(`| ${s.id} | ${s.organization} | ${s.verificationStatus} | ${s.verifiedOn} | ${s.academicYear ?? "not stated"} | ${s.linkStatus} |`);
v.push("", "Link status \"unchecked\" means the link checker has not been run on that URL since it was added.");
fs.writeFileSync("docs/SOURCE_VERIFICATION.md", v.join("\n") + "\n");
console.log("reports written");
