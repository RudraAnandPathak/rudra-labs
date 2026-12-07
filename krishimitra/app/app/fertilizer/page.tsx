"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { FERTILIZERS, NUTRIENTS, type Nutrient } from "../../../lib/data/fertilizers";
import { SOURCE_LABEL, type FertilizerResult } from "../../../lib/fertilizer";
import type { Area } from "../../../lib/units";
import { fmt } from "../../../lib/units";
import { Badge, Button, Field, Input, Notice, PageHeader, Panel, Section, Select, Table } from "../../../components/ui";
import { AreaInput } from "../../../components/area-input";

interface Row { id: number; productId: string; covers: Nutrient }
const SOURCES = ["soil_health_card", "state_recommendation", "kvk_advice", "own_figure"] as const;

export default function FertilizerPage() {
  const { state } = useStore();
  const { t, tr } = useI18n();
  const [area, setArea] = useState<Area>({ value: 1, unit: "acre", customBighaM2: null });
  const [req, setReq] = useState<Record<Nutrient, string>>({ n: "", p2o5: "", k2o: "", s: "", zn: "", b: "" });
  const [source, setSource] = useState<(typeof SOURCES)[number]>("soil_health_card");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<Row[]>([{ id: 1, productId: "dap", covers: "p2o5" }, { id: 2, productId: "urea", covers: "n" }]);
  const [res, setRes] = useState<FertilizerResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (state.hydrated && state.farm) setArea(state.farm.area); }, [state.hydrated, state.farm]);
  const nextId = () => Math.max(0, ...rows.map((r) => r.id)) + 1;
  const productName = (id: string) => { const p = FERTILIZERS.find((x) => x.id === id); return p ? t(p.name) : id; };
  const coverOptions = (pid: string) => NUTRIENTS.filter((n) => (FERTILIZERS.find((p) => p.id === pid)?.composition[n.id] ?? 0) > 0);

  async function run(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const requirementKgPerHa = Object.fromEntries(Object.entries(req).filter(([, v]) => v.trim() !== "").map(([k, v]) => [k, Number(v)]));
    try { const r = await postJson("/api/fertilizer/calculate", { area, requirementKgPerHa, recommendationSource: source, sourceNote: note || undefined, products: rows.map((r) => ({ productId: r.productId, covers: r.covers })) }); setRes(r.result); }
    catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); setRes(null); } finally { setBusy(false); }
  }
  return (
    <div>
      <PageHeader title={tr("Fertiliser calculator", "खाद कैलकुलेटर")} intro={tr("Turns the nutrient amounts recommended for your crop into kilograms of fertiliser products for your field.", "आपकी फसल के लिए सुझाई गई पोषक मात्रा को आपके खेत के लिए खाद उत्पादों के किलोग्राम में बदलता है।")} />
      <div className="mb-6"><Notice tone="warn" title={tr("This tool does not choose your dose", "यह औज़ार आपकी मात्रा तय नहीं करता")}>{tr("Enter the nutrient amounts from your Soil Health Card, your state agriculture department or your KVK. KrishiMitra only does the arithmetic. It does not invent crop-specific rates, timing or splits.", "अपने सॉइल हेल्थ कार्ड, राज्य कृषि विभाग या KVK से मिली पोषक मात्रा दर्ज करें। कृषिमित्र केवल गणित करता है। यह फसल-विशेष मात्रा, समय या बँटवारा अपनी ओर से नहीं बनाता।")}</Notice></div>
      <form onSubmit={run} className="mb-8 space-y-6 rounded-xl border border-line bg-surface p-5">
        <AreaInput value={area} onChange={setArea} />
        <Section title={tr("Nutrient requirement (kg per hectare)", "पोषक तत्व की ज़रूरत (किग्रा प्रति हेक्टेयर)")}>
          <div className="grid gap-4 sm:grid-cols-3">{NUTRIENTS.map((n) => <Field key={n.id} label={t(n.label)}><Input type="number" inputMode="decimal" min="0" step="any" value={req[n.id]} onChange={(e) => setReq({ ...req, [n.id]: e.target.value })} /></Field>)}</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={tr("Where did these amounts come from?", "ये मात्राएँ कहाँ से मिलीं?")}><Select value={source} onChange={(e) => setSource(e.target.value as (typeof SOURCES)[number])}>{SOURCES.map((s) => <option key={s} value={s}>{t(SOURCE_LABEL[s])}</option>)}</Select></Field>
            <Field label={tr("Note (optional)", "टिप्पणी (वैकल्पिक)")} hint={tr("For example the crop and variety it was written for.", "जैसे वह फसल और किस्म जिसके लिए यह लिखा गया।")}><Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
        </Section>
        <Section title={tr("Products you will use", "आप कौन-से उत्पाद इस्तेमाल करेंगे")} aside={<Button variant="secondary" onClick={() => setRows([...rows, { id: nextId(), productId: "urea", covers: "n" }])} disabled={rows.length >= 8}><Plus className="size-4" aria-hidden />{tr("Add product", "उत्पाद जोड़ें")}</Button>}>
          <ul className="space-y-3">{rows.map((r) => (
            <li key={r.id} className="grid items-end gap-3 sm:grid-cols-[2fr_1.2fr_auto]">
              <Field label={tr("Product", "उत्पाद")}><Select value={r.productId} onChange={(e) => { const c = coverOptions(e.target.value); setRows(rows.map((x) => (x.id === r.id ? { ...x, productId: e.target.value, covers: c.some((n) => n.id === x.covers) ? x.covers : c[0]?.id ?? "n" } : x))); }}>{FERTILIZERS.map((p) => <option key={p.id} value={p.id}>{t(p.name)}</option>)}</Select></Field>
              <Field label={tr("Use it to supply", "इससे यह तत्व दें")}><Select value={r.covers} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, covers: e.target.value as Nutrient } : x)))}>{coverOptions(r.productId).map((n) => <option key={n.id} value={n.id}>{t(n.label)}</option>)}</Select></Field>
              <Button variant="danger" aria-label={`${tr("Remove", "हटाएँ")} ${productName(r.productId)}`} disabled={rows.length <= 1} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}><Trash2 className="size-4" aria-hidden /></Button>
            </li>))}</ul>
          <p className="mt-2 text-xs text-muted">{tr("Percentages are typical bag labels. Check the label on your bag.", "प्रतिशत सामान्य बैग लेबल के हैं। अपने बैग का लेबल देखें।")}</p>
        </Section>
        <Button type="submit" busy={busy}>{tr("Calculate", "गणना करें")}</Button>
      </form>
      {err && <Notice tone="bad">{err}</Notice>}
      {res && (
        <div className="space-y-6">
          <Notice tone={res.official ? "info" : "warn"} title={`${tr("Requirement source:", "ज़रूरत का स्रोत:")} ${t(res.sourceLabel)}`}>{res.sourceNote ? `${res.sourceNote}. ` : ""}{t(res.label)}</Notice>
          <Table caption={tr("Fertiliser quantities", "खाद की मात्रा")} head={[tr("Product", "उत्पाद"), tr("Supplies", "देता है"), "kg/ha", `kg/${tr("acre", "एकड़")}`, `${tr("Total for", "कुल")} ${fmt(res.areaHa, 2)} ha (kg)`]}
            rows={res.lines.map((l) => [typeof l.productName === "string" ? l.productName : t(l.productName), l.covers.toUpperCase(), fmt(l.kgPerHa, 1), fmt(l.kgPerAcre, 1), fmt(l.kgTotal, 1)])} />
          <Section title={tr("Nutrient balance (kg/ha)", "पोषक तत्व संतुलन (किग्रा/हे)")}>
            <Table head={[tr("Nutrient", "पोषक तत्व"), tr("Required", "ज़रूरत"), tr("Supplied", "आपूर्ति"), tr("Difference", "अंतर")]} rows={(Object.keys(res.requirementKgPerHa) as Nutrient[]).map((n) => [t(NUTRIENTS.find((x) => x.id === n)!.label), res.requirementKgPerHa[n], res.suppliedKgPerHa[n] ?? 0, <Badge key={n} tone={Math.abs(res.balanceKgPerHa[n] ?? 0) < 0.5 ? "good" : (res.balanceKgPerHa[n] ?? 0) < 0 ? "bad" : "watch"}>{(res.balanceKgPerHa[n] ?? 0) > 0 ? "+" : ""}{res.balanceKgPerHa[n]}</Badge>]).concat([])} />
          </Section>
          {res.warnings.length > 0 && <ul className="space-y-2">{res.warnings.map((w, i) => <li key={i}><Notice tone="warn">{t(w)}</Notice></li>)}</ul>}
          <Section title={tr("How it was calculated", "गणना कैसे हुई")}><ul className="list-disc space-y-1 pl-5 text-sm">{res.lines.map((l, i) => <li key={i} className="num">{t(l.explain)}</li>)}{res.assumptions.map((a, i) => <li key={`a${i}`}>{t(a)}</li>)}</ul></Section>
          <Panel><p className="text-sm text-muted">{tr("Timing, splits and placement of fertiliser depend on the crop and soil. Follow your state recommendation or ask your KVK.", "खाद का समय, बँटवारा और डालने का तरीका फसल और मिट्टी पर निर्भर है। अपनी राज्य की सिफ़ारिश मानें या KVK से पूछें।")}</p></Panel>
        </div>
      )}
    </div>
  );
}
