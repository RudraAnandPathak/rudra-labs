"use client";
import { useMemo, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { getJson, ApiError } from "../../../lib/client/api";
import { MARKET_NOTE, compareMarkets, distinct, filterPrices, history, parseMandiCsv, trend, type MandiPrice } from "../../../lib/market";
import { Badge, Button, Field, Input, Notice, PageHeader, Section, Select, Spinner, Stat, Table } from "../../../components/ui";
import { TrendChart } from "../../../components/charts";

interface ApiData { configured: boolean; prices: MandiPrice[]; message?: string; fetchedAt?: string; stale?: boolean; source?: string; sourceUrl?: string }

export default function MarketPage() {
  const { state, dispatch } = useStore();
  const { t, tr } = useI18n();
  const [api, setApi] = useState<ApiData | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState({ commodity: state.farm?.crops[0] ?? "", state: state.farm?.state ?? "", district: "" });
  const [f, setF] = useState({ commodity: "", state: "", district: "", market: "" });
  const [csvMsg, setCsvMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load(e?: React.FormEvent) {
    e?.preventDefault(); setBusy(true); setErr(null);
    const p = new URLSearchParams(); Object.entries(q).forEach(([k, v]) => { if (v.trim()) p.set(k, v.trim()); });
    try {
      const r: ApiData = await getJson(`/api/market/prices?${p}`); setApi(r);
      if (r.configured && r.prices.length) dispatch({ type: "market", market: { fetchedAt: r.fetchedAt!, source: r.source!, summary: `${r.prices.length} price records, latest ${r.prices.map((x) => x.date).sort().at(-1)}. ${r.prices.slice(0, 5).map((x) => `${x.commodity} at ${x.market}: modal Rs ${x.modalPrice}/quintal on ${x.date}`).join("; ")}` } });
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); } finally { setBusy(false); }
  }
  async function onFile(file: File | undefined) {
    if (!file) return; setCsvMsg(null);
    if (file.size > 5_000_000) { setCsvMsg(tr("File is larger than 5 MB.", "फ़ाइल 5 MB से बड़ी है।")); return; }
    try {
      const r = parseMandiCsv(await file.text());
      if (!r.prices.length) { setCsvMsg(tr("No valid price rows found. The file needs columns for commodity, state, district, market, min, max and modal price and a date.", "कोई सही भाव पंक्ति नहीं मिली। फ़ाइल में जिंस, राज्य, ज़िला, मंडी, न्यूनतम, अधिकतम, मोडल भाव और तारीख़ के कॉलम चाहिए।")); return; }
      dispatch({ type: "imported", imported: { prices: r.prices, fileName: file.name.slice(0, 80), importedAt: new Date().toISOString() } });
      dispatch({ type: "market", market: { fetchedAt: new Date().toISOString(), source: `Imported file ${file.name.slice(0, 60)}`, summary: `${r.prices.length} imported price records, latest ${r.prices.map((x) => x.date).sort().at(-1)}. ${r.prices.slice(0, 5).map((x) => `${x.commodity} at ${x.market}: modal Rs ${x.modalPrice}/quintal on ${x.date}`).join("; ")}` } });
      setCsvMsg(`${r.prices.length} ${tr("rows imported", "पंक्तियाँ आयात हुईं")}${r.rejected ? `, ${r.rejected} ${tr("skipped", "छोड़ी गईं")}` : ""}.`);
    } catch (x) { setCsvMsg(x instanceof Error ? x.message : "Could not read the file."); }
  }

  const imported = state.imported;
  const fromApi = (api?.prices.length ?? 0) > 0;
  const all: MandiPrice[] = fromApi ? api!.prices : imported?.prices ?? [];
  const sourceLabel = fromApi ? `${api!.source}${api!.stale ? ` (${tr("old copy", "पुरानी प्रति")})` : ""}, ${tr("fetched", "लाया गया")} ${new Date(api!.fetchedAt!).toLocaleString()}` : imported ? `${tr("Imported file", "आयात की फ़ाइल")} ${imported.fileName}, ${new Date(imported.importedAt).toLocaleDateString()}` : "";
  const rows = useMemo(() => filterPrices(all, f), [all, f]);
  const commodity = f.commodity || distinct(rows, "commodity")[0] || "";
  const cmp = useMemo(() => (commodity ? compareMarkets(rows, commodity) : []), [rows, commodity]);
  const hist = useMemo(() => history(rows, { commodity, market: f.market || undefined }), [rows, commodity, f.market]);
  const tr1 = trend(hist);
  const opts = (k: "commodity" | "state" | "district" | "market") => distinct(all, k);

  return (
    <div>
      <PageHeader title={tr("Mandi prices", "मंडी भाव")} intro={t(MARKET_NOTE)} />
      <Section title={tr("Live prices (AGMARKNET)", "ताज़ा भाव (AGMARKNET)")}>
        <form onSubmit={load} className="grid gap-3 sm:grid-cols-4">
          <Field label={tr("Commodity", "जिंस")}><Input value={q.commodity} maxLength={60} placeholder="Wheat" onChange={(e) => setQ({ ...q, commodity: e.target.value })} /></Field>
          <Field label={tr("State", "राज्य")}><Input value={q.state} maxLength={60} placeholder="Uttar Pradesh" onChange={(e) => setQ({ ...q, state: e.target.value })} /></Field>
          <Field label={tr("District", "ज़िला")}><Input value={q.district} maxLength={60} onChange={(e) => setQ({ ...q, district: e.target.value })} /></Field>
          <div className="flex items-end"><Button type="submit" busy={busy}>{tr("Get prices", "भाव देखें")}</Button></div>
        </form>
        {busy && <Spinner label={tr("Loading prices…", "भाव लोड हो रहे हैं…")} />}
        {err && <div className="mt-3"><Notice tone="bad" title={tr("Prices are not available right now", "भाव अभी उपलब्ध नहीं")}>{err}</Notice></div>}
        {api && !api.configured && <div className="mt-3"><Notice tone="info" title={tr("Live prices are not connected", "ताज़ा भाव जुड़े नहीं हैं")}>{tr("This server has no mandi data key yet, so no prices are shown. You can import a price file below. Official prices are on agmarknet.gov.in.", "इस सर्वर पर अभी मंडी डेटा कुंजी नहीं है, इसलिए कोई भाव नहीं दिख रहे। आप नीचे भाव की फ़ाइल आयात कर सकते हैं। आधिकारिक भाव agmarknet.gov.in पर हैं।")}</Notice></div>}
        {api?.configured && api.prices.length === 0 && <div className="mt-3"><Notice tone="info">{tr("No prices matched. Check the spelling of the commodity and state, or widen the search.", "कोई भाव नहीं मिला। जिंस और राज्य की वर्तनी जाँचें या खोज बढ़ाएँ।")}</Notice></div>}
        {api?.stale && <div className="mt-3"><Notice tone="warn">{tr("The price service did not answer, so this is an older saved copy. Check the date on each row.", "भाव सेवा ने जवाब नहीं दिया, इसलिए यह पुरानी सहेजी प्रति है। हर पंक्ति की तारीख़ देखें।")}</Notice></div>}
      </Section>
      <Section title={tr("Import a price file (CSV)", "भाव की फ़ाइल आयात करें (CSV)")}>
        <p className="mb-3 text-sm text-muted">{tr("Use a file downloaded from AGMARKNET or data.gov.in. It stays in your browser and is never uploaded.", "AGMARKNET या data.gov.in से डाउनलोड की फ़ाइल इस्तेमाल करें। यह आपके ब्राउज़र में रहती है, अपलोड नहीं होती।")}</p>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" aria-label={tr("Choose CSV file", "CSV फ़ाइल चुनें")} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload className="size-4" aria-hidden />{tr("Choose CSV file", "CSV फ़ाइल चुनें")}</Button>
          {imported && <Button variant="ghost" onClick={() => dispatch({ type: "imported", imported: null })}>{tr("Remove imported file", "आयात की फ़ाइल हटाएँ")}</Button>}
        </div>
        {csvMsg && <p role="status" className="mt-2 text-sm">{csvMsg}</p>}
      </Section>

      {all.length > 0 && (
        <>
          <Section title={tr("Filter", "फ़िल्टर")}>
            <div className="grid gap-3 sm:grid-cols-4">
              {(["commodity", "state", "district", "market"] as const).map((k) => (
                <Field key={k} label={{ commodity: tr("Commodity", "जिंस"), state: tr("State", "राज्य"), district: tr("District", "ज़िला"), market: tr("Market", "मंडी") }[k]}>
                  <Select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{tr("All", "सभी")}</option>{opts(k).map((o) => <option key={o} value={o}>{o}</option>)}</Select>
                </Field>))}
            </div>
            <p className="mt-2 text-xs text-muted">{tr("Source:", "स्रोत:")} {sourceLabel}</p>
          </Section>
          {commodity && cmp.length > 0 && (
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label={tr("Markets compared", "तुलना की मंडियाँ")} value={cmp.length} sub={commodity} />
              <Stat label={tr("Highest modal price", "सबसे ऊँचा मोडल भाव")} value={`₹${cmp[0].modal}`} sub={`${cmp[0].market}, ${cmp[0].date}`} />
              <Stat label={tr("Lowest modal price", "सबसे कम मोडल भाव")} value={`₹${cmp.at(-1)!.modal}`} sub={`${cmp.at(-1)!.market}, ${cmp.at(-1)!.date}`} />
              <Stat label={tr("Trend", "रुझान")} value={tr1.direction === "insufficient" ? "—" : `${tr1.changePct! > 0 ? "+" : ""}${tr1.changePct}%`} sub={t(tr1.note)} />
            </div>)}
          {hist.length > 1 && <Section title={tr("Price history (₹ per quintal)", "भाव का इतिहास (₹ प्रति क्विंटल)")}><TrendChart label={tr("Modal, minimum and maximum price by date", "तारीख़ के अनुसार मोडल, न्यूनतम और अधिकतम भाव")} data={hist.map((h) => ({ date: h.date.slice(5), modal: h.modal, min: h.min, max: h.max }))} series={[{ key: "modal", name: tr("Modal", "मोडल") }, { key: "min", name: tr("Minimum", "न्यूनतम") }, { key: "max", name: tr("Maximum", "अधिकतम") }]} unit="₹" /><p className="mt-1 text-xs text-muted">{tr("Only dates present in the data are plotted.", "केवल डेटा में मौजूद तारीख़ें दिखाई गई हैं।")}</p></Section>}
          <Section title={tr("Prices", "भाव")} aside={<Badge tone="info">{rows.length} {tr("rows", "पंक्तियाँ")}</Badge>}>
            <Table caption={tr("Mandi prices in rupees per quintal", "मंडी भाव, रुपये प्रति क्विंटल")} head={[tr("Date", "तारीख़"), tr("Commodity", "जिंस"), tr("Market", "मंडी"), tr("District", "ज़िला"), tr("State", "राज्य"), tr("Min ₹", "न्यूनतम ₹"), tr("Max ₹", "अधिकतम ₹"), tr("Modal ₹", "मोडल ₹")]}
              rows={rows.slice(0, 300).map((p) => [p.date, p.commodity + (p.variety ? ` (${p.variety})` : ""), p.market, p.district, p.state, p.minPrice, p.maxPrice, p.modalPrice])} />
            {rows.length > 300 && <p className="mt-2 text-xs text-muted">{tr("Showing the first 300 rows. Use the filters to narrow down.", "पहली 300 पंक्तियाँ दिख रही हैं। छोटा करने के लिए फ़िल्टर इस्तेमाल करें।")}</p>}
          </Section>
        </>
      )}
      {all.length === 0 && !busy && !err && !api && <Notice tone="info">{tr("Search for a commodity, or import a price file, to see prices. Nothing is shown until real data is loaded.", "भाव देखने के लिए जिंस खोजें या भाव की फ़ाइल आयात करें। असली डेटा लोड होने तक कुछ नहीं दिखाया जाता।")}</Notice>}
    </div>
  );
}
