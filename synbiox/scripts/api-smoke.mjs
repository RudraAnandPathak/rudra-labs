// Live API smoke test. Usage: node scripts/api-smoke.mjs [baseUrl]   (default http://localhost:8788)
const base = (process.argv[2] ?? "http://localhost:8788").replace(/\/$/, "");
const checks = [
  ["health", (d) => d.status === "ok"],
  ["stats", (d) => d.stats.length === 5],
  ["publications/search?q=CRISPR&pageSize=5", (d) => d.results.length > 0 && d.total > 0],
  ["publications/search?provider=pubmed&q=CRISPR&pageSize=5", (d) => d.results.length > 0],
  ["publications/get?id=MED:31634902", (d) => d.publication.doi === "10.1038/s41586-019-1711-4"],
  ["publications/trending", (d) => d.topics.length > 0],
  ["diseases/search?q=asthma", (d) => d.results.some((r) => r.id === "MONDO_0004979")],
  ["diseases/get?id=MONDO_0004979", (d) => d.disease.targets.length > 0],
  ["genes/search?q=TP53", (d) => d.results[0].symbol === "TP53"],
  ["genes/get?id=7157", (d) => d.gene.chromosome === "17" && d.ensembl?.id === "ENSG00000141510"],
  ["proteins/get?id=P04637", (d) => d.protein.reviewed && d.protein.pdb.length > 10],
  ["trials/search?condition=asthma&status=RECRUITING&pageSize=5", (d) => d.results.every((t) => t.status === "RECRUITING")],
  ["trials/get?id=NCT05831566", (d) => d.trial.nctId === "NCT05831566"],
  ["drugs/search?q=metformin", (d) => d.molecules.length > 0 || d.labels.length > 0],
  ["drugs/get?chembl=CHEMBL1431&name=metformin", (d) => d.molecule?.chemblId === "CHEMBL1431" && d.adverseEvents?.totalReports > 0],
  ["graph/search?q=asthma", (d) => d.results.length > 0],
  ["graph/expand?type=gene&ref=ENSG00000141510", (d) => d.edges.length > 0 && d.edges.every((e) => e.provenance?.url && e.evidence)],
  ["observatory/data?indicator=WHOSIS_000001", (d) => d.points.length > 100],
  ["structures/pdb?id=1TUP", (d) => d.text.includes("ATOM")],
  ["molecules?name=aspirin", (d) => d.cid === 2244],
  ["pathways?q=apoptosis", (d) => d.results.length > 0],
];
let failed = 0;
for (const [path, ok] of checks) {
  const t = Date.now();
  try {
    const res = await fetch(`${base}/api/${path}`);
    const d = await res.json();
    const pass = res.ok && ok(d);
    if (!pass) failed++;
    console.log(`${pass ? "PASS" : "FAIL"}  ${String(Date.now() - t).padStart(6)}ms  /api/${path}${pass ? "" : `  -> ${res.status} ${JSON.stringify(d).slice(0, 200)}`}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  /api/${path}  -> ${e.message}`);
  }
}
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
