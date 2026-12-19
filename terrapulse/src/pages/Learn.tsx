import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CapIcon } from "../components/student/StudentPanel";
import { PageHeader, Section } from "../components/ui";
import { GLOSSARY } from "../lib/glossary";
import { useStudent } from "../lib/student";

const PATH = [
  { to: "/climate", en: ["Is Earth getting warmer?", "Global temperature since 1880, from NASA and NOAA."], hi: ["क्या पृथ्वी गर्म हो रही है?", "1880 से वैश्विक तापमान, NASA और NOAA से।"] },
  { to: "/atmosphere", en: ["What is in our air?", "Carbon dioxide and methane, measured every month."], hi: ["हमारी हवा में क्या है?", "कार्बन डाइऑक्साइड और मीथेन, हर महीने मापे गए।"] },
  { to: "/oceans", en: ["What is happening to the oceans?", "Sea temperature, sea level and Arctic sea ice."], hi: ["समुद्रों में क्या हो रहा है?", "समुद्र का तापमान, समुद्र स्तर और आर्कटिक की बर्फ़।"] },
  { to: "/forests", en: ["How are forests changing?", "Forest area and tree cover loss around the world."], hi: ["जंगल कैसे बदल रहे हैं?", "दुनिया भर में जंगल का क्षेत्र और पेड़ों की कमी।"] },
  { to: "/space", en: ["What is happening in space?", "Asteroids, space weather and the satellites watching Earth."], hi: ["अंतरिक्ष में क्या हो रहा है?", "क्षुद्रग्रह, अंतरिक्ष मौसम और पृथ्वी पर नज़र रखने वाले उपग्रह।"] },
];

export default function Learn() {
  const { on, setOn, lang, setLang } = useStudent();
  const [q, setQ] = useState("");
  const terms = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...GLOSSARY].sort((a, b) => a.term.en.localeCompare(b.term.en))
      .filter(g => !s || g.term.en.toLowerCase().includes(s) || g.term.hi.includes(q.trim()) || g.def[lang].toLowerCase().includes(s));
  }, [q, lang]);
  const hi = lang === "hi";

  return (
    <div lang={lang}>
      <PageHeader eyebrow={hi ? "विद्यार्थियों के लिए" : "For students"} title={hi ? <>असली डेटा, <span className="italic text-lime">आसान भाषा</span></> : <>Real data, <span className="italic text-lime">simple words</span></>}
        intro={hi
          ? "स्टूडेंट मोड चालू करें और TerraPulse का हर चार्ट आसान हिंदी या अंग्रेज़ी में समझाया जाएगा, कठिन शब्दों का मतलब एक टैप पर मिलेगा, और हर चार्ट के बाद एक छोटा क्विज़ होगा।"
          : "Turn on Student Mode and every chart on TerraPulse is explained in simple English or Hindi, hard words are explained with one tap, and each chart ends with a short quiz."}>
        <div className="flex flex-wrap items-center gap-3">
          <button className={on ? "btn" : "btn-primary"} onClick={() => setOn(!on)}><CapIcon /> {on ? (hi ? "स्टूडेंट मोड चालू है ✓" : "Student Mode is on ✓") : "Turn on Student Mode"}</button>
          <div role="radiogroup" aria-label="Language / भाषा" className="inline-flex rounded-full border border-line bg-charcoal p-1">
            {(["en", "hi"] as const).map(l => (
              <button key={l} role="radio" aria-checked={lang === l} onClick={() => { setLang(l); setOn(true); }}
                className={`rounded-full px-4 py-1.5 text-sm transition ${lang === l ? "bg-lime text-void" : "text-ink-2 hover:text-ink"}`}>{l === "en" ? "English" : "हिंदी"}</button>
            ))}
          </div>
        </div>
      </PageHeader>

      <Section kicker={hi ? "यहाँ से शुरू करें" : "Start here"} title={hi ? "पाँच सवाल, पाँच चार्ट" : "Five questions, five pages"}>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PATH.map((p, i) => (
            <li key={p.to}>
              <Link to={p.to} onClick={() => setOn(true)} className="card group block h-full p-5 transition hover:-translate-y-0.5 hover:border-lime/40">
                <span className="font-mono text-[11px] text-lime">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 font-display text-2xl leading-tight text-ink">{(hi ? p.hi : p.en)[0]}</h3>
                <p className="mt-2 text-sm text-mute">{(hi ? p.hi : p.en)[1]}</p>
              </Link>
            </li>
          ))}
        </ol>
      </Section>

      <Section kicker={hi ? "यह कैसे काम करता है" : "How it works"} title={hi ? "हर चार्ट के नीचे तीन चीज़ें" : "Three things under every chart"}>
        <div className="grid gap-3 md:grid-cols-3">
          {(hi
            ? [["आसान व्याख्या", "यह चार्ट क्या दिखाता है, इसका मतलब क्या है, और रोज़ की ज़िंदगी से एक तुलना। AI सिर्फ़ चार्ट की अपनी संख्याएँ इस्तेमाल करता है, और हर संख्या डेटा से जाँची जाती है।"],
              ["शब्दकोश", "बिंदीदार शब्दों (जैसे विसंगति, ppm, रुझान) पर टैप करें और उनका आसान मतलब देखें।"],
              ["क्विज़", "तीन सवाल जो उसी चार्ट की संख्याओं से बनते हैं, इसलिए सही जवाब हमेशा डेटा से मेल खाता है।"]]
            : [["A simple explanation", "What the chart shows, what it means, and an everyday comparison. The AI only uses the chart's own numbers, and every number is checked against the data before it is shown."],
              ["A glossary", "Tap dotted words such as anomaly, ppm or trend to see a short, plain meaning."],
              ["A quiz", "Three questions built from the same chart's numbers, so the right answer always matches the data."]]
          ).map(([h, b]) => (
            <div key={h} className="card card-pad"><h3 className="font-display text-2xl text-lime">{h}</h3><p className="mt-2 text-sm leading-relaxed text-ink-2">{b}</p></div>
          ))}
        </div>
      </Section>

      <Section kicker={hi ? "शब्दकोश" : "Glossary"} title={hi ? "विज्ञान के शब्द, आसान भाषा में" : "Science words, in plain language"}
        aside={<input className="field w-64" placeholder={hi ? "शब्द खोजें…" : "Search a word…"} value={q} onChange={e => setQ(e.target.value)} aria-label="Search the glossary" />}>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {terms.map(g => (
            <div key={g.id} className="card p-4">
              <dt className="text-sm font-medium text-lime">{g.term[lang]}{lang === "hi" && <span className="ml-2 text-xs text-mute">{g.term.en}</span>}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-ink-2">{g.def[lang]}</dd>
            </div>
          ))}
          {!terms.length && <p className="text-sm text-mute">{hi ? "कोई शब्द नहीं मिला।" : "No matching words."}</p>}
        </dl>
      </Section>
    </div>
  );
}
