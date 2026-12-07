/** Deterministic Hindi support: language detection, digit normalisation and a curated Hindi→English legal keyword map for retrieval. */
export const DEVANAGARI_DIGITS = '०१२३४५६७८९';
export function toAsciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}
export function detectLang(s: string): 'hi' | 'en' {
  const letters = s.replace(/[^\p{L}]/gu, '');
  if (!letters) return 'en';
  const dev = (letters.match(/[ऀ-ॿ]/g) ?? []).length;
  return dev / letters.length > 0.3 ? 'hi' : 'en';
}

// Hindi term (substring match, after NFC) → English retrieval terms. Curated by hand; extend as needed.
export const HI_EN: [string, string][] = [
  ['अनुच्छेद', 'article'], ['संविधान', 'constitution'], ['मौलिक अधिकार', 'fundamental rights'], ['मूल अधिकार', 'fundamental rights'],
  ['अधिकार', 'right rights'], ['समानता', 'equality'], ['स्वतंत्रता', 'freedom liberty'], ['आज़ादी', 'freedom'], ['आजादी', 'freedom'],
  ['जीवन', 'life'], ['व्यक्तिगत स्वतंत्रता', 'personal liberty'], ['गिरफ्तार', 'arrest arrested'], ['गिरफ़्तार', 'arrest arrested'], ['गिरफ्तारी', 'arrest'],
  ['मजिस्ट्रेट', 'magistrate'], ['वकील', 'lawyer legal practitioner'], ['निजता', 'privacy'], ['गोपनीयता', 'privacy'],
  ['शिक्षा', 'education'], ['धर्म', 'religion'], ['धार्मिक', 'religion'], ['अभिव्यक्ति', 'speech expression'], ['बोलने', 'speech'],
  ['शोषण', 'exploitation'], ['बाल मजदूरी', 'child labour'], ['बाल श्रम', 'child labour'], ['छुआछूत', 'untouchability'], ['अस्पृश्यता', 'untouchability'],
  ['संवैधानिक उपचार', 'constitutional remedies'], ['उच्चतम न्यायालय', 'supreme court'], ['सुप्रीम कोर्ट', 'supreme court'], ['उच्च न्यायालय', 'high court'], ['हाई कोर्ट', 'high court'],
  ['याचिका', 'writ petition'], ['बंदी प्रत्यक्षीकरण', 'habeas corpus'], ['राष्ट्रपति', 'president'], ['राज्यपाल', 'governor'], ['प्रधानमंत्री', 'prime minister'],
  ['संसद', 'parliament'], ['लोकसभा', 'lok sabha'], ['राज्यसभा', 'rajya sabha'], ['विधानसभा', 'legislative assembly'], ['संशोधन', 'amendment'],
  ['आपातकाल', 'emergency'], ['नागरिकता', 'citizenship'], ['मतदान', 'vote election'], ['चुनाव', 'election'], ['आरक्षण', 'reservation'],
  ['सूचना का अधिकार', 'right to information rti'], ['आरटीआई', 'rti'], ['कर्तव्य', 'duties'], ['मौलिक कर्तव्य', 'fundamental duties'], ['नीति निदेशक', 'directive principles'],
  ['राजद्रोह', 'sedition'], ['मृत्युदंड', 'death penalty'], ['फांसी', 'death penalty'], ['महिला', 'women'], ['बच्चे', 'children child'], ['बच्चों', 'children child'],
  ['अल्पसंख्यक', 'minorities'], ['भाषा', 'language'], ['संघ', 'union'], ['राज्य', 'state'], ['न्यायालय', 'court'], ['कानून', 'law'], ['निर्णय', 'judgment'], ['मामला', 'case'],
  ['सम्पत्ति', 'property'], ['संपत्ति', 'property'], ['काम का अधिकार', 'work'], ['आवाज़', 'speech'], ['प्रदर्शन', 'assemble assembly'], ['सभा', 'assemble assembly'], ['संघ बनाने', 'association'],
];

/** English search terms for a Hindi question (plus any Latin words/numbers already in it). */
export function hindiToEnglishQuery(q: string): string {
  const s = toAsciiDigits(q.normalize('NFC'));
  const out: string[] = [];
  for (const [hi, en] of HI_EN) if (s.includes(hi)) out.push(en);
  const latin = s.match(/[A-Za-z0-9]+/g) ?? [];
  return [...out, ...latin].join(' ');
}
