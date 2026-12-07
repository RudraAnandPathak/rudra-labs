"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, Button, PageHeader, Panel } from "../../../components/ui";
import { Sources, T, VerifBadge } from "../../../components/service";
import { useI18n } from "../../../lib/client/store";
import { CATEGORIES, SCHEMES } from "../../../lib/data";

export default function Schemes() {
  const { tr, t } = useI18n();
  const [cat, setCat] = useState(""), [lvl, setLvl] = useState("");
  const list = useMemo(() => SCHEMES.filter((s) => (!cat || s.category === cat) && (!lvl || s.level === lvl)), [cat, lvl]);
  return (
    <>
      <PageHeader title={tr("Scheme discovery", "योजना खोज")} intro={tr("Schemes read from official pages. Benefit amounts, eligibility and dates appear only where an official page states them.", "आधिकारिक पृष्ठों से पढ़ी गई योजनाएँ। लाभ राशि, पात्रता और तिथियाँ केवल वहीं दिखती हैं जहाँ आधिकारिक पृष्ठ बताता है।")} />
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={tr("Filter", "फ़िल्टर")}>
        <Button variant={!cat ? "primary" : "secondary"} aria-pressed={!cat} onClick={() => setCat("")}>{tr("All categories", "सभी श्रेणियाँ")}</Button>
        {CATEGORIES.filter((c) => SCHEMES.some((s) => s.category === c.id)).map((c) => <Button key={c.id} variant={cat === c.id ? "primary" : "secondary"} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{t(c.name)}</Button>)}
        <span className="mx-1 hidden w-px bg-line sm:block" />
        {(["", "central", "state"] as const).map((l) => <Button key={l} variant={lvl === l ? "primary" : "secondary"} aria-pressed={lvl === l} onClick={() => setLvl(l)}>{l === "" ? tr("Any level", "कोई भी स्तर") : l === "central" ? tr("Central", "केंद्रीय") : tr("State", "राज्य")}</Button>)}
      </div>
      <ul className="grid gap-5 lg:grid-cols-2">
        {list.map((s) => (
          <li key={s.id}><Panel className="h-full">
            <div className="flex flex-wrap gap-2"><VerifBadge v={s.verification} /><Badge tone="info">{s.level === "central" ? tr("Central scheme", "केंद्रीय योजना") : tr("State scheme", "राज्य योजना")}</Badge></div>
            <h2 className="mt-3 text-xl font-extrabold text-navy"><T v={s.name} /></h2>
            <p className="mt-2 text-[15px]"><T v={s.overview} /></p>
            {s.benefits.length > 0 && <><h3 className="mt-4 text-sm font-bold text-muted">{tr("Benefits (as stated)", "लाभ (जैसा बताया गया)")}</h3><ul className="list-disc pl-5 text-[15px]">{s.benefits.map((b, i) => <li key={i}><T v={b.text} /></li>)}</ul></>}
            {s.eligibility.length > 0 && <><h3 className="mt-4 text-sm font-bold text-muted">{tr("Eligibility (as stated)", "पात्रता (जैसा बताया गया)")}</h3><ul className="list-disc pl-5 text-[15px]">{s.eligibility.map((b, i) => <li key={i}><T v={b.text} /></li>)}</ul></>}
            <p className="mt-4 text-sm"><b>{tr("Deadline:", "अंतिम तिथि:")}</b> {s.deadline ? <T v={s.deadline.text} /> : tr("Not verified. Check the official page.", "सत्यापित नहीं। आधिकारिक पृष्ठ देखें।")}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {s.serviceId && <Link className="inline-flex min-h-11 items-center rounded-lg bg-royal px-4 text-sm font-bold text-white hover:bg-royal-deep" href={`/app/services/${s.serviceId}/`}>{tr("Open service details", "सेवा विवरण खोलें")}</Link>}
              <a className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-bold text-navy hover:bg-blue-wash" href={s.officialUrl} target="_blank" rel="noopener noreferrer">{tr("Official page", "आधिकारिक पृष्ठ")}<ExternalLink className="size-4" aria-hidden /></a>
            </div>
            <Sources ids={s.sources} />
          </Panel></li>
        ))}
      </ul>
    </>
  );
}
