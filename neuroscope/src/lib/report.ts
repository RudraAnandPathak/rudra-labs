import type { Paper, PairReport } from "./compare";

export type Inline = string | { cite: number };
export type Block =
  | { t: "p"; inl: Inline[] } | { t: "quote"; text: string; cite: number; label: string } | { t: "ul"; items: Inline[][] }
  | { t: "table"; head: string[]; rows: string[][] } | { t: "note"; text: string };
export interface Section { id: string; heading: string; blocks: Block[] }
export interface Reference { n: number; id: number; title: string; authors: string; year: number; venue: string; doi: string | null; url: string | null; kind: string }
export interface Report { title: string; author: string; generated: string; indexBuilt: string; sections: Section[]; references: Reference[] }
export type SectionId = "scope" | "papers" | "reported" | "comparison" | "disagreements" | "caveats";
export const SECTION_LABELS: Record<SectionId, string> = { scope: "Scope and method", papers: "Papers reviewed", reported: "What each paper reports", comparison: "Comparison across papers", disagreements: "Possible disagreements", caveats: "How to read this report" };
export interface ReportOptions { title: string; author: string; note: string; sections: Record<SectionId, boolean>; generated?: Date; indexBuilt: string; indexWorks: number; types: string[]; sources: string[] }

const joinAuthors = (p: Paper) => p.detail.au.slice(0, 4).map(a => a[0]).join(", ") + (p.card.n > 4 ? " et al." : "");
export function buildReport(papers: Paper[], pairs: PairReport[], o: ReportOptions): Report {
  const refs: Reference[] = papers.map((p, i) => ({ n: i + 1, id: p.card.i, title: p.card.t, authors: joinAuthors(p) || "Authors not listed", year: p.card.y, venue: p.detail.vn || p.card.v, doi: p.card.doi, url: p.detail.url, kind: p.analysis.evidence.kind }));
  const N = new Map(papers.map((p, i) => [p.card.i, i + 1]));
  const S: Section[] = []; const on = o.sections;
  if (o.note.trim()) S.push({ id: "note", heading: "Author's note", blocks: [{ t: "p", inl: [o.note.trim().slice(0, 2000)] }, { t: "note", text: "This note was written by the report's author. It is not derived from the papers and has no citation." }] });
  if (on.scope) S.push({ id: "scope", heading: SECTION_LABELS.scope, blocks: [
    { t: "p", inl: [`This report reviews ${papers.length} paper${papers.length === 1 ? "" : "s"} selected by the author from the NeuroScope index (${o.indexWorks.toLocaleString("en-US")} works built ${o.indexBuilt} from OpenAlex, arXiv and Europe PMC).`] },
    { t: "p", inl: ["Everything below comes from each paper's title, metadata and abstract. Full texts were not read. Statements about what a paper reports are quoted verbatim from its abstract; other statements are counts or comparisons computed from the metadata. Every statement carries a numbered citation."] }] });
  if (on.papers) S.push({ id: "papers", heading: SECTION_LABELS.papers, blocks: [{ t: "table", head: ["#", "Title", "Authors", "Year", "Type", "Citations*"], rows: papers.map((p, i) => [String(i + 1), p.card.t, joinAuthors(p), String(p.card.y), (() => { const a = o.types[p.card.ty] ?? "article", k = p.analysis.evidence.kind; return a.toLowerCase() === k.toLowerCase() ? a : `${a} (${k})`; })(), p.card.c === null ? "n/a" : String(p.card.c)]) },
    { t: "note", text: "*Citation counts are as reported by the data provider. They measure attention, not quality." }] });
  if (on.reported) S.push({ id: "reported", heading: SECTION_LABELS.reported, blocks: papers.flatMap((p, i): Block[] => {
    const get = (k: string) => p.analysis.sections.find(s => s.key === k); const out: Block[] = [{ t: "p", inl: [{ cite: i + 1 }, ` ${p.card.t} (${p.card.y})`] }];
    for (const [k, label] of [["question", "Question"], ["objectives", "Objective"], ["methodology", "Method"], ["findings", "Reported finding"], ["limitations", "Limitation stated"]] as const) {
      const s = get(k); if (s?.available) for (const e of s.extracts.slice(0, 2)) out.push({ t: "quote", text: e.sentence, cite: i + 1, label }); else if (k === "findings" || k === "methodology") out.push({ t: "p", inl: [`${label}: not stated in the abstract. `, { cite: i + 1 }] });
    }
    out.push({ t: "p", inl: ["Evidence note: " + p.analysis.evidence.statement + " ", { cite: i + 1 }] }); return out; }) });
  if (on.comparison && papers.length > 1) {
    const kinds = new Map<string, number[]>(); papers.forEach((p, i) => (kinds.get(p.analysis.evidence.kind) ?? kinds.set(p.analysis.evidence.kind, []).get(p.analysis.evidence.kind)!).push(i + 1));
    const meth = new Map<string, number[]>(); papers.forEach((p, i) => p.analysis.methods.forEach(m => (meth.get(m) ?? meth.set(m, []).get(m)!).push(i + 1)));
    const years = papers.map(p => p.card.y); const blocks: Block[] = [{ t: "p", inl: [`Publication years range from ${Math.min(...years)} to ${Math.max(...years)}.`, ...papers.map((_, i): Inline => ({ cite: i + 1 }))] },
      { t: "ul", items: [...kinds].map(([k, ns]) => [`${ns.length} of ${papers.length} are ${k}: `, ...ns.map((n): Inline => ({ cite: n }))]) }];
    if (meth.size) blocks.push({ t: "p", inl: ["Methods mentioned in the abstracts:"] }, { t: "ul", items: [...meth].map(([m, ns]) => [`${m}: `, ...ns.map((n): Inline => ({ cite: n }))]) });
    for (const r of pairs) { const a = N.get(r.a)!, b = N.get(r.b)!; const bits = [r.sharedTopics.length ? `shared topics (${r.sharedTopics.join("; ")})` : "", r.sharedRefs.length ? `${r.sharedRefs.length} shared in-index references` : "", r.directCitation !== "none" ? `direct citation (${r.directCitation})` : ""].filter(Boolean);
      blocks.push({ t: "p", inl: [`Papers ${a} and ${b}: ${bits.length ? bits.join(", ") : "no shared topics, references or direct citation detected"}. `, { cite: a }, { cite: b }] }); }
    S.push({ id: "comparison", heading: SECTION_LABELS.comparison, blocks }); }
  if (on.disagreements && papers.length > 1) {
    const ds = pairs.flatMap(r => r.possibleDisagreements.map(d => ({ r, d })));
    const blocks: Block[] = ds.length ? ds.flatMap(({ r, d }): Block[] => [{ t: "p", inl: [`Papers ${N.get(r.a)} and ${N.get(r.b)} use opposite-direction wording on shared terms (${d.shared.join(", ")}). This may reflect a real disagreement or differences in population, method or definition.`] }, { t: "quote", text: d.aSentence, cite: N.get(r.a)!, label: `Paper ${N.get(r.a)}` }, { t: "quote", text: d.bSentence, cite: N.get(r.b)!, label: `Paper ${N.get(r.b)}` }])
      : [{ t: "p", inl: ["No opposing findings were detected in the abstracts. This does not show that the papers agree."] }];
    S.push({ id: "disagreements", heading: SECTION_LABELS.disagreements, blocks }); }
  if (on.caveats) S.push({ id: "caveats", heading: SECTION_LABELS.caveats, blocks: [{ t: "ul", items: [["A paper reports its authors' claims. A finding becomes established only when independent work reproduces it."], ["Citation counts and publication volume show attention, not correctness."], ["Abstracts are short and may omit limitations, so \"not stated\" does not mean \"absent\"."], ["The index is a sample of open-access English-language works; relevant papers may be missing."], ["Publication date is not the date of discovery."]] }] });
  return { title: o.title.trim() || "Research report", author: o.author.trim(), generated: (o.generated ?? new Date()).toISOString(), indexBuilt: o.indexBuilt, sections: S, references: refs };
}

export interface Audit { citations: number; unresolved: number[]; quotes: number; quotesNotVerbatim: string[]; ok: boolean }
/** Proof of traceability: every [n] resolves to a reference and every quoted sentence occurs verbatim in that paper's abstract. */
export function auditReport(r: Report, papers: Paper[]): Audit {
  let citations = 0, quotes = 0; const unresolved: number[] = [], bad: string[] = []; const ok = (n: number) => n >= 1 && n <= r.references.length;
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const s of r.sections) for (const b of s.blocks) {
    if (b.t === "p") for (const x of b.inl) { if (typeof x !== "string") { citations++; if (!ok(x.cite)) unresolved.push(x.cite); } }
    if (b.t === "ul") for (const it of b.items) for (const x of it) if (typeof x !== "string") { citations++; if (!ok(x.cite)) unresolved.push(x.cite); }
    if (b.t === "quote") { quotes++; citations++; if (!ok(b.cite)) unresolved.push(b.cite); else { const ab = norm(papers[b.cite - 1]?.detail.ab ?? ""); const q = norm(b.text.replace(/…$/, "")); if (!ab.includes(q)) bad.push(b.text.slice(0, 80)); } }
  }
  return { citations, unresolved, quotes, quotesNotVerbatim: bad, ok: !unresolved.length && !bad.length };
}
export const inlineText = (inl: Inline[]) => inl.map(x => (typeof x === "string" ? x : `[${x.cite}]`)).join("");
export function refLine(r: Reference): string { return `[${r.n}] ${r.authors} (${r.year}). ${r.title}.${r.venue ? " " + r.venue + "." : ""}${r.doi ? " https://doi.org/" + r.doi : r.url ? " " + r.url : ""}`; }
export function reportMarkdown(r: Report): string {
  const out = [`# ${r.title}`, r.author ? `*${r.author}*` : "", `Generated ${r.generated.slice(0, 10)} by NeuroScope (index built ${r.indexBuilt}).`, ""];
  for (const s of r.sections) { out.push(`## ${s.heading}`, ""); for (const b of s.blocks) { if (b.t === "p") out.push(inlineText(b.inl), ""); else if (b.t === "quote") out.push(`> ${b.label}: "${b.text}" [${b.cite}]`, ""); else if (b.t === "ul") out.push(...b.items.map(i => `- ${inlineText(i)}`), ""); else if (b.t === "note") out.push(`*${b.text}*`, ""); else out.push(`| ${b.head.join(" | ")} |`, `|${b.head.map(() => "---").join("|")}|`, ...b.rows.map(row => `| ${row.map(c => c.replace(/\|/g, "/")).join(" | ")} |`), ""); } }
  out.push("## References", "", ...r.references.map(refLine)); return out.join("\n");
}
