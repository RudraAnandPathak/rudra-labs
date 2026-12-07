"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search as SearchIcon } from "lucide-react";
import { Button, Empty, Input, Notice, PageHeader } from "../../../components/ui";
import { ServiceCard } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { CATEGORIES, SERVICES, STATES, categoryCounts } from "../../../lib/data";
import { searchServices, suggestions } from "../../../lib/engine/search";
import { summarizeService } from "../../../lib/engine/present";
import { cx } from "../../../components/ui";

function Finder() {
  const { tr, t } = useI18n();
  const { state } = useStore();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [cat, setCat] = useState<string>(sp.get("category") ?? "");
  const [st, setSt] = useState<string>("");
  const counts = categoryCounts();
  const res = useMemo(() => (q.trim() ? searchServices(q, { category: cat || undefined, state: st || undefined, limit: 12 }) : null), [q, cat, st]);
  const browse = useMemo(() => SERVICES.filter((s) => (!cat || s.category === cat) && (!st || s.state === st || (st === "UP" && s.state === "IN"))), [cat, st]);
  void state; void summarizeService;
  return (
    <>
      <PageHeader title={tr("Find a government service", "सरकारी सेवा खोजें")} intro={tr("Say what you need in your own words, in English, Hindi or Hinglish. For example: “income certificate for scholarship” or “बिजली का बिल गलत आया है”.", "अपनी ज़रूरत अपने शब्दों में लिखें, अंग्रेज़ी, हिंदी या हिंग्लिश में। जैसे: “छात्रवृत्ति के लिए आय प्रमाण पत्र” या “बिजली का बिल गलत आया है”।")} />
      <form role="search" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <Input aria-label={tr("Describe the service you need", "बताएँ आपको कौन सी सेवा चाहिए")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("What do you need to do?", "आपको क्या करना है?")} className="pl-10" autoFocus />
        </div>
        <select aria-label={tr("State", "राज्य")} value={st} onChange={(e) => setSt(e.target.value)} className="min-h-11 rounded-lg border border-[#aab3c8] bg-white px-3 text-[15px]">
          <option value="">{tr("All states", "सभी राज्य")}</option>
          {STATES.map((s) => <option key={s.code} value={s.code}>{t(s.name)}</option>)}
        </select>
      </form>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={tr("Category", "श्रेणी")}>
        <Button variant={cat ? "secondary" : "primary"} aria-pressed={!cat} onClick={() => setCat("")}>{tr("All", "सभी")}</Button>
        {CATEGORIES.map((c) => <Button key={c.id} variant={cat === c.id ? "primary" : "secondary"} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{t(c.name)} <span className="num opacity-80">{counts[c.id] ?? 0}</span></Button>)}
      </div>
      <div className="mt-8" aria-live="polite">
        {res ? (
          res.hits.length ? (
            <>
              <p className="mb-3 text-sm text-muted">{tr(`${res.hits.length} matching service(s). Best matches first.`, `${res.hits.length} मिलती सेवाएँ। सबसे अच्छे मिलान पहले।`)}</p>
              <ul className="grid gap-4 md:grid-cols-2">{res.hits.map((h) => <li key={h.service.id}><ServiceCard s={h.service} matched={h.matched} /></li>)}</ul>
              {res.schemes.length > 0 && <p className="mt-6 text-sm"><a className="font-bold text-royal-deep underline" href="/app/schemes/">{tr("Related schemes", "संबंधित योजनाएँ")}</a>: {res.schemes.map((s) => t(s.name)).join(", ")}</p>}
            </>
          ) : (
            <Empty title={tr("No verified service matches yet", "अभी कोई सत्यापित सेवा नहीं मिली")}>{tr("We do not guess. Try different words, pick a category, or use the official national portals.", "हम अनुमान नहीं लगाते। दूसरे शब्द आज़माएँ, श्रेणी चुनें, या आधिकारिक राष्ट्रीय पोर्टल देखें।")}
              {suggestions(q).length > 0 && <span className="mt-3 block text-left"><b>{tr("Nearest services:", "निकटतम सेवाएँ:")}</b> {suggestions(q).map((s) => t(s.name)).join(", ")}</span>}
            </Empty>
          )
        ) : (
          <>
            <Notice title={tr("Uttar Pradesh first", "पहले उत्तर प्रदेश")}>{tr("The dataset covers Uttar Pradesh services and a few central schemes. More states are added as official pages are verified.", "डेटासेट में उत्तर प्रदेश की सेवाएँ और कुछ केंद्रीय योजनाएँ हैं। आधिकारिक पृष्ठ सत्यापित होने पर और राज्य जुड़ेंगे।")}</Notice>
            <ul className={cx("mt-5 grid gap-4 md:grid-cols-2")}>{browse.map((s) => <li key={s.id}><ServiceCard s={s} /></li>)}</ul>
          </>
        )}
      </div>
    </>
  );
}
export default function Page() { return <Suspense fallback={null}><Finder /></Suspense>; }
