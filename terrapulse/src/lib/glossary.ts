/** Student glossary: short, plain definitions in English and Hindi.
 *  `match` lists the spellings to look for in text (English, and Hindi where the word is commonly written in Hindi). */
import type { Lang } from "./shared/student";

export interface GlossaryTerm { id: string; term: Record<Lang, string>; match: string[]; def: Record<Lang, string> }

export const GLOSSARY: GlossaryTerm[] = [
  { id: "anomaly", term: { en: "Anomaly", hi: "विसंगति (एनॉमली)" }, match: ["anomaly", "anomalies", "विसंगति"],
    def: { en: "How far a value is above or below a normal average. +1 °C means 1 °C warmer than that average.", hi: "कोई मान सामान्य औसत से कितना ऊपर या नीचे है। +1 °C का मतलब है उस औसत से 1 °C ज़्यादा गर्म।" } },
  { id: "baseline", term: { en: "Baseline", hi: "आधार अवधि (बेसलाइन)" }, match: ["baseline", "बेसलाइन"],
    def: { en: "The period scientists use as 'normal', for example the 1951–1980 average. Changes are measured against it.", hi: "वह समय जिसे वैज्ञानिक 'सामान्य' मानते हैं, जैसे 1951–1980 का औसत। बदलाव इसी से नापा जाता है।" } },
  { id: "ppm", term: { en: "ppm (parts per million)", hi: "ppm (प्रति दस लाख भाग)" }, match: ["ppm", "parts per million"],
    def: { en: "Out of every million molecules of air, how many are this gas. 420 ppm CO₂ means 420 in every million.", hi: "हवा के हर दस लाख अणुओं में से कितने इस गैस के हैं। 420 ppm CO₂ का मतलब हर दस लाख में 420।" } },
  { id: "ppb", term: { en: "ppb (parts per billion)", hi: "ppb (प्रति अरब भाग)" }, match: ["ppb", "parts per billion"],
    def: { en: "Out of every billion molecules of air, how many are this gas. Used for gases that are rarer than CO₂, like methane.", hi: "हवा के हर एक अरब अणुओं में से कितने इस गैस के हैं। मीथेन जैसी कम मात्रा वाली गैसों के लिए।" } },
  { id: "extent", term: { en: "Sea-ice extent", hi: "समुद्री बर्फ़ का फैलाव" }, match: ["extent", "sea ice", "sea-ice", "समुद्री बर्फ़"],
    def: { en: "The area of ocean covered by at least some ice (15% or more), measured from satellites.", hi: "समुद्र का वह क्षेत्र जिस पर कम से कम कुछ (15% या ज़्यादा) बर्फ़ हो, उपग्रहों से मापा गया।" } },
  { id: "trend", term: { en: "Trend", hi: "रुझान (ट्रेंड)" }, match: ["trend", "per decade", "रुझान"],
    def: { en: "The overall direction of a line once you ignore the ups and downs. 'Per decade' means the change every 10 years.", hi: "उतार-चढ़ाव को छोड़कर रेखा की कुल दिशा। 'प्रति दशक' का मतलब हर 10 साल में बदलाव।" } },
  { id: "average", term: { en: "Moving average", hi: "चलता औसत" }, match: ["moving average", "rolling", "smoothed", "चलता औसत"],
    def: { en: "An average over several neighbouring points. It smooths out the wiggles so the long-term change is easier to see.", hi: "आस-पास के कई बिंदुओं का औसत। इससे उतार-चढ़ाव कम दिखते हैं और लंबा बदलाव साफ़ दिखता है।" } },
  { id: "observed", term: { en: "Observed", hi: "प्रेक्षित (मापा गया)" }, match: ["observed", "प्रेक्षित"],
    def: { en: "Measured directly by instruments such as weather stations, buoys or air samples.", hi: "मौसम केंद्र, समुद्री बोया या हवा के नमूनों जैसे उपकरणों से सीधे मापा गया।" } },
  { id: "satest", term: { en: "Satellite estimate", hi: "उपग्रह अनुमान" }, match: ["satellite estimate", "उपग्रह अनुमान"],
    def: { en: "Worked out from what satellite sensors see. Very useful, but an estimate rather than a measurement on the ground.", hi: "उपग्रह के सेंसर जो देखते हैं उससे निकाला गया। बहुत उपयोगी, पर ज़मीन पर किया गया माप नहीं, एक अनुमान।" } },
  { id: "modelled", term: { en: "Modelled", hi: "मॉडल से गणना" }, match: ["modelled", "model"],
    def: { en: "Calculated by a computer model that uses the laws of physics and other measurements.", hi: "भौतिकी के नियमों और दूसरे मापों पर चलने वाले कंप्यूटर मॉडल से गणना किया गया।" } },
  { id: "projection", term: { en: "Projection", hi: "अनुमानित भविष्य (प्रोजेक्शन)" }, match: ["projection", "projected", "scenario"],
    def: { en: "A possible future from a climate model, if the world follows a stated path (a 'scenario'). It is not a forecast of what will happen.", hi: "जलवायु मॉडल से एक संभावित भविष्य, अगर दुनिया एक तय रास्ते ('परिदृश्य') पर चले। यह पक्की भविष्यवाणी नहीं है।" } },
  { id: "ghg", term: { en: "Greenhouse gas", hi: "ग्रीनहाउस गैस" }, match: ["greenhouse gas", "greenhouse gases", "greenhouse", "ग्रीनहाउस"],
    def: { en: "A gas, like CO₂ or methane, that traps heat in the atmosphere, a bit like a blanket around Earth.", hi: "CO₂ या मीथेन जैसी गैस जो वायुमंडल में गर्मी रोकती है, पृथ्वी के चारों ओर कंबल की तरह।" } },
  { id: "co2", term: { en: "CO₂ (carbon dioxide)", hi: "CO₂ (कार्बन डाइऑक्साइड)" }, match: ["CO₂", "CO2", "carbon dioxide", "कार्बन डाइऑक्साइड"],
    def: { en: "The main greenhouse gas added by people, mostly from burning coal, oil and gas.", hi: "मनुष्यों द्वारा बढ़ाई गई मुख्य ग्रीनहाउस गैस, ज़्यादातर कोयला, तेल और गैस जलाने से।" } },
  { id: "methane", term: { en: "Methane", hi: "मीथेन" }, match: ["methane", "CH₄", "मीथेन"],
    def: { en: "A strong greenhouse gas from wetlands, rice fields, cattle, landfills and gas leaks.", hi: "एक तेज़ ग्रीनहाउस गैस, जो दलदल, धान के खेत, मवेशी, कचरा स्थल और गैस रिसाव से आती है।" } },
  { id: "ph", term: { en: "pH and ocean acidification", hi: "pH और समुद्र का अम्लीकरण" }, match: ["pH", "acidification", "अम्लीकरण"],
    def: { en: "pH measures how acidic water is. Lower pH means more acidic. Oceans absorb CO₂, which slowly lowers their pH.", hi: "pH बताता है पानी कितना अम्लीय है। कम pH यानी ज़्यादा अम्लीय। समुद्र CO₂ सोखते हैं, जिससे उनका pH धीरे-धीरे घटता है।" } },
  { id: "pm25", term: { en: "PM2.5", hi: "PM2.5" }, match: ["PM2.5", "PM₂.₅"],
    def: { en: "Tiny particles in the air, smaller than 2.5 micrometres, which can reach deep into the lungs.", hi: "हवा के बहुत छोटे कण, 2.5 माइक्रोमीटर से छोटे, जो फेफड़ों में गहराई तक जा सकते हैं।" } },
  { id: "sealevel", term: { en: "Sea level", hi: "समुद्र का स्तर" }, match: ["sea level", "समुद्र का स्तर", "समुद्र स्तर"],
    def: { en: "The average height of the ocean surface. It rises as ice on land melts and as warmer water expands.", hi: "समुद्र की सतह की औसत ऊँचाई। ज़मीन की बर्फ़ पिघलने और गर्म पानी के फैलने से यह बढ़ता है।" } },
  { id: "kp", term: { en: "Kp index", hi: "Kp सूचकांक" }, match: ["Kp index", "Kp", "Kp सूचकांक"],
    def: { en: "A 0–9 scale of how disturbed Earth's magnetic field is. 5 or more means a geomagnetic storm.", hi: "0–9 का पैमाना जो बताता है पृथ्वी का चुंबकीय क्षेत्र कितना हिला हुआ है। 5 या ज़्यादा यानी भू-चुंबकीय तूफ़ान।" } },
  { id: "geostorm", term: { en: "Geomagnetic storm", hi: "भू-चुंबकीय तूफ़ान" }, match: ["geomagnetic storm", "geomagnetic", "भू-चुंबकीय"],
    def: { en: "A disturbance of Earth's magnetic field caused by bursts from the Sun. It can create auroras and affect satellites and GPS.", hi: "सूर्य से आए विस्फोटों के कारण पृथ्वी के चुंबकीय क्षेत्र में हलचल। इससे ध्रुवीय ज्योति बन सकती है और उपग्रह व GPS प्रभावित हो सकते हैं।" } },
  { id: "solarwind", term: { en: "Solar wind", hi: "सौर पवन" }, match: ["solar wind", "सौर पवन"],
    def: { en: "A constant stream of charged particles flowing out from the Sun into space.", hi: "सूर्य से अंतरिक्ष में लगातार बहने वाले आवेशित कणों की धारा।" } },
  { id: "aurora", term: { en: "Aurora", hi: "ध्रुवीय ज्योति (ऑरोरा)" }, match: ["aurora", "auroras", "ध्रुवीय ज्योति"],
    def: { en: "Glowing lights in the sky near the poles, made when particles from the Sun hit the upper atmosphere.", hi: "ध्रुवों के पास आसमान में चमकती रोशनी, जो सूर्य के कणों के ऊपरी वायुमंडल से टकराने पर बनती है।" } },
  { id: "ld", term: { en: "Lunar distance", hi: "चंद्र दूरी" }, match: ["lunar distance", "lunar distances", "Moon distance", "Moon distances", "चंद्र दूरी"],
    def: { en: "The distance from Earth to the Moon, about 384,400 km. Astronomers use it to compare how close asteroids pass.", hi: "पृथ्वी से चंद्रमा की दूरी, लगभग 3,84,400 किमी। क्षुद्रग्रह कितने पास से गुज़रे, यह तुलना करने के लिए।" } },
  { id: "neo", term: { en: "Near-Earth asteroid", hi: "पृथ्वी के निकट क्षुद्रग्रह" }, match: ["near-Earth", "asteroid", "asteroids", "क्षुद्रग्रह"],
    def: { en: "A rocky object orbiting the Sun whose path brings it fairly close to Earth's orbit.", hi: "सूर्य की परिक्रमा करने वाली चट्टानी वस्तु जिसका रास्ता पृथ्वी की कक्षा के काफ़ी पास आता है।" } },
  { id: "pha", term: { en: "Potentially hazardous", hi: "संभावित ख़तरनाक" }, match: ["potentially hazardous", "संभावित ख़तरनाक"],
    def: { en: "A label for asteroids that are big enough and have orbits close enough to watch carefully. It does not mean one will hit Earth.", hi: "उन क्षुद्रग्रहों का लेबल जो काफ़ी बड़े हैं और जिनकी कक्षा इतनी पास है कि उन पर नज़र रखी जाए। इसका मतलब टकराना नहीं है।" } },
  { id: "orbit", term: { en: "Orbit", hi: "कक्षा" }, match: ["orbit", "orbits", "orbiting", "कक्षा"],
    def: { en: "The curved path an object follows around a planet or star, held by gravity.", hi: "वह घुमावदार रास्ता जिस पर कोई वस्तु गुरुत्वाकर्षण के कारण किसी ग्रह या तारे के चारों ओर घूमती है।" } },
  { id: "groundtrack", term: { en: "Ground track", hi: "ज़मीनी पथ" }, match: ["ground track", "ज़मीनी पथ"],
    def: { en: "The line on the map directly under a satellite as it moves. It shifts west each orbit because Earth turns underneath.", hi: "चलते उपग्रह के ठीक नीचे नक्शे पर बनी रेखा। हर चक्कर में यह पश्चिम खिसकती है क्योंकि पृथ्वी नीचे घूमती है।" } },
  { id: "sensor", term: { en: "MODIS and VIIRS", hi: "MODIS और VIIRS" }, match: ["MODIS", "VIIRS"],
    def: { en: "Cameras on satellites that see heat and light. They spot fires, measure vegetation and track clouds and smoke.", hi: "उपग्रहों पर लगे कैमरे जो गर्मी और रोशनी देखते हैं। ये आग, पेड़-पौधे, बादल और धुआँ पहचानते हैं।" } },
];

export function findTerm(id: string): GlossaryTerm | undefined { return GLOSSARY.find(g => g.id === id); }

function escapeRe(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

/** One regex that finds any glossary spelling. Longer spellings are tried first. */
const ENTRIES = GLOSSARY.flatMap(g => g.match.map(m => ({ m, id: g.id }))).sort((a, b) => b.m.length - a.m.length);
const BY_LOWER = new Map(ENTRIES.map(e => [e.m.toLowerCase(), e.id]));
export const GLOSSARY_RE = new RegExp(ENTRIES.map(e => {
  const ascii = /^[\x00-\x7F]+$/.test(e.m);
  return ascii ? `(?<![A-Za-z])${escapeRe(e.m)}(?![A-Za-z])` : escapeRe(e.m);
}).join("|"), "gi");

export type Segment = { text: string; termId?: string };
/** Split text into plain and glossary segments. Each term is marked only at its first appearance. */
export function segmentText(text: string, used = new Set<string>()): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(GLOSSARY_RE)) {
    const id = BY_LOWER.get(m[0].toLowerCase());
    if (!id || used.has(id) || m.index === undefined) continue;
    // "Kp" and "model" are short: only mark them as whole words already guaranteed by the regex.
    used.add(id);
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], termId: id });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
