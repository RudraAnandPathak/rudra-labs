import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Link } from "react-router-dom";
import { useData } from "../components/DataContext";
import { EmptyState, Notice, PageHeader, Prov, ProvLegend } from "../components/ui";
import { useCompare } from "../hooks/useAppState";
import { compareUniversities, MAX_COMPARE } from "../lib/compare";
import { downloadText } from "../lib/csv";
import { comparisonCsv } from "../lib/planExport";
import { Download, Printer } from "lucide-react";
import { money, normalize } from "../lib/format";
import { LEVEL_LABEL, LEVELS, type Level } from "../lib/types";

export default function Compare() {
  const { index } = useData(); const cmp = useCompare();
  const [level, setLevel] = useState<"" | Level>(""); const [onlyDiff, setOnlyDiff] = useState(false); const [q, setQ] = useState("");
  const result = useMemo(() => compareUniversities(index, cmp.selected, level), [index, cmp.selected, level]);
  const options = useMemo(() => { const t = normalize(q).split(" ").filter(Boolean); return index.data.universities.filter((u) => !cmp.has(u.id) && t.every((x) => normalize(`${u.name} ${u.country}`).includes(x))).slice(0, 8); }, [index, q, cmp]);
  const names = result.universityIds.map((id) => index.universityById.get(id)!);
  const rows = onlyDiff ? result.rows.filter((r) => r.differs) : result.rows;
  const byCurrency = useMemo(() => { const m = new Map<string, { name: string; value: number }[]>(); for (const c of result.tuitionChart) (m.get(c.currency) ?? m.set(c.currency, []).get(c.currency)!).push({ name: c.name.length > 22 ? c.name.slice(0, 21) + "…" : c.name, value: c.value }); return [...m.entries()]; }, [result]);
  return (
    <div>
      <PageHeader title="Compare universities" lead={`Pick up to ${MAX_COMPARE}. Cells marked “Information unavailable” are gaps in the records, not zero or “none”.`} actions={names.length >= 2 ? <><button type="button" className="btn" onClick={() => downloadText("eduroute-comparison.csv", comparisonCsv(index, result))}><Download size={14} />CSV</button><button type="button" className="btn" onClick={() => window.print()}><Printer size={14} />Print or save as PDF</button></> : undefined} />
      <p className="print-only mb-3 text-sm">EduRoute comparison report, {new Date().toISOString().slice(0, 10)}. Data verified on {index.data.meta.dataVerifiedOn}. “Information unavailable” means no verified record, not zero. Costs in different currencies are never combined. Not an offer, quote or admission advice.</p>
      <section className="panel mb-6 p-4" aria-label="Choose universities">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[240px] flex-1">
            <label className="label" htmlFor="cq">Add a university ({cmp.selected.length} of {MAX_COMPARE})</label>
            <input id="cq" className="field" value={q} disabled={cmp.full} onChange={(e) => setQ(e.target.value)} placeholder={cmp.full ? "Remove one to add another" : "Search by name or country"} />
            {q && !cmp.full && <ul className="mt-1 rounded-[6px] border border-line bg-white">{options.length === 0 ? <li className="px-3 py-2 text-sm text-muted">No other university matches.</li> : options.map((u) => <li key={u.id}><button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-[#f3f5fa]" onClick={() => { cmp.toggle(u.id); setQ(""); }}>{u.name} <span className="text-muted">· {u.country}</span></button></li>)}</ul>}
          </div>
          <div><label className="label" htmlFor="clvl">Degree level</label><select id="clvl" className="field w-auto" value={level} onChange={(e) => setLevel(e.target.value as "" | Level)}><option value="">All levels</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
          <label className="mt-7 flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />Show differences only</label>
        </div>
        {names.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{names.map((u) => <li key={u.id} className="chip chip-blue !py-1 !text-sm">{u.name}<button type="button" aria-label={`Remove ${u.name}`} onClick={() => cmp.remove(u.id)}><X size={14} /></button></li>)}<li><button className="btn btn-sm btn-quiet" onClick={cmp.clear}>Clear all</button></li></ul>}
      </section>
      {names.length < 2 ? <EmptyState title={names.length === 0 ? "Nothing to compare yet" : "Add one more university"} action={<Link className="btn" to="/universities">Browse universities</Link>}>Use “Compare” on a university, or search above. Two to four universities show side by side.</EmptyState> : (
        <div className="space-y-6">
          {result.missingCount > 0 && <Notice>{result.missingCount} cells have no verified record. They are marked with a dash so you can see what to look up yourself.</Notice>}
          <section className="panel overflow-x-auto" aria-label="Comparison table" tabIndex={0}>
            <table className="tbl min-w-[640px]"><caption className="sr-only">Comparison of {names.map((u) => u.name).join(", ")}</caption>
              <thead><tr><th scope="col" className="w-[170px]">Measure</th>{names.map((u) => <th scope="col" key={u.id}><Link to={`/universities/${u.id}`}>{u.name}</Link></th>)}</tr></thead>
              <tbody>{rows.map((r) => <tr key={r.key} className={r.differs ? "bg-blue-soft/30" : ""}>
                <th scope="row" className="font-medium">{r.label}{r.differs && <span className="ml-1 chip chip-blue">differs</span>}</th>
                {r.cells.map((c, i) => <td key={i} className={c.missing ? "text-faint" : ""}><span className="mr-1.5"><Prov kind={c.missing ? "unavailable" : "official"} /></span>{c.text}</td>)}</tr>)}</tbody>
            </table>
            {rows.length === 0 && <p className="panel-pad text-sm text-muted">These universities show no differences in the recorded measures.</p>}
          </section>
          <section className="panel p-5" aria-labelledby="cc-h"><h2 id="cc-h">Tuition cost comparison</h2>
            <p className="mt-1 text-sm text-muted">Lowest annual international tuition on record{level ? ` for ${LEVEL_LABEL[level].toLowerCase()} study` : ""}. Semester fees are doubled. Currencies are not converted, so each currency has its own chart.</p>
            {byCurrency.length === 0 ? <p className="mt-3 text-sm text-muted"><Prov kind="unavailable" /> None of the selected universities has a tuition record.</p> : byCurrency.map(([cur, data]) => (
              <div key={cur} className="mt-4"><p className="mb-1 text-sm font-medium">{cur}</p>
                <div style={{ height: 48 + data.length * 46 }} role="img" aria-label={`Annual tuition in ${cur}: ${data.map((d) => `${d.name} ${money(d.value, cur)}`).join(", ")}`}>
                  <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ left: 8, right: 70, top: 4, bottom: 4 }}><CartesianGrid horizontal={false} stroke="#dde1ea" /><XAxis type="number" tickFormatter={(v) => money(Number(v), cur)} fontSize={12} /><YAxis type="category" dataKey="name" width={150} fontSize={12} /><Tooltip formatter={(v) => money(Number(v), cur)} /><Bar dataKey="value" fill="#2d5be3" radius={[0, 3, 3, 0]} isAnimationActive={false}><LabelList dataKey="value" position="right" formatter={(v: number) => money(v, cur)} fontSize={12} /></Bar></BarChart></ResponsiveContainer></div></div>))}
            {(result.tuitionNotCharted.length > 0 || byCurrency.length > 1) && byCurrency.length > 0 && <p className="mt-3 text-sm text-muted">{result.tuitionNotCharted.length > 0 && `Not charted (no annual tuition record): ${result.tuitionNotCharted.map((x) => x.name).join(", ")}. `}{byCurrency.length > 1 ? "Bars are in different currencies and are charted separately; they cannot be compared with each other." : ""} Living costs are not included: use the <Link to="/tools/cost">cost calculator</Link>.</p>}
          </section>
          <ProvLegend />
        </div>)}
    </div>
  );
}
