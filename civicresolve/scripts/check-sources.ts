/**
 * Re-checks every official source URL and reports pages that moved, errored or were blocked.
 * Run before each data refresh: `npm run data:check-links`. It only reads public pages, one at a time, slowly,
 * and respects a 403/robots refusal by reporting it rather than working around it.
 */
import { SOURCES } from "../lib/data";

async function main() {
const results: { id: string; status: string; url: string }[] = [];
for (const s of SOURCES) {
  try {
    const r = await fetch(s.url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "CivicResolve-linkcheck/1.0 (+Rudra Labs)" } });
    results.push({ id: s.id, status: String(r.status), url: s.url });
  } catch (e) {
    results.push({ id: s.id, status: `unreachable (${(e as Error).name})`, url: s.url });
  }
  await new Promise((r) => setTimeout(r, 400));
}
const bad = results.filter((r) => r.status !== "200");
for (const r of results) console.log(`${r.status.padEnd(28)} ${r.id}`);
console.log(`\n${results.length - bad.length}/${results.length} sources returned 200. ${bad.length} need a human look before the data is republished.`);
}
main();
