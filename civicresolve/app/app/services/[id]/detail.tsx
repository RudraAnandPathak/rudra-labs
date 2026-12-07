"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Banknote, Clock, ExternalLink, Phone } from "lucide-react";
import { Badge, Button, LinkButton, Notice, Panel, Section } from "../../../../components/ui";
import { Sources, T, VerifBadge, LinkOut } from "../../../../components/service";
import { useI18n, useStore } from "../../../../lib/client/store";
import { DEPT_BY_ID, SCHEME_BY_ID, SERVICE_BY_ID, serviceSources } from "../../../../lib/data";

export default function Detail({ id }: { id: string }) {
  const { tr, t } = useI18n();
  const { state, dispatch } = useStore();
  const s = SERVICE_BY_ID[id];
  useEffect(() => { if (s) dispatch({ type: "viewed", id: s.id }); }, [s, dispatch]);
  if (!s) return <Notice tone="bad" title={tr("Service not found", "सेवा नहीं मिली")}><Link className="underline" href="/app/services/">{tr("Back to services", "सेवाओं पर वापस")}</Link></Notice>;
  const dept = DEPT_BY_ID[s.departmentId];
  const schemes = Object.values(SCHEME_BY_ID).filter((x) => x.serviceId === s.id);
  const q = `?service=${s.id}`;
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/app/services/" className="font-bold text-royal-deep underline">{tr("All services", "सभी सेवाएँ")}</Link></p>
      <header className="mb-6">
        <div className="flex flex-wrap gap-2"><VerifBadge v={s.verification} /><Badge tone="info">{tr("Read on", "पढ़ा गया")} <span className="num">{s.lastVerified}</span></Badge></div>
        <h1 className="mt-3 text-3xl font-extrabold text-navy">{t(s.name)}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t(s.summary)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <LinkButton href={`/app/eligibility/${q}`}>{tr("Check eligibility", "पात्रता जाँचें")}</LinkButton>
          <LinkButton href={`/app/checklist/${q}`} variant="secondary">{tr("Document checklist", "दस्तावेज़ सूची")}</LinkButton>
          <LinkButton href={`/app/guide/${q}`} variant="secondary">{tr("Step-by-step guide", "चरण-दर-चरण गाइड")}</LinkButton>
          <Button variant="secondary" aria-pressed={state.saved.includes(s.id)} onClick={() => dispatch({ type: "toggleSaved", id: s.id })}>{state.saved.includes(s.id) ? tr("Saved", "सहेजा गया") : tr("Save", "सहेजें")}</Button>
          {s.portalUrl && <a href={s.portalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-bold text-navy hover:bg-blue-wash">{tr("Official portal", "आधिकारिक पोर्टल")}<ExternalLink className="size-4" aria-hidden /></a>}
        </div>
      </header>
      {s.verification !== "verified" && <div className="mb-6"><Notice tone={s.verification === "needs_verification" ? "bad" : "warn"} title={s.verification === "needs_verification" ? tr("We have not verified the details of this service", "हमने इस सेवा के विवरण सत्यापित नहीं किए हैं") : tr("Some details are not stated on the official pages we read", "हमारे पढ़े आधिकारिक पृष्ठों में कुछ विवरण नहीं हैं")}>{tr("We show only what an official page states, and we do not guess the rest. Check the official portal or office before you act.", "हम केवल वही दिखाते हैं जो आधिकारिक पृष्ठ बताता है, बाकी का अनुमान नहीं लगाते। कार्रवाई से पहले आधिकारिक पोर्टल या कार्यालय देखें।")}</Notice></div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Panel><p className="flex items-center gap-2 text-sm font-bold text-muted"><Banknote className="size-4" aria-hidden />{tr("Fee", "शुल्क")}</p><p className="mt-1 text-[15px]">{s.fee ? t(s.fee.text) : tr("Not verified. The official pages we read do not state it.", "सत्यापित नहीं। हमारे पढ़े आधिकारिक पृष्ठ इसे नहीं बताते।")}</p></Panel>
        <Panel><p className="flex items-center gap-2 text-sm font-bold text-muted"><Clock className="size-4" aria-hidden />{tr("Time to issue", "समय-सीमा")}</p><p className="mt-1 text-[15px]">{s.timeline ? t(s.timeline.text) : tr("Not verified. The official pages we read do not state it.", "सत्यापित नहीं। हमारे पढ़े आधिकारिक पृष्ठ इसे नहीं बताते।")}</p></Panel>
      </div>

      <div className="mt-8">
        {s.eligibilityText.length > 0 && <Section title={tr("Eligibility, as stated officially", "पात्रता, जैसा आधिकारिक रूप से बताया गया")}><ul className="list-disc space-y-1.5 pl-5">{s.eligibilityText.map((e, i) => <li key={i}><T v={e.text} /></li>)}</ul></Section>}
        {s.documents.length > 0 && <Section title={tr("Documents", "दस्तावेज़")}><ul className="list-disc space-y-1.5 pl-5">{s.documents.map((d) => <li key={d.id}><T v={d.name} /> <span className="text-sm text-muted">({d.need === "required" ? tr("required", "आवश्यक") : d.need === "optional" ? tr("optional", "वैकल्पिक") : tr("if applicable", "यदि लागू")})</span></li>)}</ul></Section>}
        {s.channels.length > 0 && <Section title={tr("Where to apply", "कहाँ आवेदन करें")}><ul className="space-y-2">{s.channels.map((c, i) => <li key={i}><T v={c.label} />{c.url && <> · <LinkOut href={c.url}>{tr("open", "खोलें")}</LinkOut></>}</li>)}</ul></Section>}
        {s.notes.length > 0 && <Section title={tr("Good to know", "ध्यान रखें")}><ul className="list-disc space-y-1.5 pl-5">{s.notes.map((n, i) => <li key={i}><T v={n.text} /></li>)}</ul></Section>}
        {dept && <Section title={tr("Responsible department", "संबंधित विभाग")}><p className="font-bold"><T v={dept.name} /></p>{dept.website && <p><LinkOut href={dept.website}>{dept.website.replace(/^https?:\/\//, "")}</LinkOut></p>}{dept.contacts.length > 0 && <ul className="mt-2 space-y-1">{dept.contacts.map((c) => <li key={c.value} className="flex items-center gap-2"><Phone className="size-4 text-royal" aria-hidden /><T v={c.label} />: <a className="num font-bold underline" href={`tel:${c.value.replace(/[^\d+]/g, "")}`}>{c.value}</a></li>)}</ul>}</Section>}
        {schemes.length > 0 && <Section title={tr("Related scheme", "संबंधित योजना")}><ul>{schemes.map((x) => <li key={x.id}><Link className="font-bold text-royal-deep underline" href="/app/schemes/">{t(x.name)}</Link></li>)}</ul></Section>}
      </div>
      <Sources ids={serviceSources(s).map((x) => x.id)} />
    </>
  );
}
