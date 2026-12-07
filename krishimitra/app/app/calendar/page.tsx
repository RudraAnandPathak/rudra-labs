"use client";
import { useMemo, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { CROPS } from "../../../lib/data/crops";
import { generateCalendar, groupByMonth, groupByWeek, toCsv, toIcs, type CalendarPlan } from "../../../lib/calendar";
import { downloadBlob } from "../../../lib/client/download";
import { Badge, Button, Check, Empty, Field, Input, Notice, PageHeader, Panel, Section, Select } from "../../../components/ui";

export default function CalendarPage() {
  const { state, dispatch } = useStore();
  const { t, tr, lang } = useI18n();
  const [crop, setCrop] = useState(state.farm?.crops[0] ?? "wheat");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dur, setDur] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<"month" | "week">("month");
  const [sel, setSel] = useState<string | null>(null);

  const plans = useMemo(() => state.calendars.map((c) => { try { return { entry: c, plan: generateCalendar(c.cropId, c.sowingDate, c.durationDays) as CalendarPlan }; } catch { return null; } }).filter((x): x is { entry: (typeof state.calendars)[number]; plan: CalendarPlan } => x !== null), [state]);
  const active = plans.find((p) => p.entry.id === sel) ?? plans[0];

  function add(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    try { const d = dur ? Number(dur) : null; generateCalendar(crop, date, d); dispatch({ type: "saveCalendar", entry: { id: `${crop}-${date}-${Date.now().toString(36)}`, cropId: crop, sowingDate: date, durationDays: d, done: [] } }); }
    catch (x) { setErr(x instanceof Error ? x.message : "Invalid input."); }
  }
  const exp = (kind: "ics" | "csv") => { if (!active) return; const done = new Set(active.entry.done); const name = `krishimitra-${active.entry.cropId}-${active.entry.sowingDate}`; if (kind === "ics") downloadBlob(`${name}.ics`, toIcs(active.plan, lang, done), "text/calendar;charset=utf-8"); else downloadBlob(`${name}.csv`, toCsv(active.plan, lang, done), "text/csv;charset=utf-8"); };
  const groups = active ? Object.entries(view === "month" ? groupByMonth(active.plan.tasks) : groupByWeek(active.plan.tasks)) : [];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader title={tr("Crop calendar", "फसल कैलेंडर")} intro={tr("A simple schedule of stages, irrigation checks and harvest from your sowing date. Tick tasks as you finish them. Dates are estimates based on a typical crop duration.", "बुवाई की तारीख़ से अवस्थाओं, सिंचाई जाँच और कटाई का सरल कार्यक्रम। काम पूरा होने पर टिक करें। तारीख़ें सामान्य अवधि पर आधारित अनुमान हैं।")} />
      <form onSubmit={add} className="mb-8 grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-4">
        <Field label={tr("Crop", "फसल")}><Select value={crop} onChange={(e) => setCrop(e.target.value)}>{CROPS.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</Select></Field>
        <Field label={tr("Sowing date", "बुवाई की तारीख़")}><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={tr("Days to harvest (optional)", "कटाई तक दिन (वैकल्पिक)")} hint={tr("Empty uses a typical value.", "खाली रहने पर सामान्य मान।")}><Input type="number" min="30" max="600" value={dur} onChange={(e) => setDur(e.target.value)} /></Field>
        <div className="flex items-end"><Button type="submit">{tr("Add to calendar", "कैलेंडर में जोड़ें")}</Button></div>
        {err && <div className="sm:col-span-4"><Notice tone="bad">{err}</Notice></div>}
      </form>
      {plans.length === 0 ? <Empty title={tr("No crop calendar yet", "अभी कोई फसल कैलेंडर नहीं")}>{tr("Choose a crop and sowing date above to create one.", "ऊपर फसल और बुवाई की तारीख़ चुनकर बनाएँ।")}</Empty> : (
        <>
          <div role="tablist" aria-label={tr("Your crops", "आपकी फसलें")} className="mb-4 flex flex-wrap gap-2">
            {plans.map((p) => <button key={p.entry.id} role="tab" aria-selected={active?.entry.id === p.entry.id} onClick={() => setSel(p.entry.id)} className={`rounded-lg border px-3 py-2 text-sm font-bold ${active?.entry.id === p.entry.id ? "border-green bg-green text-white" : "border-line bg-surface"}`}>{t(p.plan.cropName)} · {p.entry.sowingDate}</button>)}
          </div>
          {active && (
            <>
              <Panel className="mb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><h2 className="text-lg font-bold text-forest">{t(active.plan.cropName)}</h2><p className="text-sm text-muted">{tr("Sown", "बुवाई")} {active.plan.sowingDate} → {tr("harvest about", "कटाई लगभग")} {active.plan.harvestDate} ({active.plan.durationDays} {tr("days", "दिन")})</p></div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => exp("ics")}><Download className="size-4" aria-hidden />{tr("Calendar file (.ics)", "कैलेंडर फ़ाइल (.ics)")}</Button>
                    <Button variant="secondary" onClick={() => exp("csv")}><Download className="size-4" aria-hidden />CSV</Button>
                    <Button variant="danger" aria-label={tr("Delete this calendar", "यह कैलेंडर हटाएँ")} onClick={() => { dispatch({ type: "removeCalendar", id: active.entry.id }); setSel(null); }}><Trash2 className="size-4" aria-hidden /></Button>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">{t(active.plan.label)}</p>
                <p className="mt-1 num text-sm"><strong>{active.entry.done.length}</strong> / {active.plan.tasks.length} {tr("tasks done", "काम पूरे")}</p>
              </Panel>
              <div role="group" aria-label={tr("View", "दृश्य")} className="mb-4 inline-flex rounded-lg border border-line bg-surface p-1">
                {(["month", "week"] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-md px-3 py-1.5 text-sm font-bold ${view === v ? "bg-forest text-white" : "text-muted"}`}>{v === "month" ? tr("Monthly", "मासिक") : tr("Weekly", "साप्ताहिक")}</button>)}
              </div>
              <div className="space-y-5">
                {groups.map(([k, tasks]) => (
                  <Section key={k} title={view === "month" ? k : `${tr("Week of", "सप्ताह")} ${k}`}>
                    <ul className="space-y-2">{tasks.map((task) => {
                      const done = active.entry.done.includes(task.id);
                      return <li key={task.id} className={`rounded-lg border border-hair bg-surface p-3 ${done ? "opacity-60" : ""}`}>
                        <Check checked={done} onChange={() => dispatch({ type: "toggleTask", id: active.entry.id, task: task.id })} label={<span><span className="num font-bold">{task.date}</span> · <span className={done ? "line-through" : ""}>{t(task.title)}</span> {task.date === today && <Badge tone="watch">{tr("Today", "आज")}</Badge>}{task.note && <span className="mt-0.5 block text-xs text-muted">{t(task.note)}</span>}</span>} />
                      </li>; })}</ul>
                  </Section>))}
              </div>
            </>)}
        </>)}
    </div>
  );
}
