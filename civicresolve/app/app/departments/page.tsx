"use client";
import { useMemo, useState } from "react";
import { ExternalLink, Phone } from "lucide-react";
import { Empty, Field, Input, PageHeader, Panel, Select } from "../../../components/ui";
import { Sources, T, VerifBadge } from "../../../components/service";
import { useI18n } from "../../../lib/client/store";
import { DEPARTMENTS, STATES } from "../../../lib/data";
import { normalize } from "../../../lib/engine/text";

export default function Departments() {
  const { tr, t } = useI18n();
  const [q, setQ] = useState(""), [st, setSt] = useState(""), [dist, setDist] = useState(""), [lvl, setLvl] = useState("");
  const districts = useMemo(() => [...new Set(DEPARTMENTS.map((d) => d.district).filter(Boolean) as string[])].sort(), []);
  const list = useMemo(() => DEPARTMENTS.filter((d) => (!st || d.state === st || d.state === "IN") && (!lvl || d.level === lvl) && (!dist || d.district === dist || !d.district) && (!q || normalize(`${d.name.en} ${d.name.hi}`).includes(normalize(q)))), [q, st, dist, lvl]);
  return (
    <>
      <PageHeader title={tr("Department directory", "विभाग निर्देशिका")} intro={tr("Only contacts printed on official pages are listed, each with its source. A department with no verified contact shows none: we do not fill the gap.", "केवल आधिकारिक पृष्ठों पर छपे संपर्क सूचीबद्ध हैं, हर एक के स्रोत सहित। जिस विभाग का सत्यापित संपर्क नहीं है, वहाँ कोई संपर्क नहीं दिखता: हम खाली जगह नहीं भरते।")} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={tr("Search by name", "नाम से खोजें")}><Input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label={tr("State", "राज्य")}><Select value={st} onChange={(e) => setSt(e.target.value)}><option value="">{tr("All", "सभी")}</option>{STATES.map((s) => <option key={s.code} value={s.code}>{t(s.name)}</option>)}</Select></Field>
        <Field label={tr("District", "ज़िला")}><Select value={dist} onChange={(e) => setDist(e.target.value)}><option value="">{tr("All", "सभी")}</option>{districts.map((d) => <option key={d}>{d}</option>)}</Select></Field>
        <Field label={tr("Level", "स्तर")}><Select value={lvl} onChange={(e) => setLvl(e.target.value)}><option value="">{tr("All", "सभी")}</option><option value="central">{tr("Central", "केंद्रीय")}</option><option value="state">{tr("State", "राज्य")}</option><option value="district">{tr("District", "ज़िला")}</option><option value="local">{tr("Local body", "स्थानीय निकाय")}</option></Select></Field>
      </div>
      <p className="mt-4 text-sm text-muted" role="status">{tr(`${list.length} of ${DEPARTMENTS.length} departments`, `${DEPARTMENTS.length} में से ${list.length} विभाग`)}</p>
      {list.length === 0 ? <Empty title={tr("No department matches", "कोई विभाग नहीं मिला")}>{tr("Try clearing a filter. District-level offices are added only when an official page lists them.", "कोई फ़िल्टर हटाकर देखें। ज़िला कार्यालय तभी जुड़ते हैं जब आधिकारिक पृष्ठ उन्हें सूचीबद्ध करे।")}</Empty> : (
        <ul className="mt-3 grid gap-4 lg:grid-cols-2">
          {list.map((d) => (
            <li key={d.id}><Panel className="h-full">
              <div className="flex flex-wrap gap-2"><VerifBadge v={d.verification} /></div>
              <h2 className="mt-3 text-lg font-extrabold text-navy"><T v={d.name} /></h2>
              <p className="text-sm text-muted">{d.district ? `${d.district}, ` : ""}{d.state === "IN" ? tr("India", "भारत") : tr("Uttar Pradesh", "उत्तर प्रदेश")}</p>
              {d.about && <p className="mt-2 text-[15px]"><T v={d.about} /></p>}
              {d.website && <p className="mt-2"><a className="inline-flex items-center gap-1.5 font-bold text-royal-deep underline" href={d.website} target="_blank" rel="noopener noreferrer">{d.website.replace(/^https?:\/\//, "")}<ExternalLink className="size-3.5" aria-hidden /></a></p>}
              {d.contacts.length > 0 ? <ul className="mt-3 space-y-1">{d.contacts.map((c) => <li key={c.value + c.kind} className="flex items-center gap-2 text-[15px]"><Phone className="size-4 text-royal" aria-hidden /><T v={c.label} />: <a className="num font-bold underline" href={c.kind === "email" ? `mailto:${c.value}` : `tel:${c.value.replace(/[^\d+]/g, "")}`}>{c.value}</a></li>)}</ul> : <p className="mt-3 text-sm text-muted">{tr("No verified phone or email. Use the website.", "सत्यापित फ़ोन या ईमेल नहीं। वेबसाइट देखें।")}</p>}
              <Sources ids={[...d.sources, ...d.contacts.flatMap((c) => c.src)]} />
            </Panel></li>
          ))}
        </ul>
      )}
    </>
  );
}
