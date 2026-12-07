"use client";
import Link from "next/link";
import { ArrowRight, Bookmark, ClipboardList, Clock } from "lucide-react";
import { Empty, PageHeader, Panel, Stat } from "../../../components/ui";
import { ServiceCard } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { CATEGORIES, DATASET_VERSION, SERVICES, SERVICE_BY_ID, categoryCounts } from "../../../lib/data";
import { STATUS_LABEL } from "../../../lib/engine/types";

export default function Dashboard() {
  const { tr, t } = useI18n();
  const { state } = useStore();
  const saved = state.saved.map((id) => SERVICE_BY_ID[id]).filter(Boolean);
  const recent = state.recent.map((id) => SERVICE_BY_ID[id]).filter(Boolean).slice(0, 4);
  const open = state.applications.filter((a) => a.status !== "closed" && a.status !== "approved" && a.status !== "rejected");
  const counts = categoryCounts();
  const upcoming = state.applications.flatMap((a) => a.reminders.filter((r) => !r.done).map((r) => ({ ...r, title: a.title }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  return (
    <>
      <PageHeader title={tr("Dashboard", "डैशबोर्ड")} intro={tr("Only what you have saved on this device appears here. Nothing is pre-filled or invented.", "यहाँ केवल वही दिखता है जो आपने इस डिवाइस पर सहेजा है। कुछ भी पहले से भरा या गढ़ा हुआ नहीं है।")} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={tr("Saved services", "सहेजी सेवाएँ")} value={saved.length} />
        <Stat label={tr("Open applications", "खुले आवेदन")} value={open.length} />
        <Stat label={tr("Services in the dataset", "डेटासेट में सेवाएँ")} value={SERVICES.length} sub={tr(`Version ${DATASET_VERSION}`, `संस्करण ${DATASET_VERSION}`)} />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section><h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-navy"><Bookmark className="size-5" aria-hidden />{tr("Saved services", "सहेजी सेवाएँ")}</h2>
          {saved.length ? <ul className="grid gap-3">{saved.map((s) => <li key={s.id}><ServiceCard s={s} /></li>)}</ul> : <Empty title={tr("Nothing saved yet", "अभी कुछ सहेजा नहीं")} action={<Link className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-royal px-4 text-sm font-bold text-white" href="/app/services/">{tr("Find a service", "सेवा खोजें")}<ArrowRight className="size-4" aria-hidden /></Link>}>{tr("Save a service to keep it here.", "किसी सेवा को यहाँ रखने के लिए सहेजें।")}</Empty>}
        </section>
        <div className="space-y-8">
          <section><h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-navy"><ClipboardList className="size-5" aria-hidden />{tr("My applications", "मेरे आवेदन")}</h2>
            {state.applications.length ? <ul className="space-y-2">{state.applications.slice(0, 4).map((a) => <li key={a.id}><Panel className="flex items-center justify-between gap-3 !p-3"><span className="font-semibold">{a.title}</span><span className="text-sm text-muted">{t(STATUS_LABEL[a.status])}</span></Panel></li>)}</ul> : <p className="text-sm text-muted">{tr("None recorded. ", "कोई दर्ज नहीं। ")}<Link className="font-bold text-royal-deep underline" href="/app/tracker/">{tr("Add one", "एक जोड़ें")}</Link></p>}
          </section>
          {upcoming.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-navy"><Clock className="size-5" aria-hidden />{tr("Your reminders", "आपके रिमाइंडर")}</h2><ul className="space-y-1 text-[15px]">{upcoming.map((r) => <li key={r.id}><span className="num font-bold">{r.date}</span> · {r.text} <span className="text-muted">({r.title})</span></li>)}</ul></section>}
          {recent.length > 0 && <section><h2 className="mb-3 text-lg font-extrabold text-navy">{tr("Recently viewed", "हाल में देखी")}</h2><ul className="flex flex-wrap gap-2">{recent.map((s) => <li key={s.id}><Link className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-3 text-sm font-semibold hover:bg-blue-wash" href={`/app/services/${s.id}/`}>{t(s.name)}</Link></li>)}</ul></section>}
          <section><h2 className="mb-3 text-lg font-extrabold text-navy">{tr("Browse by category", "श्रेणी से खोजें")}</h2><ul className="grid grid-cols-2 gap-2">{CATEGORIES.map((c) => <li key={c.id}><Link className="flex min-h-11 items-center justify-between rounded-lg border border-line bg-white px-3 text-sm font-semibold hover:bg-blue-wash" href={`/app/services/?category=${c.id}`}>{t(c.name)}<span className="num text-muted">{counts[c.id] ?? 0}</span></Link></li>)}</ul></section>
        </div>
      </div>
    </>
  );
}
