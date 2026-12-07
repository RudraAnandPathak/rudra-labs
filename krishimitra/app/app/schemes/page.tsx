"use client";
import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { SCHEME_CATEGORIES, SCHEME_DATA_NOTE, type Scheme } from "../../../lib/data/schemes";
import { ELIGIBILITY_DISCLAIMER, OUTCOME_LABEL, filterSchemes, type EligibilityInput, type SchemeCheck, type Tri } from "../../../lib/schemes";
import { Badge, Button, Field, Input, Notice, PageHeader, Panel, Section, Select } from "../../../components/ui";

const TONE = { likely: "good", possible: "watch", unlikely: "bad", need_info: "info" } as const;
const QS: { key: Exclude<keyof EligibilityInput, "landHectares">; en: string; hi: string }[] = [
  { key: "ownsLand", en: "Do you own farmland in your name?", hi: "क्या खेती की ज़मीन आपके नाम है?" },
  { key: "tenantOrSharecropper", en: "Do you farm land as a tenant or sharecropper?", hi: "क्या आप बटाईदार या किरायेदार किसान हैं?" },
  { key: "hasBankAccount", en: "Do you have a bank account?", hi: "क्या आपका बैंक खाता है?" },
  { key: "hasAadhaar", en: "Do you have an Aadhaar number?", hi: "क्या आपके पास आधार है?" },
  { key: "isInstitutionalOrIncomeTaxPayer", en: "Are you an institutional landholder, a constitutional post holder, or an income tax payer?", hi: "क्या आप संस्थागत भूमिधारक, संवैधानिक पद धारक या आयकर दाता हैं?" },
  { key: "growsNotifiedCrop", en: "Do you grow crops notified for crop insurance in your area?", hi: "क्या आप अपने क्षेत्र में बीमा के लिए अधिसूचित फसलें उगाते हैं?" },
  { key: "interestedInMicroIrrigation", en: "Do you want drip or sprinkler irrigation?", hi: "क्या आप ड्रिप या स्प्रिंकलर सिंचाई चाहते हैं?" },
  { key: "hasInfrastructureProject", en: "Do you plan a farm infrastructure project (storage, processing, etc.)?", hi: "क्या आप खेती का ढाँचा (भंडारण, प्रसंस्करण आदि) बनाना चाहते हैं?" },
];

export default function SchemesPage() {
  const { state } = useStore();
  const { t, tr } = useI18n();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("");
  const [open, setOpen] = useState<string | null>(null);
  const [ans, setAns] = useState<Record<string, Tri>>({});
  const [ha, setHa] = useState("");
  const [res, setRes] = useState<SchemeCheck[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const list = useMemo(() => filterSchemes(query, cat || null), [query, cat]);
  const prefill = () => { const f = state.farm; if (!f) return; const a = f.area; const h = a.unit === "hectare" ? a.value : a.unit === "acre" ? a.value * 0.4047 : null; if (h) setHa(String(Math.round(h * 100) / 100)); };

  async function check(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const body = { ...Object.fromEntries(QS.map((q) => [q.key, ans[q.key] ?? "unsure"])), landHectares: ha ? Number(ha) : null };
    try { const r = await postJson("/api/schemes/check-eligibility", body); setRes(r.results); }
    catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); setRes(null); } finally { setBusy(false); }
  }
  const SchemeCard = ({ s }: { s: Scheme }) => (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-forest">{t(s.name)}</h3>
        <Badge tone="info">{t(SCHEME_CATEGORIES.find((c) => c.id === s.category)!.label)}</Badge>
      </div>
      <p className="mt-2 text-sm">{t(s.summary)}</p>
      <p className="mt-2 text-sm"><strong>{tr("Benefit:", "लाभ:")}</strong> {t(s.benefit)}</p>
      <Button variant="ghost" className="mt-2" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? tr("Hide details", "विवरण छिपाएँ") : tr("Eligibility, documents, how to apply", "पात्रता, दस्तावेज़, आवेदन कैसे करें")}</Button>
      {open === s.id && (
        <div className="mt-3 grid gap-4 border-t border-hair pt-3 md:grid-cols-3">
          <div><h4 className="mb-1 font-bold">{tr("Who can apply", "कौन आवेदन कर सकता है")}</h4><ul className="list-disc space-y-1 pl-5 text-sm">{s.eligibilityText.map((x, i) => <li key={i}>{t(x)}</li>)}</ul></div>
          <div><h4 className="mb-1 font-bold">{tr("Documents usually needed", "आमतौर पर चाहिए दस्तावेज़")}</h4><ul className="list-disc space-y-1 pl-5 text-sm">{s.documents.map((x, i) => <li key={i}>{t(x)}</li>)}</ul></div>
          <div><h4 className="mb-1 font-bold">{tr("How to apply", "आवेदन कैसे करें")}</h4><ol className="list-decimal space-y-1 pl-5 text-sm">{s.howToApply.map((x, i) => <li key={i}>{t(x)}</li>)}</ol>
            <ul className="mt-3 space-y-1">{s.officialLinks.map((l) => <li key={l.url}><a className="inline-flex items-center gap-1 text-sm font-bold text-green underline" href={l.url} target="_blank" rel="noopener noreferrer">{t(l.label)}<ExternalLink className="size-3.5" aria-hidden /></a></li>)}</ul></div>
          <p className="text-xs text-muted md:col-span-3">{tr("Compiled from public descriptions in", "सार्वजनिक विवरणों से संकलित,")} {s.compiled}. {tr("Not checked live. Confirm on the official portal.", "लाइव जाँचा नहीं गया। आधिकारिक पोर्टल पर पुष्टि करें।")}</p>
        </div>)}
    </Panel>
  );
  return (
    <div>
      <PageHeader title={tr("Government schemes", "सरकारी योजनाएँ")} intro={t(SCHEME_DATA_NOTE)} />
      <Section title={tr("Check which schemes may suit you", "देखें कौन-सी योजनाएँ आपके लिए हो सकती हैं")}>
        <form onSubmit={check} className="space-y-4 rounded-xl border border-line bg-surface p-5">
          <div className="grid gap-4 md:grid-cols-2">{QS.map((q) => (
            <Field key={q.key} label={tr(q.en, q.hi)}><Select value={ans[q.key] ?? "unsure"} onChange={(e) => setAns({ ...ans, [q.key]: e.target.value as Tri })}><option value="unsure">{tr("Not sure", "पता नहीं")}</option><option value="yes">{tr("Yes", "हाँ")}</option><option value="no">{tr("No", "नहीं")}</option></Select></Field>))}
            <Field label={tr("Land you farm (hectares, optional)", "आप कितनी ज़मीन पर खेती करते हैं (हेक्टेयर, वैकल्पिक)")}><div className="flex gap-2"><Input type="number" min="0" step="any" value={ha} onChange={(e) => setHa(e.target.value)} />{state.farm && <Button variant="secondary" onClick={prefill}>{tr("From profile", "प्रोफ़ाइल से")}</Button>}</div></Field>
          </div>
          <Button type="submit" busy={busy}>{tr("Check", "जाँचें")}</Button>
        </form>
        {err && <div className="mt-3"><Notice tone="bad">{err}</Notice></div>}
        {res && (
          <div className="mt-4 space-y-3">
            <Notice tone="warn">{t(ELIGIBILITY_DISCLAIMER)}</Notice>
            {res.map((r) => (
              <Panel key={r.scheme.id}>
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-forest">{t(r.scheme.name)}</h3><Badge tone={TONE[r.outcome]}>{t(OUTCOME_LABEL[r.outcome])}</Badge></div>
                {r.reasons.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{r.reasons.map((x, i) => <li key={i}>{t(x)}</li>)}</ul>}
                {r.missing.length > 0 && <p className="mt-2 text-sm text-muted"><strong>{tr("To confirm:", "पुष्टि के लिए:")}</strong> {r.missing.map((m) => t(m)).join("; ")}</p>}
              </Panel>))}
          </div>)}
      </Section>
      <Section title={tr("All schemes", "सभी योजनाएँ")}>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Field label={tr("Search", "खोजें")}><Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></Field>
          <Field label={tr("Category", "श्रेणी")}><Select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{tr("All", "सभी")}</option>{SCHEME_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}</Select></Field>
        </div>
        {list.length === 0 ? <Notice tone="info">{tr("No scheme matches. Try fewer words.", "कोई योजना नहीं मिली। कम शब्द आज़माएँ।")}</Notice> : <div className="space-y-4">{list.map((s) => <SchemeCard key={s.id} s={s} />)}</div>}
        <p className="mt-3 text-xs text-muted">{tr("State-level schemes (for example from Uttar Pradesh) are not included yet. Ask your block agriculture office.", "राज्य स्तर की योजनाएँ (जैसे उत्तर प्रदेश की) अभी शामिल नहीं हैं। अपने ब्लॉक कृषि कार्यालय से पूछें।")}</p>
      </Section>
    </div>
  );
}
