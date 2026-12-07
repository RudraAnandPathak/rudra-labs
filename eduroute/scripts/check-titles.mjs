// Fetches each university homepage and checks that the page title or text shares a distinctive word with the university name.
// Catches wrong website values (e.g. a Wikidata entry pointing at an unrelated domain). Output is a review list, not an automatic fix.
import { readFileSync, writeFileSync } from "node:fs";
const unis = JSON.parse(readFileSync(new URL("../data/seed/universities.json", import.meta.url), "utf8"));
const only = process.argv.slice(2);
const stop = new Set(["university", "universität", "of", "the", "de", "and", "institute", "technology", "national", "state", "college", "for", "science", "sciences", "royal", "école", "universidad", "universidade", "università", "universite", "université"]);
const norm = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const tokens = (s) => norm(s).split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !stop.has(t));
async function get(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(url, { redirect: "follow", signal: ctl.signal, headers: { "user-agent": "Mozilla/5.0 (compatible; EduRouteLinkCheck/1.1)", "accept-language": "en" } }); const text = (await r.text()).slice(0, 60000); return { status: r.status, finalUrl: r.url, text }; }
  catch (e) { return { status: 0, error: String(e.cause?.code ?? e.name) }; } finally { clearTimeout(t); }
}
const out = []; let i = 0;
const list = unis.filter((u) => u.website && (!only.length || only.includes(u.id)));
await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { const u = list[i++]; const r = await get(u.website);
  const title = (r.text?.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "").trim().replace(/\s+/g, " ");
  const host = r.finalUrl ? new URL(r.finalUrl).hostname : "";
  const hay = norm(`${title} ${host} ${(r.text ?? "").slice(0, 20000)}`); const want = tokens(u.name);
  const hit = want.some((t) => hay.includes(t)) || /\b[a-z]{2,6}\b/.test("") ;
  out.push({ id: u.id, name: u.name, website: u.website, status: r.status, error: r.error ?? null, finalUrl: r.finalUrl ?? null, title: title.slice(0, 90), nameMatch: hit }); } }));
writeFileSync(new URL("../data/title-report.json", import.meta.url), JSON.stringify(out, null, 1));
const bad = out.filter((o) => !o.nameMatch && o.status > 0 && o.status < 400);
console.log(`${out.length} checked; unreachable ${out.filter((o) => o.status === 0 || o.status >= 400).length}; name not found on page ${bad.length}`);
for (const b of bad) console.log("REVIEW", b.id, "|", b.website, "->", b.finalUrl, "|", b.title);
