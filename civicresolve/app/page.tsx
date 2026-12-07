"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Bot, Building2, Bus, Briefcase, ClipboardList, FileBadge, FileCheck2, GraduationCap, HeartPulse, ListChecks, Megaphone, MessageSquareWarning, ScanText, Search, ShieldCheck, Wheat } from "lucide-react";
import { Brand, LangToggle } from "../components/shell";
import { Tilt } from "../components/tilt";
import { useI18n } from "../lib/client/store";
import { useReducedMotionPref, useWebGL, useIsNarrow } from "../lib/client/gfx";
import { CATEGORIES, DATASET_VERSION, DEPARTMENTS, SCHEMES, SERVICES, SOURCES, categoryCounts } from "../lib/data";

const CityScene = dynamic(() => import("../components/three/CityScene"), { ssr: false });
const NetworkScene = dynamic(() => import("../components/three/NetworkScene"), { ssr: false });

const ICONS = { GraduationCap, HeartPulse, Wheat, Briefcase, FileBadge, Building2, MessageSquareWarning, Bus };

const MODULES = [
  { href: "/app/services/", Icon: Search, en: "Service finder", hi: "सेवा खोज", ben: "Describe what you need in your own words, in Hindi or English.", bhi: "अपनी बात हिंदी या अंग्रेज़ी में लिखें।" },
  { href: "/app/eligibility/", Icon: ListChecks, en: "Eligibility checker", hi: "पात्रता जाँच", ben: "Compare your answers with the criteria the official pages state.", bhi: "अपने उत्तरों को आधिकारिक पृष्ठों के मानदंडों से मिलाएँ।" },
  { href: "/app/checklist/", Icon: FileCheck2, en: "Document checklist", hi: "दस्तावेज़ सूची", ben: "Know what to carry. Export it as a PDF.", bhi: "जानें क्या ले जाना है। PDF में सहेजें।" },
  { href: "/app/assistant/", Icon: Bot, en: "AI assistant", hi: "AI सहायक", ben: "Answers drawn only from verified data, with sources.", bhi: "केवल सत्यापित डेटा से उत्तर, स्रोत सहित।" },
  { href: "/app/grievance/", Icon: Megaphone, en: "Grievance assistant", hi: "शिकायत सहायक", ben: "Find the right authority and draft a clear complaint.", bhi: "सही प्राधिकारी खोजें और स्पष्ट शिकायत तैयार करें।" },
  { href: "/app/forms/", Icon: ScanText, en: "Form explainer", hi: "फ़ॉर्म समझें", ben: "Upload a PDF form and get its sections and terms explained.", bhi: "PDF फ़ॉर्म अपलोड करें और उसके भाग व शब्द समझें।" },
];

export default function Landing() {
  const { tr, lang } = useI18n();
  const router = useRouter();
  const gl = useWebGL();
  const reduce = useReducedMotionPref();
  const narrow = useIsNarrow(768);
  const counts = categoryCounts();
  const nodes = CATEGORIES.map((c) => ({ id: c.id, label: c.name[lang], count: counts[c.id] ?? 0 }));
  const go = (id: string) => router.push(`/app/services/?category=${id}`);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">{tr("Skip to content", "सीधे सामग्री पर जाएँ")}</a>
      <header className="dark-surface absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4">
          <Brand />
          <div className="flex items-center gap-2 sm:gap-3">
            <LangToggle dark />
            <Link href="/app/dashboard/" className="hidden min-h-11 items-center rounded-lg border border-white/30 px-4 text-sm font-bold text-white hover:bg-white/10 sm:inline-flex">{tr("Open dashboard", "डैशबोर्ड खोलें")}</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="dark-surface relative isolate overflow-hidden bg-navy text-white">
          <div className="grid-bg absolute inset-0 opacity-60" aria-hidden />
          {gl === "yes" && !narrow && <div className="absolute inset-y-0 right-0 w-full opacity-90 md:w-[62%]"><CityScene reduce={reduce} /></div>}
          {(gl === "no" || narrow) && <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_30%,rgba(84,139,255,.35),transparent),radial-gradient(40%_40%_at_90%_80%,rgba(72,198,217,.25),transparent)]" />}
          <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/80 to-transparent" aria-hidden />
          <div className="relative mx-auto max-w-6xl px-5 pb-24 pt-32 sm:pt-40 lg:pb-32">
            <motion.div initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: "easeOut" }} className="max-w-2xl">
              <p className="text-sm font-bold text-cyan">{tr("CivicResolve by Rudra Labs · Uttar Pradesh first", "रुद्र लैब्स का सिविकरिज़ॉल्व · पहले उत्तर प्रदेश")}</p>
              <h1 className="mt-4 text-4xl font-extrabold sm:text-5xl lg:text-[3.4rem]">{tr("Government Services. Without the Complexity.", "सरकारी सेवाएँ। बिना जटिलता के।")}</h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/85">{tr("Discover services, understand requirements and navigate public procedures through one intelligent platform.", "सेवाएँ खोजें, आवश्यकताएँ समझें और सार्वजनिक प्रक्रियाओं को एक बुद्धिमान प्लेटफ़ॉर्म से पूरा करें।")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/app/services/" className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-electric px-6 text-[15px] font-bold text-navy hover:bg-cyan">{tr("Find a Government Service", "सरकारी सेवा खोजें")}<ArrowRight className="size-4" aria-hidden /></Link>
                <a href="#network" className="inline-flex min-h-12 items-center rounded-lg border border-white/40 px-6 text-[15px] font-bold text-white hover:bg-white/10">{tr("Explore CivicResolve", "सिविकरिज़ॉल्व देखें")}</a>
              </div>
              <p className="mt-8 flex items-start gap-2 text-sm text-white/75"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden />{tr("No sign-up. Nothing is submitted for you. Every fact shows the official page it came from.", "साइन-अप नहीं। आपकी ओर से कुछ जमा नहीं होता। हर जानकारी के साथ आधिकारिक पृष्ठ दिखता है।")}</p>
            </motion.div>
          </div>
        </section>

        <section id="network" className="dark-surface bg-navy-2 text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <div className="relative h-[22rem] overflow-hidden rounded-2xl border border-white/10 bg-navy sm:h-[26rem]">
              {gl === "yes" ? <NetworkScene nodes={nodes} reduce={reduce} onPick={go} /> : <div className="grid h-full place-items-center p-6 text-center text-sm text-white/80">{tr("The 3D network needs WebGL, which is not available here. Use the category list.", "3D नेटवर्क के लिए WebGL चाहिए, जो यहाँ उपलब्ध नहीं है। श्रेणी सूची का उपयोग करें।")}</div>}
            </div>
            <div>
              <h2 className="text-3xl font-extrabold">{tr("Eight categories. One map.", "आठ श्रेणियाँ। एक नक्शा।")}</h2>
              <p className="mt-3 text-white/80">{tr("Counts below are the verified services in our dataset today. They grow as more official pages are checked.", "नीचे की संख्या आज हमारे डेटासेट की सत्यापित सेवाओं की है। अधिक आधिकारिक पृष्ठ जाँचे जाने पर बढ़ेगी।")}</p>
              <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                {CATEGORIES.map((c) => { const I = ICONS[c.icon]; return (
                  <li key={c.id}><Link href={`/app/services/?category=${c.id}`} className="glass flex min-h-14 items-center gap-3 rounded-xl px-3.5 py-2 hover:border-cyan/70">
                    <I className="size-5 shrink-0 text-cyan" aria-hidden /><span className="flex-1 text-[15px] font-bold">{c.name[lang]}</span><span className="num rounded-md bg-white/10 px-2 py-0.5 text-sm font-bold">{counts[c.id] ?? 0}</span>
                  </Link></li>
                ); })}
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="max-w-xl text-3xl font-extrabold text-navy">{tr("Everything you need before you apply", "आवेदन से पहले आपको जो चाहिए")}</h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(({ href, Icon, en, hi, ben, bhi }) => (
              <li key={href}><Tilt className="rounded-2xl border border-line bg-white p-6">
                <Link href={href} className="lift block h-full focus-visible:outline-offset-8">
                  <span className="grid size-11 place-items-center rounded-xl bg-navy text-cyan"><Icon className="size-5" aria-hidden /></span>
                  <h3 className="mt-4 text-lg font-extrabold text-navy">{lang === "hi" ? hi : en}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{lang === "hi" ? bhi : ben}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-royal-deep">{tr("Open", "खोलें")}<ArrowRight className="size-4" aria-hidden /></span>
                </Link>
              </Tilt></li>
            ))}
          </ul>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-extrabold text-navy">{tr("What is in the dataset today", "आज डेटासेट में क्या है")}</h2>
              <dl className="num mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[[SERVICES.length, tr("services", "सेवाएँ")], [SCHEMES.length, tr("schemes", "योजनाएँ")], [DEPARTMENTS.length, tr("departments", "विभाग")], [SOURCES.length, tr("official sources", "आधिकारिक स्रोत")]].map(([n, l]) => (
                  <div key={String(l)} className="rounded-xl bg-mist p-4"><dd className="text-3xl font-extrabold text-navy">{n}</dd><dt className="text-sm text-muted">{l}</dt></div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-muted">{tr(`Dataset version ${DATASET_VERSION}. Official pages were read on the date shown beside each fact.`, `डेटासेट संस्करण ${DATASET_VERSION}। हर जानकारी के साथ दी गई तिथि पर आधिकारिक पृष्ठ पढ़े गए।`)}</p>
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-navy">{tr("What CivicResolve will not do", "सिविकरिज़ॉल्व क्या नहीं करेगा")}</h2>
              <ul className="mt-5 space-y-2.5 text-[15px] text-ink">
                {[
                  tr("Submit an application or complaint for you.", "आपकी ओर से आवेदन या शिकायत जमा करना।"),
                  tr("Guess a fee, deadline, phone number or portal. If we have not verified it, we say so.", "शुल्क, अंतिम तिथि, फ़ोन नंबर या पोर्टल का अनुमान लगाना। सत्यापित न हो तो हम बताते हैं।"),
                  tr("Show live application status. Tracking is what you record yourself.", "आवेदन की लाइव स्थिति दिखाना। ट्रैकिंग वही है जो आप स्वयं दर्ज करें।"),
                  tr("Ask you to register, or keep your answers on a server.", "पंजीकरण माँगना, या आपके उत्तर सर्वर पर रखना।"),
                ].map((t, i) => <li key={i} className="flex gap-2.5"><ClipboardList className="mt-1 size-4 shrink-0 text-royal" aria-hidden />{t}</li>)}
              </ul>
            </div>
          </div>
        </section>
      </main>
      <footer className="dark-surface bg-navy text-white/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm">
          <Brand />
          <p>{tr("A Rudra Labs project. Not a government website. Always confirm on the official portal.", "रुद्र लैब्स की परियोजना। यह सरकारी वेबसाइट नहीं है। हमेशा आधिकारिक पोर्टल पर पुष्टि करें।")}</p>
          <Link href="/app/settings/" className="font-bold underline underline-offset-4">{tr("Privacy and settings", "गोपनीयता और सेटिंग")}</Link>
        </div>
      </footer>
    </>
  );
}
