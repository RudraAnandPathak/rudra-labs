// Validates every URL in the seed data. Static checks always run; `--live` also requests each URL.
// Usage: node scripts/check-urls.mjs [--live] [--out data/url-report.json]
import { readFileSync, writeFileSync } from "node:fs";
const seed = (n) => JSON.parse(readFileSync(new URL(`../data/seed/${n}.json`, import.meta.url), "utf8"));
const live = process.argv.includes("--live"); const outI = process.argv.indexOf("--out"); const out = outI > 0 ? process.argv[outI + 1] : null;
const items = [];
for (const u of seed("universities")) if (u.website) items.push({ kind: "university-website", id: u.id, url: u.website });
for (const s of seed("sources")) items.push({ kind: `source:${s.kind}`, id: s.id, url: s.url });
for (const f of ["scholarships"]) for (const s of seed(f)) if (s.applicationUrl) items.push({ kind: "scholarship-apply", id: s.id, url: s.applicationUrl });
const problems = [];
const staticCheck = (it) => {
  let u; try { u = new URL(it.url); } catch { return "malformed URL"; }
  if (u.protocol !== "https:") return it.kind === "university-website" ? null : `not https (${u.protocol})`; // official sites that only answer on http are reported as warnings below
  if (!u.hostname.includes(".") || /^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) return "host is not a public domain name";
  if (/\s/.test(it.url)) return "contains whitespace";
  return null;
};
const results = []; const httpOnly = items.filter((i) => i.kind === "university-website" && i.url.startsWith("http://"));
async function probe(it) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    let r = await fetch(it.url, { method: "HEAD", redirect: "follow", signal: ctl.signal, headers: { "user-agent": "Mozilla/5.0 (compatible; EduRouteLinkCheck/1.1)" } });
    if (r.status >= 400) r = await fetch(it.url, { method: "GET", redirect: "follow", signal: ctl.signal, headers: { "user-agent": "Mozilla/5.0 (compatible; EduRouteLinkCheck/1.1)" } });
    return { status: r.status, finalUrl: r.url };
  } catch (e) { return { status: 0, error: e.name === "AbortError" ? "timeout" : String(e.cause?.code ?? e.message) }; } finally { clearTimeout(t); }
}
for (const it of items) { const bad = staticCheck(it); if (bad) problems.push({ ...it, problem: bad }); }
if (live) {
  const seen = new Map(); let i = 0;
  const worker = async () => { while (i < items.length) { const it = items[i++]; if (staticCheck(it)) continue; if (!seen.has(it.url)) seen.set(it.url, probe(it)); const r = await seen.get(it.url); results.push({ ...it, ...r, checkedOn: new Date().toISOString().slice(0, 10) }); } };
  await Promise.all(Array.from({ length: 6 }, worker));
}
// 404/410 are broken. 401/403/429/5xx and network errors often mean bot protection or an unreachable network from this machine, so they are reported as "unverified", never as dead.
const dead = results.filter((r) => r.status === 404 || r.status === 410);
const unverified = results.filter((r) => !dead.includes(r) && (r.status === 0 || r.status >= 400));
const moved = results.filter((r) => r.status && r.status < 400 && new URL(r.finalUrl).origin !== new URL(r.url).origin);
console.log(`${items.length} URLs, ${problems.length} static problems${live ? `, ${results.length} checked, ${dead.length} broken (404/410), ${unverified.length} could not be verified automatically, ${moved.length} redirect to another host` : " (static only)"}`);
for (const h of httpOnly) console.log("HTTP-ONLY", h.id, h.url, "- https was not reachable when the record was built");
for (const p of problems) console.log("STATIC", p.kind, p.id, p.url, "-", p.problem);
for (const d of dead) console.log("BROKEN", d.kind, d.id, d.url, "-", d.status || d.error);
for (const d of unverified) console.log("UNVERIFIED", d.kind, d.id, d.url, "-", d.status || d.error);
for (const m of moved) console.log("MOVED ", m.kind, m.id, m.url, "->", m.finalUrl);
if (out) writeFileSync(out, JSON.stringify({ generatedOn: new Date().toISOString(), static: problems, results }, null, 1));
process.exitCode = problems.length ? 1 : 0;
