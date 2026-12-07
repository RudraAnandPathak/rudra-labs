"use client";
import { useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GitCompareArrows, Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHead } from "@/components/shell";
import { Busy, Empty, ErrorBox, Notice, useAsync } from "@/components/ui";
import { EvidenceProvider } from "@/components/evidence";
import { api, saveBlob } from "@/lib/client/api";
import { compareTenders } from "@/lib/core/compare";
import { toCsv } from "@/lib/report/csv";
import { formatCompact } from "@/lib/core/money";

const COLORS = ["#2f6bff", "#f2b544", "#35c28a", "#c4a8ff"];

function Compare() {
  const params = useSearchParams();
  const { data, error, loading, reload } = useAsync(async () => { const l = (await api.listDocs()).filter((d) => d.processing === "analysed"); return { list: l, docs: await Promise.all(l.slice(0, 40).map((d) => api.getDoc(d.id))) }; }, []);
  const [sel, setSel] = useState<string[]>(() => (params.get("ids") ?? "").split(",").filter(Boolean).slice(0, 4));
  const picked = useMemo(() => (data?.docs ?? []).filter((d) => sel.includes(d.id)).sort((a, b) => sel.indexOf(a.id) - sel.indexOf(b.id)), [data, sel]);
  const cmp = useMemo(() => (picked.length >= 2 ? compareTenders(picked.map((d) => ({ id: d.id, title: d.title || d.name, analysis: d.analysis! }))) : null), [picked]);
  const chartRows = useMemo(() => !cmp ? [] : cmp.rows.filter((r) => r.numeric && r.cells.some((c) => c.num)).map((r) => ({ label: r.label, ...Object.fromEntries(r.cells.map((c, i) => [`t${i}`, c.num ?? 0])) })), [cmp]);

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? s : [...s, id]));
  const exportCsv = () => cmp && saveBlob(new Blob([toCsv([["", ...cmp.titles], ...cmp.rows.map((r) => [r.label, ...r.cells.map((c) => c.text)])])], { type: "text/csv;charset=utf-8" }), "tenderlens-comparison.csv");

  if (loading) return <div className="page"><PageHead title="Compare tenders" /><Busy /></div>;
  if (error || !data) return <div className="page"><PageHead title="Compare tenders" /><ErrorBox message={error ?? "Could not load tenders."} onRetry={reload} /></div>;
  if (data.list.length < 2) return <div className="page"><PageHead title="Compare tenders" /><div className="card"><Empty icon={<GitCompareArrows size={40} />} title="Add at least two analysed tenders" action={<Link className="btn btn-primary" href="/app/analyse/">Analyse a tender</Link>}>Comparison lays tenders side by side: value, EMD, turnover, experience, certifications, deadlines and risks.</Empty></div></div>;

  return (
    <EvidenceProvider>
      <div className="page">
        <PageHead title="Compare tenders" sub="Choose two to four tenders. Every cell is taken from the tender; a dash means the tender does not state it." actions={cmp ? <button className="btn" onClick={exportCsv}><Download size={16} /> CSV</button> : undefined} />
        <fieldset className="card card-pad grid gap-2 mb-6 m-0"><legend className="label px-1">Pick tenders ({sel.length}/4)</legend>
          <div className="grid gap-1 md:grid-cols-2">{data.list.map((d) => <label key={d.id} className="flex items-start gap-3 py-1.5 cursor-pointer"><input type="checkbox" className="mt-1" checked={sel.includes(d.id)} disabled={!sel.includes(d.id) && sel.length >= 4} onChange={() => toggle(d.id)} /><span className="min-w-0 break-words">{d.title || d.name}<span className="hint block">{d.name}</span></span></label>)}</div></fieldset>

        {!cmp ? <Notice>Select at least two tenders to compare.</Notice> : (
          <div className="grid gap-6">
            <section className="card card-pad grid gap-2" aria-labelledby="df"><h2 id="df" className="text-lg">What differs</h2>
              {cmp.differences.length === 0 ? <p className="mute">No notable differences were found in the details TenderLens could read.</p> : <ul className="grid gap-2 pl-5 m-0" style={{ listStyle: "disc" }}>{cmp.differences.map((d, i) => <li key={i} className="t2">{d}</li>)}</ul>}</section>

            {chartRows.length > 0 && (
              <section className="card card-pad grid gap-3" aria-labelledby="ch"><h2 id="ch" className="text-lg">Amounts side by side</h2>
                <div style={{ height: 40 + chartRows.length * 70 }} role="img" aria-label={`Bar chart of ${chartRows.map((r) => r.label).join(", ")} for each selected tender`}>
                  <ResponsiveContainer width="100%" height="100%"><BarChart data={chartRows} layout="vertical" margin={{ left: 8, right: 24 }}>
                    <CartesianGrid horizontal={false} stroke="var(--line)" /><XAxis type="number" tickFormatter={(v) => formatCompact(v)} tick={{ fill: "var(--text-3)", fontSize: 11 }} stroke="var(--line)" />
                    <YAxis type="category" dataKey="label" width={120} tick={{ fill: "var(--text-2)", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => (typeof v === "number" ? formatCompact(v) : String(v))} contentStyle={{ background: "var(--surface-solid)", border: "1px solid var(--line)", borderRadius: 10 }} cursor={{ fill: "var(--line-soft)" }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {cmp.titles.map((t, i) => <Bar key={i} dataKey={`t${i}`} name={t} fill={COLORS[i]} radius={[0, 4, 4, 0]} barSize={14} animationDuration={700} />)}
                  </BarChart></ResponsiveContainer></div>
                <p className="hint">A zero bar means the tender does not state that amount.</p></section>)}

            <section aria-labelledby="tb"><h2 id="tb" className="text-lg mb-3">Side by side</h2>
              <div className="table-wrap"><table className="t"><thead><tr><th>Detail</th>{cmp.titles.map((t, i) => <th key={i} style={{ borderTop: `3px solid ${COLORS[i]}`, minWidth: 190 }}><Link href={`/app/tender/?id=${picked[i].id}`}>{t}</Link></th>)}</tr></thead>
                <tbody>{cmp.rows.map((r) => <tr key={r.key}><th scope="row" className="whitespace-nowrap" style={{ background: "var(--raised)" }}>{r.label}</th>{r.cells.map((c, i) => <td key={i} className={c.present ? "" : "mute"}>{c.present ? c.text : "–"}{c.present && c.page ? <span className="evi ml-2" style={{ cursor: "default" }}>p.{c.page}</span> : null}</td>)}</tr>)}</tbody></table></div></section>
          </div>
        )}
      </div>
    </EvidenceProvider>
  );
}
export default function ComparePage() { return <Suspense fallback={<div className="page"><Busy /></div>}><Compare /></Suspense>; }
