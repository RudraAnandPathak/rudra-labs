import { Download, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "./DataContext";
import { Notice } from "./ui";
import { COST_CATEGORIES, COST_CATEGORY_LABEL, COST_CAUTION, COST_PERIOD_LABEL, COST_SOURCE_LABEL, costPlanCsv, planCosts, planScenarios, type CostCategory, type CostFunding, type CostItem, type CostPeriod, type CostSource } from "../lib/costs";
import { downloadText } from "../lib/csv";
import { money, tuitionRange } from "../lib/format";
import { pickLowestAnnual, relevantTuition } from "../lib/tuition";
import { LEVEL_LABEL, LEVELS, type Level } from "../lib/types";

const COLORS: Record<CostCategory, string> = { tuition: "#2d5be3", accommodation: "#1f8a70", food: "#c98a13", transport: "#7a4fb5", insurance: "#d1495b", visa: "#4a6572", application_fees: "#0e7c9b", other: "#8a8f9c" };
const DEFAULT_PERIOD: Record<CostCategory, CostPeriod> = { tuition: "per_year", accommodation: "per_month", food: "per_month", transport: "per_month", insurance: "per_year", visa: "one_time", application_fees: "one_time", other: "per_year" };
let seq = 0; const uid = () => `r${++seq}`;
const blank = (category: CostCategory, currency: string): CostItem => ({ id: uid(), category, label: COST_CATEGORY_LABEL[category], amount: 0, currency, period: DEFAULT_PERIOD[category], source: "user_entered" });
const num = (s: string) => Math.max(0, parseFloat(s) || 0);

export default function CostPlanner() {
  const { index } = useData();
  const [defCur, setDefCur] = useState("EUR");
  const [items, setItems] = useState<CostItem[]>(() => COST_CATEGORIES.map((c) => blank(c, "EUR")));
  const [funding, setFunding] = useState<CostFunding[]>([]);
  const [years, setYears] = useState(2); const [months, setMonths] = useState(12); const [longer, setLonger] = useState(3);
  const [uni, setUni] = useState(""); const [level, setLevel] = useState<"" | Level>(""); const [pickNote, setPickNote] = useState("");

  const plan = useMemo(() => planCosts(items, funding, { years, monthsPerYear: months }), [items, funding, years, months]);
  const scenarios = useMemo(() => planScenarios(items, funding, months, [1, years, longer]), [items, funding, months, years, longer]);
  const patch = (id: string, p: Partial<CostItem>) => setItems((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const prefill = (id: string, lvl: "" | Level) => {
    setUni(id); setLevel(lvl);
    if (!id) { setPickNote(""); return; }
    const recs = relevantTuition(index.tuitionByUni.get(id) ?? [], lvl); const pick = pickLowestAnnual(recs);
    setPickNote(pick.note);
    if (!pick.chosen) return;
    const rec = recs.find((r) => r.currency === pick.chosen!.currency && (r.amountMin ?? r.amountMax) !== null);
    const kind = rec ? index.sourceById.get(rec.sourceId)?.kind : undefined;
    setItems((a) => a.map((x) => (x.category === "tuition" ? { ...x, amount: pick.chosen!.min, currency: pick.chosen!.currency, period: "per_year", source: kind === "official" ? "official" : "third_party", note: "Pre-filled from an EduRoute tuition record." } : x)));
  };
  const csv = () => downloadText("eduroute-cost-plan.csv", costPlanCsv(plan, items, funding));
  const tuitionRecs = uni ? (index.tuitionByUni.get(uni) ?? []).filter((x) => !x.appliesFrom && (!level || x.level === "all" || x.level === level)) : [];
  const entered = items.filter((i) => i.amount > 0).length;

  return (
    <div className="space-y-6">
      <Notice>{COST_CAUTION}</Notice>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <section className="panel space-y-4 p-5" aria-labelledby="cp-h"><h2 id="cp-h" className="text-[1.05rem]">Your costs</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="cp-u">Pre-fill tuition from a record</label><select id="cp-u" className="field" value={uni} onChange={(e) => prefill(e.target.value, level)}><option value="">Enter it myself</option>{index.data.universities.filter((u) => (index.tuitionByUni.get(u.id) ?? []).length).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
              <div><label className="label" htmlFor="cp-l">Level</label><select id="cp-l" className="field" value={level} onChange={(e) => prefill(uni, e.target.value as Level | "")}><option value="">Any</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select></div>
            </div>
            {uni && (tuitionRecs.length ? <p className="text-xs text-muted">Records: {tuitionRecs.map((t) => `${t.label} ${tuitionRange(t)}`).join("; ")}. {pickNote} Edit the figure if your programme differs.</p> : <Notice tone="warn">No tuition record for this university and level. Enter tuition yourself.</Notice>)}
            <div className="grid gap-3 sm:grid-cols-4">
              <div><label className="label" htmlFor="cp-y">Degree length (years)</label><input id="cp-y" className="field" inputMode="numeric" value={years} onChange={(e) => setYears(Math.max(1, Math.min(10, Math.round(num(e.target.value)) || 1)))} /></div>
              <div><label className="label" htmlFor="cp-m">Months abroad per year</label><input id="cp-m" className="field" inputMode="numeric" value={months} onChange={(e) => setMonths(Math.max(1, Math.min(12, Math.round(num(e.target.value)) || 1)))} /></div>
              <div><label className="label" htmlFor="cp-lg">Longer stay to compare (years)</label><input id="cp-lg" className="field" inputMode="numeric" value={longer} onChange={(e) => setLonger(Math.max(1, Math.min(10, Math.round(num(e.target.value)) || 1)))} /></div>
              <div><label className="label" htmlFor="cp-c">Currency for new rows</label><input id="cp-c" className="field" maxLength={3} value={defCur} onChange={(e) => { const c = e.target.value.toUpperCase().slice(0, 3); setDefCur(c); setItems((a) => a.map((x) => (x.amount === 0 ? { ...x, currency: c } : x))); }} /></div>
            </div>
            <div className="relative overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><caption className="sr-only">Cost items</caption>
              <thead><tr className="text-left text-xs text-muted"><th className="py-1 pr-2 font-medium">Item</th><th className="pr-2 font-medium">Amount</th><th className="pr-2 font-medium">Currency</th><th className="pr-2 font-medium">Period</th><th className="pr-2 font-medium">Source</th><th><span className="sr-only">Remove</span></th></tr></thead>
              <tbody>{items.map((it) => (
                <tr key={it.id} className="align-top"><td className="py-1 pr-2"><label className="sr-only" htmlFor={`n-${it.id}`}>Name</label><input id={`n-${it.id}`} className="field" value={it.label} onChange={(e) => patch(it.id, { label: e.target.value })} />
                  <label className="sr-only" htmlFor={`k-${it.id}`}>Category</label><select id={`k-${it.id}`} className="field mt-1" value={it.category} onChange={(e) => patch(it.id, { category: e.target.value as CostCategory })}>{COST_CATEGORIES.map((c) => <option key={c} value={c}>{COST_CATEGORY_LABEL[c]}</option>)}</select></td>
                  <td className="pr-2"><label className="sr-only" htmlFor={`a-${it.id}`}>Amount for {it.label}</label><input id={`a-${it.id}`} className="field" inputMode="decimal" placeholder="0" value={it.amount === 0 ? "" : String(it.amount)} onChange={(e) => patch(it.id, { amount: num(e.target.value), ...(it.note ? { source: "user_entered" as CostSource, note: undefined } : {}) })} /></td>
                  <td className="pr-2"><label className="sr-only" htmlFor={`c-${it.id}`}>Currency for {it.label}</label><input id={`c-${it.id}`} className="field w-20" maxLength={3} value={it.currency} onChange={(e) => patch(it.id, { currency: e.target.value.toUpperCase().slice(0, 3) })} /></td>
                  <td className="pr-2"><label className="sr-only" htmlFor={`p-${it.id}`}>Period for {it.label}</label><select id={`p-${it.id}`} className="field" value={it.period} onChange={(e) => patch(it.id, { period: e.target.value as CostPeriod })}>{(Object.keys(COST_PERIOD_LABEL) as CostPeriod[]).map((p) => <option key={p} value={p}>{COST_PERIOD_LABEL[p]}</option>)}</select></td>
                  <td className="pr-2"><label className="sr-only" htmlFor={`s-${it.id}`}>Source for {it.label}</label><select id={`s-${it.id}`} className="field" value={it.source} onChange={(e) => patch(it.id, { source: e.target.value as CostSource })}>{(Object.keys(COST_SOURCE_LABEL) as CostSource[]).map((s) => <option key={s} value={s}>{COST_SOURCE_LABEL[s]}</option>)}</select></td>
                  <td><button type="button" className="btn" aria-label={`Remove ${it.label}`} onClick={() => setItems((a) => a.filter((x) => x.id !== it.id))}><Trash2 size={14} /></button></td></tr>))}</tbody></table></div>
            <button type="button" className="btn" onClick={() => setItems((a) => [...a, blank("other", defCur)])}><Plus size={14} />Add a cost</button>
            <p className="hint">Source says where a figure came from. EduRoute holds no living-cost data, so those rows start empty: use the university's or government's own estimate and label it.</p>
          </section>
          <section className="panel space-y-3 p-5" aria-labelledby="fp-h"><h2 id="fp-h" className="text-[1.05rem]">Funding you have been awarded</h2>
            {funding.length === 0 && <p className="text-sm text-muted">Nothing entered. The estimate below shows the unfunded cost. Add only awards you actually hold: EduRoute cannot tell you that you will receive one.</p>}
            {funding.map((f) => (
              <div key={f.id} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_5rem_1fr_auto]">
                <div><label className="sr-only" htmlFor={`fn-${f.id}`}>Funding name</label><input id={`fn-${f.id}`} className="field" value={f.label} onChange={(e) => setFunding((a) => a.map((x) => (x.id === f.id ? { ...x, label: e.target.value } : x)))} /></div>
                <div><label className="sr-only" htmlFor={`fa-${f.id}`}>Funding amount</label><input id={`fa-${f.id}`} className="field" inputMode="decimal" placeholder="0" value={f.amount === 0 ? "" : String(f.amount)} onChange={(e) => setFunding((a) => a.map((x) => (x.id === f.id ? { ...x, amount: num(e.target.value) } : x)))} /></div>
                <div><label className="sr-only" htmlFor={`fc-${f.id}`}>Funding currency</label><input id={`fc-${f.id}`} className="field" maxLength={3} value={f.currency} onChange={(e) => setFunding((a) => a.map((x) => (x.id === f.id ? { ...x, currency: e.target.value.toUpperCase().slice(0, 3) } : x)))} /></div>
                <div><label className="sr-only" htmlFor={`fp-${f.id}`}>Funding period</label><select id={`fp-${f.id}`} className="field" value={f.period} onChange={(e) => setFunding((a) => a.map((x) => (x.id === f.id ? { ...x, period: e.target.value as CostFunding["period"] } : x)))}><option value="per_year">per year</option><option value="one_time">one time</option></select></div>
                <button type="button" className="btn" aria-label={`Remove ${f.label}`} onClick={() => setFunding((a) => a.filter((x) => x.id !== f.id))}><Trash2 size={14} /></button></div>))}
            <button type="button" className="btn" onClick={() => setFunding((a) => [...a, { id: uid(), label: "Scholarship", amount: 0, currency: defCur, period: "per_year" }])}><Plus size={14} />Add funding</button>
          </section>
        </div>
        <div className="min-w-0 space-y-4 self-start">
          <section className="panel" aria-live="polite" aria-labelledby="ce-h"><div className="panel-pad flex items-center justify-between border-b border-line"><h2 id="ce-h">Estimate</h2><button type="button" className="btn" onClick={csv} disabled={entered === 0}><Download size={14} />Download CSV</button></div>
            {entered === 0 ? <p className="p-5 text-sm text-muted">Enter at least one amount to see the estimate. Nothing is assumed for you.</p> : plan.currencies.map((c) => (
              <div key={c.currency} className="border-b border-line p-5 text-sm last:border-b-0"><h3 className="mb-2 text-[1rem]">{c.currency}</h3>
                <dl>{COST_CATEGORIES.filter((k) => c.perYear[k] > 0 || c.oneTime[k] > 0).map((k) => <div key={k} className="flex justify-between border-b border-line py-1"><dt>{COST_CATEGORY_LABEL[k]}</dt><dd>{c.perYear[k] > 0 && `${money(c.perYear[k], c.currency)} / yr`}{c.perYear[k] > 0 && c.oneTime[k] > 0 && " + "}{c.oneTime[k] > 0 && `${money(c.oneTime[k], c.currency)} once`}</dd></div>)}
                  <div className="flex justify-between py-1.5 font-medium"><dt>Unfunded, {plan.years} yr</dt><dd>{money(c.totalGross, c.currency)}</dd></div>
                  <div className="flex justify-between py-1.5"><dt>Funding entered</dt><dd>−{money(c.fundingTotal, c.currency)}</dd></div>
                  <div className="flex justify-between rounded bg-blue-soft px-3 py-2 text-base font-semibold text-blue-2"><dt>Funded, {plan.years} yr</dt><dd>{money(c.netTotal, c.currency)}</dd></div></dl>
                <p className="mt-2 text-xs text-muted">By source: {(Object.keys(COST_SOURCE_LABEL) as CostSource[]).filter((s) => c.bySource[s] > 0).map((s) => `${COST_SOURCE_LABEL[s]} ${money(c.bySource[s], c.currency)}`).join(", ")}.</p></div>))}
            {plan.warnings.map((w) => <p key={w} className="border-t border-line px-5 py-3 text-xs text-muted">{w}</p>)}
            {plan.ignored.length > 0 && <div className="border-t border-line p-4"><Notice tone="warn"><ul className="list-disc pl-4">{plan.ignored.map((w) => <li key={w}>{w}</li>)}</ul></Notice></div>}
          </section>
        </div>
      </div>
      {entered > 0 && (
        <section className="panel" aria-labelledby="cs-h"><div className="panel-pad border-b border-line"><h2 id="cs-h">Cost breakdown and scenarios</h2></div>
          <div className="grid min-w-0 gap-6 p-5 lg:grid-cols-2">
            {plan.currencies.map((c) => { const data = [{ name: "Per year", ...c.perYear }, ...(c.oneTimeGross > 0 ? [{ name: "One-time", ...c.oneTime }] : [])]; const used = COST_CATEGORIES.filter((k) => c.perYear[k] > 0 || c.oneTime[k] > 0);
              return (<div key={c.currency}><p className="mb-1 text-sm font-medium">Breakdown in {c.currency}</p>
                <div style={{ height: 230 }} role="img" aria-label={`Cost breakdown in ${c.currency}: ${used.map((k) => `${COST_CATEGORY_LABEL[k]} ${money(c.perYear[k], c.currency)} per year${c.oneTime[k] ? ` and ${money(c.oneTime[k], c.currency)} once` : ""}`).join("; ")}`}>
                  <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}><CartesianGrid horizontal={false} stroke="#dde1ea" /><XAxis type="number" tickFormatter={(v) => money(Number(v), c.currency)} fontSize={12} /><YAxis type="category" dataKey="name" width={70} fontSize={12} /><Tooltip formatter={(v) => money(Number(v), c.currency)} /><Legend wrapperStyle={{ fontSize: 12 }} />{used.map((k) => <Bar key={k} dataKey={k} name={COST_CATEGORY_LABEL[k]} stackId="a" fill={COLORS[k]} isAnimationActive={false} />)}</BarChart></ResponsiveContainer></div></div>); })}
          </div>
          <div className="relative overflow-x-auto border-t border-line p-5"><table className="w-full text-sm"><caption className="mb-2 text-left font-medium">Scenarios by length of stay</caption>
            <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Currency</th>{scenarios.map((s) => <th key={s.years} className="font-medium">{s.years} year{s.years === 1 ? "" : "s"}<span className="block font-normal">unfunded / funded</span></th>)}</tr></thead>
            <tbody>{plan.currencies.map((c) => <tr key={c.currency} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-medium">{c.currency}</th>{scenarios.map((s) => { const p = s.plan.currencies.find((x) => x.currency === c.currency); return <td key={s.years}>{p ? `${money(p.totalGross, c.currency)} / ${money(p.netTotal, c.currency)}` : "–"}</td>; })}</tr>)}</tbody></table>
            <p className="mt-3 text-xs text-muted">One-time costs (visa, application fees) are counted once in every scenario. Recurring costs are multiplied by the years shown. Funding entered per year is multiplied the same way and never exceeds the cost.</p></div>
        </section>)}
    </div>
  );
}
