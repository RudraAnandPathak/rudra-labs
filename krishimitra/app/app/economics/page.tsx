"use client";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useI18n, useStore, type Scenario } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { COST_KEYS, COST_LABEL, type EconomicsResult } from "../../../lib/economics";
import type { Area } from "../../../lib/units";
import { fmt } from "../../../lib/units";
import { Badge, Button, Empty, Field, Input, Notice, PageHeader, Panel, Section, Stat, Table } from "../../../components/ui";
import { AreaInput } from "../../../components/area-input";
import { BarsChart } from "../../../components/charts";

export default function EconomicsPage() {
  const { state, dispatch } = useStore();
  const { t, tr } = useI18n();
  const [name, setName] = useState("");
  const [area, setArea] = useState<Area>({ value: 1, unit: "acre", customBighaM2: null });
  const [costs, setCosts] = useState<Record<string, string>>({});
  const [yq, setYq] = useState("");
  const [price, setPrice] = useState("");
  const [results, setResults] = useState<Record<string, EconomicsResult>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state.hydrated && state.farm) setArea(state.farm.area); }, [state.hydrated, state.farm]);
  const body = (s: Pick<Scenario, "name" | "area" | "costs" | "expectedYieldQuintal" | "pricePerQuintal">) => s;

  async function calc(s: Scenario) { const r = await postJson("/api/economics/calculate", body(s)); return r.result as EconomicsResult; }
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const s: Scenario = { id: `s-${Date.now().toString(36)}`, name: name.trim() || tr("Scenario", "परिदृश्य"), area, costs: Object.fromEntries(COST_KEYS.filter((k) => costs[k]).map((k) => [k, Number(costs[k])])), expectedYieldQuintal: Number(yq), pricePerQuintal: Number(price) };
    try { const r = await calc(s); setResults((x) => ({ ...x, [s.id]: r })); dispatch({ type: "saveScenario", scenario: s }); setName(""); }
    catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); } finally { setBusy(false); }
  }
  useEffect(() => { // recompute saved scenarios after load
    if (!state.hydrated) return; let live = true;
    void Promise.all(state.scenarios.filter((s) => !results[s.id]).map(async (s) => { try { const r = await calc(s); if (live) setResults((x) => ({ ...x, [s.id]: r })); } catch { /* ignore */ } }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hydrated, state.scenarios]);
  const done = state.scenarios.filter((s) => results[s.id]);

  return (
    <div>
      <PageHeader title={tr("Cost and profit estimate", "लागत और मुनाफ़े का अनुमान")} intro={tr("Compare scenarios using your own numbers. KrishiMitra does not predict yield or price: you enter what you expect, and it shows what that would mean.", "अपने आँकड़ों से परिदृश्यों की तुलना करें। कृषिमित्र उपज या भाव की भविष्यवाणी नहीं करता: आप अपेक्षा दर्ज करते हैं, यह उसका मतलब दिखाता है।")} />
      <form onSubmit={add} className="mb-8 space-y-5 rounded-xl border border-line bg-surface p-5">
        <Field label={tr("Scenario name", "परिदृश्य का नाम")}><Input value={name} maxLength={60} placeholder={tr("Wheat, my own seed", "गेहूँ, अपना बीज")} onChange={(e) => setName(e.target.value)} /></Field>
        <AreaInput value={area} onChange={setArea} />
        <Section title={tr("Costs for the whole area (₹)", "पूरे क्षेत्र की लागत (₹)")}><div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">{COST_KEYS.map((k) => <Field key={k} label={t(COST_LABEL[k])}><Input type="number" inputMode="decimal" min="0" step="any" value={costs[k] ?? ""} onChange={(e) => setCosts({ ...costs, [k]: e.target.value })} /></Field>)}</div></Section>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("Total yield you expect, whole area (quintal)", "अपेक्षित कुल उपज, पूरा क्षेत्र (क्विंटल)")}><Input required type="number" inputMode="decimal" min="0" step="any" value={yq} onChange={(e) => setYq(e.target.value)} /></Field>
          <Field label={tr("Selling price you expect (₹ per quintal)", "अपेक्षित बिक्री भाव (₹ प्रति क्विंटल)")}><Input required type="number" inputMode="decimal" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        </div>
        <Button type="submit" busy={busy}>{tr("Calculate and save scenario", "गणना करें और परिदृश्य सहेजें")}</Button>
      </form>
      {err && <Notice tone="bad">{err}</Notice>}
      {done.length === 0 ? <Empty title={tr("No scenarios yet", "अभी कोई परिदृश्य नहीं")}>{tr("Fill in the form to add your first one. You can add several to compare.", "पहला जोड़ने के लिए फ़ॉर्म भरें। तुलना के लिए कई जोड़ सकते हैं।")}</Empty> : (
        <div className="space-y-6">
          {done.length > 1 && <Section title={tr("Comparison (₹)", "तुलना (₹)")}><BarsChart label={tr("Cost, revenue and net result by scenario", "परिदृश्य के अनुसार लागत, आय और शुद्ध नतीजा")} data={done.map((s) => ({ name: s.name, cost: results[s.id].totalCost, revenue: results[s.id].grossRevenue, net: results[s.id].netRevenue }))} series={[{ key: "cost", name: tr("Cost", "लागत") }, { key: "revenue", name: tr("Revenue", "आय") }, { key: "net", name: tr("Net", "शुद्ध") }]} unit="₹" /></Section>}
          {done.map((s) => { const r = results[s.id]; return (
            <Panel key={s.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold text-forest">{s.name}</h2><Button variant="danger" aria-label={`${tr("Delete", "हटाएँ")} ${s.name}`} onClick={() => dispatch({ type: "removeScenario", id: s.id })}><Trash2 className="size-4" aria-hidden /></Button></div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label={tr("Total cost", "कुल लागत")} value={`₹${fmt(r.totalCost)}`} sub={`₹${fmt(r.costPerAcre)}/${tr("acre", "एकड़")}`} />
                <Stat label={tr("Revenue", "आय")} value={`₹${fmt(r.grossRevenue)}`} />
                <Stat label={tr("Net result", "शुद्ध नतीजा")} value={`₹${fmt(r.netRevenue)}`} tone={r.netRevenue >= 0 ? "good" : "bad"} sub={r.profitMarginPct === null ? undefined : `${r.profitMarginPct}%`} />
                <Stat label={tr("Break-even price", "बराबरी का भाव")} value={`₹${fmt(r.breakEvenPricePerQuintal)}`} sub={`${tr("or yield", "या उपज")} ${fmt(r.breakEvenYieldQuintal, 1)} q`} />
              </div>
              <Table caption={tr("Cost breakdown", "लागत का ब्योरा")} head={[tr("Cost", "लागत"), "₹", "%"]} rows={r.costBreakdown.map((c) => [t(COST_LABEL[c.key]), fmt(c.amount), Math.round(c.share * 100)])} />
              <p className="mt-2 text-xs text-muted">{t(r.label)} <Badge tone="info">{tr("Your inputs", "आपके इनपुट")}</Badge></p>
            </Panel>); })}
        </div>)}
    </div>
  );
}
