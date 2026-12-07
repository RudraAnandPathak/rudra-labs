"use client";
import { Download } from "lucide-react";
import Link from "next/link";
import { Button, Empty, Notice, PageHeader } from "../../../components/ui";
import { ServicePicker, T } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { SERVICE_BY_ID } from "../../../lib/data";
import { compareServices } from "../../../lib/engine/compare";
import { comparisonReport } from "../../../lib/engine/reportdoc";
import { renderPdf } from "../../../lib/client/pdfdoc";
import { downloadBlob } from "../../../lib/client/download";

export default function Compare() {
  const { tr, t, lang } = useI18n();
  const { state, dispatch } = useStore();
  const items = state.compare.map((id) => SERVICE_BY_ID[id]).filter(Boolean);
  const rows = items.length >= 2 ? compareServices(items) : [];
  return (
    <>
      <PageHeader title={tr("Compare services", "सेवाओं की तुलना")} intro={tr("Compare up to three services side by side. Where an official page does not state something, the cell says so instead of guessing.", "तीन तक सेवाओं की साथ-साथ तुलना करें। जहाँ आधिकारिक पृष्ठ कुछ नहीं बताता, वहाँ खाना यही कहता है, अनुमान नहीं लगाता।")} />
      <div className="mb-4 flex max-w-xl gap-2">
        <div className="flex-1"><ServicePicker value="" label={tr("Add a service", "सेवा जोड़ें")} onChange={(id) => id && !state.compare.includes(id) && dispatch({ type: "toggleCompare", id })} /></div>
      </div>
      {items.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{items.map((s) => <Button key={s.id} variant="secondary" onClick={() => dispatch({ type: "toggleCompare", id: s.id })} aria-label={tr(`Remove ${s.name.en}`, `${s.name.hi} हटाएँ`)}>{t(s.name)} ✕</Button>)}<Button variant="ghost" onClick={() => dispatch({ type: "clearCompare" })}>{tr("Clear", "साफ़ करें")}</Button></div>}
      {items.length < 2 ? <Empty title={tr("Pick at least two services", "कम से कम दो सेवाएँ चुनें")} action={<Link href="/app/services/" className="inline-flex min-h-11 items-center rounded-lg bg-royal px-4 text-sm font-bold text-white">{tr("Browse services", "सेवाएँ देखें")}</Link>}>{tr("Use “Compare” on a service card, or add services above.", "किसी सेवा कार्ड पर “तुलना” चुनें, या ऊपर से सेवाएँ जोड़ें।")}</Empty> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">{tr("Service comparison", "सेवा तुलना")}</caption>
              <thead className="bg-blue-wash text-navy"><tr><th scope="col" className="px-3 py-3" /> {items.map((s) => <th key={s.id} scope="col" className="px-3 py-3 font-extrabold">{t(s.name)}</th>)}</tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.key} className="border-t border-hair align-top">
                  <th scope="row" className="w-40 px-3 py-3 font-bold text-navy"><T v={r.label} /></th>
                  {r.cells.map((c, i) => <td key={i} className="px-3 py-3">{c.text ? <T v={c.text} /> : <span className="text-muted">{tr("Not verified", "सत्यापित नहीं")}</span>}{c.note && <span className="mt-1 block text-xs text-muted"><T v={c.note} /></span>}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="mt-4"><Button onClick={async () => downloadBlob("comparison.pdf", (await renderPdf(comparisonReport(items, lang, new Date().toISOString().slice(0, 10)), lang)) as BlobPart, "application/pdf")}><Download className="size-4" aria-hidden />{tr("Download PDF", "PDF डाउनलोड करें")}</Button></div>
          <div className="mt-4"><Notice>{tr("A blank here means our sources do not say, not that the answer is “none”.", "यहाँ खाली का मतलब है कि हमारे स्रोत नहीं बताते, यह नहीं कि उत्तर “कुछ नहीं” है।")}</Notice></div>
        </>
      )}
    </>
  );
}
