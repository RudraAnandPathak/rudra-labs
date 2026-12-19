/** Types and student-facing helpers for the Space Observatory page. */
import { shuffle, type Lang, type QuizQuestion } from "./shared/student";

export interface Apod { date: string; title: string; explanation: string; credit: string; media_type: string; image: string | null; page: string; alt: string; source: string; source_url: string }
export interface Asteroid { id: string; name: string; when: string; epoch: number; miss_km: number; miss_ld: number; speed_kms: number; size_min_m: number; size_max_m: number; hazardous: boolean; url: string | null }
export interface AsteroidWeek { period: { start: string; end: string }; count: number; hazardous: number; closest: string; biggest: string; asteroids: Asteroid[]; lunar_distance_km: number; source: string; source_url: string; note: string }
export interface SpaceWeather { kp: { time: string; kp: number }[]; latest: { time: string; kp: number }; latest_g: number; max24: number; max24_g: number; forecast: { date: string; g: number }[]; source: string; source_url: string; note: string }
export interface SatEntry { catnr: number; name: string; role: string; link: string | null; group: "station" | "earth"; omm: Record<string, unknown> }
export interface SatResponse { satellites: SatEntry[]; missing: string[]; source: string; source_url: string; note: string; live?: boolean; kind?: "observed" | "snapshot" }

export const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");
export const fmt1 = (n: number) => (n >= 10 ? Math.round(n).toString() : n.toFixed(1));

export const G_LABEL: Record<number, { en: string; hi: string }> = {
  0: { en: "Quiet", hi: "शांत" }, 1: { en: "G1 minor storm", hi: "G1 हल्का तूफ़ान" }, 2: { en: "G2 moderate storm", hi: "G2 मध्यम तूफ़ान" },
  3: { en: "G3 strong storm", hi: "G3 तेज़ तूफ़ान" }, 4: { en: "G4 severe storm", hi: "G4 गंभीर तूफ़ान" }, 5: { en: "G5 extreme storm", hi: "G5 अत्यधिक तूफ़ान" },
};
export function kpColor(kp: number): string { return kp >= 7 ? "#ef7a5f" : kp >= 5 ? "#e6a050" : kp >= 4 ? "#e6c850" : "#b5df63"; }

/** Simple-words notes, built from the live numbers. */
export function asteroidNote(w: AsteroidWeek, lang: Lang): string {
  const c = w.asteroids.find(a => a.id === w.closest)!;
  const ld = fmt1(c.miss_ld);
  if (lang === "hi") {
    return `इस हफ़्ते ${w.count} क्षुद्रग्रह पृथ्वी के पास से गुज़रेंगे। सबसे पास वाला, ${c.name}, लगभग ${ld} चंद्र दूरी पर से गुज़रेगा, यानी ${c.miss_ld >= 1 ? `चंद्रमा से ${ld} गुना दूर` : "चंद्रमा से भी पास"}। ` +
      `"संभावित ख़तरनाक" सिर्फ़ नज़र रखने की सूची का लेबल है; इसका मतलब टक्कर नहीं है।`;
  }
  return `This week ${w.count} asteroids pass Earth. The closest, ${c.name}, passes about ${ld} lunar distances away, ` +
    `${c.miss_ld >= 1 ? `which is ${ld} times farther than the Moon` : "which is closer than the Moon"}. "Potentially hazardous" is only a watch-list label; it does not mean an impact.`;
}

export function asteroidQuiz(w: AsteroidWeek, lang: Lang): QuizQuestion[] {
  const hi = lang === "hi";
  const sorted = [...w.asteroids].sort((a, b) => a.miss_km - b.miss_km);
  const closest = sorted[0];
  const names = [closest.name, ...sorted.slice(-3).map(a => a.name)].filter((n, i, arr) => arr.indexOf(n) === i).slice(0, 4);
  const q1 = shuffle(names, 0, `ast-q1-${w.period.start}-${lang}`);
  const ldOpts = ["3,84,400 km", "1,000 km", "15 crore km", "36,000 km"];
  const ldOptsEn = ["384,400 km", "1,000 km", "150 million km", "36,000 km"];
  const q2 = shuffle(hi ? ldOpts : ldOptsEn, 0, `ast-q2-${lang}`);
  const hazOpts = hi ? ["नहीं, यह सिर्फ़ नज़र रखने का लेबल है", "हाँ, यह ज़रूर टकराएगा", "हाँ, अगले साल", "इसका मतलब है कि यह धूमकेतु है"]
    : ["No, it is a watch-list label", "Yes, it will definitely hit", "Yes, within a year", "It means the object is a comet"];
  const q3 = shuffle(hazOpts, 0, `ast-q3-${lang}`);
  return [
    { id: "closest", question: hi ? "इस हफ़्ते कौन-सा क्षुद्रग्रह पृथ्वी के सबसे पास से गुज़रेगा?" : "Which asteroid passes closest to Earth this week?", ...q1,
      why: hi ? `${closest.name} लगभग ${fmt1(closest.miss_ld)} चंद्र दूरी पर से गुज़रेगा।` : `${closest.name} passes at about ${fmt1(closest.miss_ld)} lunar distances.` },
    { id: "ld", question: hi ? "1 चंद्र दूरी लगभग कितनी होती है?" : "About how far is 1 lunar distance?", ...q2,
      why: hi ? "पृथ्वी से चंद्रमा की औसत दूरी लगभग 3,84,400 किमी है।" : "The average distance from Earth to the Moon is about 384,400 km." },
    { id: "pha", question: hi ? "क्या 'संभावित ख़तरनाक' क्षुद्रग्रह पृथ्वी से टकराएगा?" : "Does 'potentially hazardous' mean the asteroid will hit Earth?", ...q3,
      why: hi ? "यह लेबल आकार और कक्षा पर आधारित है ताकि वैज्ञानिक उन पर नज़र रखें।" : "The label is based on size and orbit, so scientists keep watching those objects." },
  ];
}

export function weatherNote(sw: SpaceWeather, lang: Lang): string {
  const g = G_LABEL[sw.latest_g][lang];
  const kp = sw.latest.kp.toFixed(2);
  if (lang === "hi") {
    return `सूर्य लगातार सौर पवन नाम के कण छोड़ता है। जब इनका बड़ा झोंका पृथ्वी तक पहुँचता है तो हमारा चुंबकीय क्षेत्र हिलता है। अभी Kp ${kp} है, यानी स्थिति "${g}" है। Kp 5 या ज़्यादा हो तो ध्रुवों के पास ध्रुवीय ज्योति दिख सकती है और GPS व उपग्रहों में गड़बड़ी हो सकती है।`;
  }
  return `The Sun constantly blows out charged particles called the solar wind. When a big gust reaches Earth, it shakes our magnetic field. Right now Kp is ${kp}, which means "${g}". At Kp 5 or more, auroras can appear near the poles and GPS and satellites can be disturbed.`;
}

export const SAT_NOTE: Record<Lang, string> = {
  en: "Satellites are always falling around Earth but moving sideways so fast (about 7.5 km every second) that they keep missing it. That curved path is an orbit. Most of these satellites circle Earth about 14 to 16 times a day, and the line under each one is its ground track. Many of the climate numbers on TerraPulse come from cameras like MODIS and VIIRS on these satellites.",
  hi: "उपग्रह लगातार पृथ्वी की ओर गिरते रहते हैं, पर साइड में इतनी तेज़ी से (लगभग 7.5 किमी हर सेकंड) चलते हैं कि पृथ्वी से टकराते नहीं। यही घुमावदार रास्ता कक्षा है। इनमें से ज़्यादातर उपग्रह दिन में लगभग 14 से 16 बार पृथ्वी का चक्कर लगाते हैं, और हर उपग्रह के नीचे की रेखा उसका ज़मीनी पथ है। TerraPulse के कई जलवायु आँकड़े इन्हीं उपग्रहों के MODIS और VIIRS कैमरों से आते हैं।",
};
