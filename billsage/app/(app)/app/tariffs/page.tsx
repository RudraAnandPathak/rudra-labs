"use client";
import { useState } from "react";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { ApiError, postJson } from "../../../../lib/client/api";
import { computeTariff } from "../../../../lib/tariff";
import { TariffSchema, UTILITIES, UNIT_LABEL, type Tariff } from "../../../../lib/schema";
import { NumInput } from "../../../../components/bill-editor";
import { Button, Empty, Field, Input, Notice, PageHeader, Section, Select, Table, Textarea } from "../../../../components/ui";
import { formatMoney } from "../../../../lib/money";
import { longDate } from "../../../../lib/dates";

const blank = (): Tariff => ({ id: `tariff-${Date.now().toString(36)}`, name: "", utility: "electricity", state: null, provider: null, consumerCategory: null, source: { kind: "user", note: "Entered by you" }, slabMode: "telescopic", slabs: [{ fromUnit: 0, toUnit: 100, rate: 0 }, { fromUnit: 100, toUnit: null, rate: 0 }], fixedCharge: null, surcharges: [] });

export default function TariffsPage() {
  const { state, dispatch, activeTariff, activeBill } = useStore();
  const [t, setT] = useState<Tariff | null>(null);
  const [errs, setErrs] = useState<string[]>([]);
  const [doc, setDoc] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "info" | "bad" | "warn"; text: string[] } | null>(null);
  const [testUnits, setTestUnits] = useState<number | null>(150);

  const setSlab = (i: number, patch: Partial<Tariff["slabs"][number]>) => t && setT({ ...t, slabs: t.slabs.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  function fixChain(slabs: Tariff["slabs"]) {
    return slabs.map((s, i) => ({ ...s, fromUnit: i === 0 ? 0 : (slabs[i - 1].toUnit ?? s.fromUnit), toUnit: i === slabs.length - 1 ? null : s.toUnit }));
  }
  function save() {
    if (!t) return;
    const clean = { ...t, name: t.name.trim() || "My tariff", slabs: fixChain(t.slabs) };
    const r = TariffSchema.safeParse(clean);
    if (!r.success) return setErrs(r.error.issues.map((i) => i.message));
    setErrs([]);
    dispatch({ type: "saveTariff", tariff: r.data });
    dispatch({ type: "setActiveTariff", id: r.data.id });
    setT(null);
  }
  async function importDoc() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await postJson("/api/tariffs/extract", { text: doc, consentAi: state.settings.consentAi });
      if (r.draft) {
        setT(r.draft);
        setMsg({ tone: "warn", text: ["Imported as a draft. Compare every slab and charge with the document before saving.", ...r.warnings] });
      } else setMsg({ tone: "bad", text: ["The document could not be turned into a tariff you can rely on.", ...r.issues] });
    } catch (e) {
      setMsg({ tone: "bad", text: [e instanceof ApiError ? e.message : "Import failed."] });
    } finally {
      setBusy(false);
    }
  }

  const preview = activeTariff && testUnits != null ? computeTariff(activeTariff, { units: testUnits, sanctionedLoadKw: activeBill?.sanctionedLoadKw ?? state.settings.sanctionedLoadKw }) : null;

  return (
    <>
      <PageHeader title="Tariffs" intro="BillSage does not ship tariff rates it cannot source. Enter the slabs from your provider's published tariff, or import them from a tariff document. Comparisons use only what you save here." actions={!t && <Button onClick={() => setT(blank())}><Plus className="size-4" /> Add a tariff</Button>} />
      {t ? (
        <form onSubmit={(e) => (e.preventDefault(), save())} className="space-y-8">
          {msg && <Notice tone={msg.tone}>{msg.text.map((x) => (<p key={x}>{x}</p>))}</Notice>}
          <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <legend className="mb-3 text-lg font-semibold">About this tariff</legend>
            <Field label="Name"><Input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} placeholder="For example, Domestic 2025-26" /></Field>
            <Field label="Utility"><Select value={t.utility} onChange={(e) => setT({ ...t, utility: e.target.value as Tariff["utility"] })}>{UTILITIES.map((x) => (<option key={x} value={x}>{x}</option>))}</Select></Field>
            <Field label="Effective from" hint="Shown in reports so the age of the tariff is clear"><Input type="date" value={t.source.effectiveFrom ?? ""} onChange={(e) => setT({ ...t, source: { ...t.source, effectiveFrom: e.target.value || null } })} /></Field>
            <Field label="Provider"><Input value={t.provider ?? ""} onChange={(e) => setT({ ...t, provider: e.target.value || null })} /></Field>
            <Field label="State"><Input value={t.state ?? ""} onChange={(e) => setT({ ...t, state: e.target.value || null })} /></Field>
            <Field label="Source (title or link)" hint="Where these rates come from"><Input value={t.source.title ?? ""} onChange={(e) => setT({ ...t, source: { ...t.source, title: e.target.value || null } })} /></Field>
          </fieldset>
          <fieldset>
            <legend className="mb-3 text-lg font-semibold">Slabs ({UNIT_LABEL[t.utility]})</legend>
            <div className="mb-3 max-w-sm"><Field label="How slabs apply"><Select value={t.slabMode} onChange={(e) => setT({ ...t, slabMode: e.target.value as Tariff["slabMode"] })}><option value="telescopic">Each slab's rate applies to the units in that slab</option><option value="whole_consumption">One rate applies to all units, chosen by total</option></Select></Field></div>
            <div className="space-y-2">
              {t.slabs.map((s, i) => (
                <div key={i} className="grid items-end gap-2 sm:grid-cols-[6rem_8rem_8rem_auto]">
                  <Field label="From"><Input value={i === 0 ? 0 : (t.slabs[i - 1].toUnit ?? "")} readOnly aria-readonly /></Field>
                  <Field label="Up to">{i === t.slabs.length - 1 ? <Input value="No limit" readOnly /> : <NumInput value={s.toUnit} onChange={(v) => setSlab(i, { toUnit: v })} />}</Field>
                  <Field label="Rate (₹ per unit)"><NumInput value={s.rate} onChange={(v) => setSlab(i, { rate: v ?? 0 })} /></Field>
                  <Button type="button" variant="ghost" aria-label={`Remove slab ${i + 1}`} disabled={t.slabs.length < 2} onClick={() => setT({ ...t, slabs: fixChain(t.slabs.filter((_, j) => j !== i)) })}><Trash2 className="size-4" /></Button>
                </div>
              ))}
              <Button type="button" variant="secondary" onClick={() => { const last = t.slabs[t.slabs.length - 1]; const prev = t.slabs[t.slabs.length - 2]; const split = (prev?.toUnit ?? 0) + 100; setT({ ...t, slabs: [...t.slabs.slice(0, -1), { ...last, fromUnit: prev?.toUnit ?? 0, toUnit: split }, { fromUnit: split, toUnit: null, rate: 0 }] }); }}><Plus className="size-4" /> Add a slab</Button>
            </div>
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-3 text-lg font-semibold">Fixed charge and extras</legend>
            <Field label="Fixed charge"><Select value={t.fixedCharge?.basis ?? ""} onChange={(e) => setT({ ...t, fixedCharge: e.target.value ? { basis: e.target.value as "flat", amount: t.fixedCharge?.amount ?? 0 } : null })}><option value="">None</option><option value="flat">Flat per period</option><option value="per_kw">Per kW of sanctioned load</option><option value="per_connection">Per connection</option></Select></Field>
            {t.fixedCharge && <Field label="Fixed charge amount (₹)"><NumInput value={t.fixedCharge.amount} onChange={(v) => setT({ ...t, fixedCharge: { ...t.fixedCharge!, amount: v ?? 0 } })} /></Field>}
            <Field label="Electricity duty (% of energy and fixed)" hint="Leave empty if none"><NumInput value={t.surcharges.find((s) => s.category === "duty")?.value ?? null} onChange={(v) => setT({ ...t, surcharges: [...t.surcharges.filter((s) => s.category !== "duty"), ...(v ? [{ id: "duty", name: "Electricity duty", basis: "percent_of_energy_fixed" as const, value: v, category: "duty" as const }] : [])] })} /></Field>
          </fieldset>
          {errs.length > 0 && <Notice tone="bad" title="Fix these to save">{errs.map((e) => (<p key={e}>{e}</p>))}</Notice>}
          <div className="flex gap-3"><Button type="submit">Save tariff</Button><Button type="button" variant="secondary" onClick={() => (setT(null), setErrs([]), setMsg(null))}>Cancel</Button></div>
        </form>
      ) : (
        <>
          {state.tariffs.length === 0 ? (
            <Empty title="No tariffs yet" action={<Button onClick={() => setT(blank())}><Plus className="size-4" /> Add a tariff</Button>}>Without a tariff, bills are checked for arithmetic only and the tariff comparison shows as unavailable.</Empty>
          ) : (
            <Section title="Your tariffs">
              <Table head={["Name", "Utility", "Source", "Effective", "In use", ""]} rows={state.tariffs.map((x) => [x.name, x.utility, x.source.kind === "user" ? "Entered by you" : x.source.kind === "document" ? "Imported from a document" : "Official", x.source.effectiveFrom ? longDate(x.source.effectiveFrom) : "Not stated", <input key="r" type="radio" name="active-tariff" className="size-5" aria-label={`Use ${x.name}`} checked={state.activeTariffId === x.id} onChange={() => dispatch({ type: "setActiveTariff", id: x.id })} />, <span key="a" className="flex justify-end gap-1"><Button variant="ghost" onClick={() => setT(x)}>Edit</Button><Button variant="ghost" aria-label={`Delete ${x.name}`} onClick={() => dispatch({ type: "removeTariff", id: x.id })}><Trash2 className="size-4" /></Button></span>])} />
              <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={state.activeTariffId === null} onChange={() => dispatch({ type: "setActiveTariff", id: null })} /> Do not compare with a tariff</label>
            </Section>
          )}
          {preview && activeTariff && (
            <Section title={`Try "${activeTariff.name}"`}>
              <div className="mb-3 max-w-xs"><Field label="Units to test"><NumInput value={testUnits} onChange={setTestUnits} /></Field></div>
              <Table head={["Line", "Working", "Amount"]} align={["l", "l", "r"]} rows={[...preview.lines.map((l) => [l.label, l.formula, formatMoney(l.amount)]), [<strong key="t">Total</strong>, "", <strong key="v">{formatMoney(preview.total)}</strong>]]} />
              {preview.warnings.map((w) => (<p key={w} className="mt-2 text-sm text-warn">{w}</p>))}
            </Section>
          )}
          <Section title="Import from a tariff document">
            <p className="mb-3 max-w-2xl text-sm text-muted">Paste the text of a tariff order or rate card. AI reads the slabs and charges; every rate must appear in your text or it is rejected. You review the result before saving.</p>
            <Textarea value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="Paste tariff text here" aria-label="Tariff document text" />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="secondary" busy={busy} disabled={doc.trim().length < 40 || !state.settings.consentAi} onClick={importDoc}><Wand2 className="size-4" /> Read tariff</Button>
              {!state.settings.consentAi && <span className="text-sm text-muted">Allow AI in Settings to use this.</span>}
            </div>
            {msg && !t && <div className="mt-4"><Notice tone={msg.tone}>{msg.text.map((x) => (<p key={x}>{x}</p>))}</Notice></div>}
          </Section>
        </>
      )}
    </>
  );
}
