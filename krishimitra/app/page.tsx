"use client";
import Link from "next/link";
import { ArrowRight, Bot, Bug, CalendarDays, CloudSun, Droplets, FlaskConical, Landmark, Leaf, Calculator, IndianRupee, Store, ShieldCheck, Sprout } from "lucide-react";
import { Brand, LangToggle } from "../components/shell";
import { HeroCanvas } from "../components/hero-canvas";
import { CropCards } from "../components/crop-cards";
import { SoilSection } from "../components/soil-section";
import { FarmViz } from "../components/farm-viz";
import { LinkButton } from "../components/ui";
import { useI18n } from "../lib/client/store";

const FEATURES = [
  { href: "/app/crops/", Icon: Leaf, en: "Crop advisor", hi: "फसल सलाहकार", d: ["Which crops suit your season, soil, pH, salinity and water.", "आपके मौसम, मिट्टी, pH, लवणता और पानी के हिसाब से कौन-सी फसलें ठीक हैं।"] },
  { href: "/app/soil/", Icon: FlaskConical, en: "Soil intelligence", hi: "मिट्टी जाँच", d: ["Read your soil report. Missing values stay missing.", "अपनी मिट्टी रिपोर्ट समझें। जो मान नहीं है वह खाली ही रहता है।"] },
  { href: "/app/plant/", Icon: Bug, en: "Plant health", hi: "पौधे का स्वास्थ्य", d: ["Photo-based possible causes, with honest uncertainty.", "फ़ोटो से संभावित कारण, अनिश्चितता के साथ।"] },
  { href: "/app/weather/", Icon: CloudSun, en: "Weather", hi: "मौसम", d: ["Live forecast with source and time, plus farm alerts.", "स्रोत और समय के साथ ताज़ा पूर्वानुमान और खेती की चेतावनियाँ।"] },
  { href: "/app/irrigation/", Icon: Droplets, en: "Irrigation planner", hi: "सिंचाई योजना", d: ["Water need from crop stage and ET0 (FAO-56).", "फसल अवस्था और ET0 (FAO-56) से पानी की ज़रूरत।"] },
  { href: "/app/fertilizer/", Icon: Calculator, en: "Fertiliser calculator", hi: "खाद कैलकुलेटर", d: ["Turns your recommended nutrient dose into bags of product.", "आपकी सिफ़ारिश की गई पोषक मात्रा को खाद की बोरियों में बदलता है।"] },
  { href: "/app/market/", Icon: Store, en: "Market prices", hi: "मंडी भाव", d: ["Mandi prices with date and source on every row.", "हर पंक्ति में तारीख़ और स्रोत के साथ मंडी भाव।"] },
  { href: "/app/schemes/", Icon: Landmark, en: "Government schemes", hi: "सरकारी योजनाएँ", d: ["PM-KISAN, PMFBY, KCC and more, with a quick eligibility check.", "पीएम-किसान, पीएमएफबीवाई, केसीसी और अन्य, पात्रता की त्वरित जाँच के साथ।"] },
  { href: "/app/calendar/", Icon: CalendarDays, en: "Farming calendar", hi: "खेती कैलेंडर", d: ["Dates from your sowing day. Tick tasks off, export to your phone.", "बुवाई के दिन से तारीख़ें। काम पूरे करें, फ़ोन में निर्यात करें।"] },
  { href: "/app/economics/", Icon: IndianRupee, en: "Farm economics", hi: "खेती का हिसाब", d: ["Cost, break-even and margin from your own numbers.", "आपके अपने आँकड़ों से लागत, लाभ-हानि बिंदु और मार्जिन।"] },
  { href: "/app/assistant/", Icon: Bot, en: "AI assistant", hi: "AI सहायक", d: ["Ask in Hindi or English. It will not invent prices or weather.", "हिन्दी या अंग्रेज़ी में पूछें। यह भाव या मौसम अपनी ओर से नहीं बताता।"] },
  { href: "/app/farm/", Icon: Sprout, en: "Farm profile", hi: "खेत प्रोफ़ाइल", d: ["Acres, hectares or bigha, with a clear explanation of each.", "एकड़, हेक्टेयर या बीघा, हर एक की साफ़ व्याख्या के साथ।"] },
];

export default function Landing() {
  const { tr, lang } = useI18n();
  return (
    <>
      <a href="#features" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">{tr("Skip to features", "सुविधाओं पर जाएँ")}</a>
      <header className="dark-surface absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-5 py-4 sm:px-10">
        <Brand />
        <div className="flex items-center gap-3"><LangToggle dark /><Link href="/app/dashboard/" className="hidden min-h-11 items-center rounded-lg border border-white/40 px-4 text-sm font-bold text-white hover:bg-white/10 sm:inline-flex">{tr("Open the app", "ऐप खोलें")}</Link></div>
      </header>

      <section className="dark-surface relative isolate overflow-hidden bg-forest text-white" style={{ minHeight: "min(40rem, 100svh)" }}>
        <HeroCanvas />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-forest via-forest/85 to-transparent sm:via-forest/60" />
        <div className="relative z-10 mx-auto flex min-h-[inherit] max-w-6xl flex-col justify-center px-5 pb-20 pt-32 sm:px-10">
          <p className="mb-4 text-sm font-bold text-leaf">KrishiMitra · Rudra Labs</p>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.1] sm:text-6xl">{tr("Grow Smarter. Farm Better.", "समझदारी से उगाएँ। बेहतर खेती करें।")}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/90">{tr("Your intelligent agricultural companion for better crop decisions, healthier soil and smarter farming.", "बेहतर फसल निर्णयों, स्वस्थ मिट्टी और समझदार खेती के लिए आपका बुद्धिमान कृषि साथी।")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/app/dashboard/" variant="light" className="!px-6">{tr("Explore KrishiMitra", "कृषिमित्र देखें")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
            <a href="#features" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/50 px-6 text-sm font-bold text-white hover:bg-white/10">{tr("Discover Features", "सुविधाएँ जानें")}</a>
          </div>
          <p className="mt-8 max-w-md text-sm text-white/80">{tr("Smarter Farming. Better Decisions. Stronger Futures.", "समझदार खेती। बेहतर निर्णय। मज़बूत भविष्य।")}</p>
        </div>
      </section>

      <main id="main">
        <section id="features" className="mx-auto max-w-6xl scroll-mt-4 px-5 py-16 sm:px-10">
          <h2 className="max-w-2xl text-3xl font-extrabold text-forest">{tr("Tools for each decision on the farm", "खेत के हर निर्णय के लिए औज़ार")}</h2>
          <p className="mt-3 max-w-2xl text-muted">{tr("Every tool says where its numbers come from, shows its assumptions, and tells you when it does not know.", "हर औज़ार बताता है कि उसके आँकड़े कहाँ से आए, अपनी मान्यताएँ दिखाता है, और जहाँ नहीं जानता वहाँ साफ़ कहता है।")}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ href, Icon, en, hi, d }) => (
              <li key={href}>
                <Link href={href} className="group flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-green hover:bg-leaf-wash">
                  <Icon className="size-6 text-green-deep" aria-hidden />
                  <h3 className="mt-3 text-lg font-bold text-forest">{lang === "hi" ? hi : en}</h3>
                  <p className="mt-1 text-sm text-muted">{lang === "hi" ? d[1] : d[0]}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-earth-wash py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-10">
            <h2 className="max-w-2xl text-3xl font-extrabold text-forest">{tr("Crops at a glance", "फसलें एक नज़र में")}</h2>
            <p className="mt-3 max-w-2xl text-muted">{tr("General reference values for the Indo-Gangetic plains. Tilt a card to explore it. Varieties and local conditions differ.", "गंगा के मैदान के लिए सामान्य संदर्भ मान। कार्ड को हिलाकर देखें। किस्में और स्थानीय हालात अलग होते हैं।")}</p>
            <div className="mt-8"><CropCards /></div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-10">
          <h2 className="max-w-2xl text-3xl font-extrabold text-forest">{tr("Understand what is under your crop", "जानें आपकी फसल के नीचे क्या है")}</h2>
          <p className="mb-8 mt-3 max-w-2xl text-muted">{tr("The block is an illustration. When you add a soil report, your measured values appear beside it, labelled as measured.", "यह ब्लॉक केवल चित्र है। मिट्टी रिपोर्ट जोड़ने पर आपके मापे गए मान उसके साथ, “मापा हुआ” लिखकर दिखते हैं।")}</p>
          <SoilSection />
        </section>

        <section className="bg-surface py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-10">
            <h2 className="max-w-2xl text-3xl font-extrabold text-forest">{tr("Your farm, to scale", "आपका खेत, अनुपात में")}</h2>
            <p className="mb-8 mt-3 max-w-2xl text-muted">{tr("Add your plots on the Farm profile and they appear here, sized by the area you enter. Tap a plot for details.", "खेत प्रोफ़ाइल में प्लॉट जोड़ें, वे यहाँ आपके दर्ज क्षेत्रफल के अनुपात में दिखेंगे। विवरण के लिए प्लॉट पर टैप करें।")}</p>
            <FarmViz />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-10">
          <div className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-6">
            <ShieldCheck className="mt-1 size-7 shrink-0 text-green-deep" aria-hidden />
            <div>
              <h2 className="text-2xl font-extrabold text-forest">{tr("Honest by design", "ईमानदारी हमारे ढाँचे में")}</h2>
              <p className="mt-2 max-w-3xl text-[15px] text-ink">{tr("KrishiMitra does not predict yield or income, does not invent prices, weather or scheme amounts, and does not give pesticide doses. AI answers can be wrong and are marked as such. No account is needed: your farm details stay on your device unless you choose to send a photo or report to the AI.", "कृषिमित्र उपज या आय का अनुमान नहीं लगाता, भाव, मौसम या योजनाओं की राशि अपनी ओर से नहीं बनाता, और कीटनाशक की मात्रा नहीं बताता। AI के उत्तर गलत हो सकते हैं और ऐसा लिखा जाता है। खाता नहीं चाहिए: आपके खेत का विवरण आपके डिवाइस पर रहता है, जब तक आप फ़ोटो या रिपोर्ट AI को भेजना न चुनें।")}</p>
              <LinkButton href="/app/settings/" variant="secondary" className="mt-4">{tr("Read the privacy details", "गोपनीयता का विवरण पढ़ें")}</LinkButton>
            </div>
          </div>
        </section>
      </main>
      <footer className="dark-surface bg-forest px-5 py-8 text-sm text-white/80 sm:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><Brand /><p>{tr("Built by Rudra Labs. Guidance only: confirm important decisions with your KVK or agriculture officer.", "रुद्र लैब्स द्वारा निर्मित। केवल मार्गदर्शन: महत्वपूर्ण निर्णय अपने KVK या कृषि अधिकारी से पक्का करें।")}</p></div>
      </footer>
    </>
  );
}
