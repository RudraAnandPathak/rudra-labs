/** Paper intelligence from the text that is actually available (abstract and metadata). Everything returned is either a
 * verbatim sentence of the abstract, or a label derived from explicit word lists. Nothing is generated or paraphrased. */
import { sentences } from "./text";

export type SectionKey = "question" | "objectives" | "methodology" | "dataset" | "findings" | "limitations" | "future";
export const SECTION_LABELS: Record<SectionKey, string> = {
  question: "Research question", objectives: "Research objectives", methodology: "Methodology",
  dataset: "Dataset or experimental material", findings: "Main findings", limitations: "Limitations", future: "Future research directions",
};
export const SECTION_ORDER: SectionKey[] = ["question", "objectives", "methodology", "dataset", "findings", "limitations", "future"];

export interface Extract { sentence: string; basis: "labelled" | "wording"; cues: string[] }
export interface SectionResult { key: SectionKey; label: string; available: boolean; extracts: Extract[]; note: string }
export interface Analysis {
  sections: SectionResult[]; structured: boolean; sentenceCount: number; textBasis: "abstract" | "none";
  methods: string[]; sampleSizes: { value: number; unit: string; sentence: string }[]; evidence: EvidenceSignals;
}
export interface EvidenceSignals {
  kind: "review" | "preprint" | "primary study" | "unknown"; hedges: string[]; strong: string[];
  statement: string; caveats: string[];
}

const CUES: Record<SectionKey, RegExp[]> = {
  question: [/\bwhether\b/i, /\bhow (?:does|do|can|might|much|well|to)\b/i, /\bwhy\b/i, /\bto what extent\b/i, /\?\s*$/, /\b(?:remains?|is|are) (?:unclear|unknown|poorly understood|debated|controversial|open)\b/i, /\bresearch question\b/i, /\bproblem of\b/i, /\bchallenge\b/i, /\bgap\b/i],
  objectives: [/\b(?:we|this (?:paper|study|work|article|review)) (?:aim|aims|aimed|seek|seeks|sought)\b/i, /\baims? (?:to|at)\b/i, /\bobjectives?\b/i, /\bpurpose\b/i, /\bgoal\b/i, /\bwe (?:propose|present|introduce|investigate|study|examine|explore|develop|review|analy[sz]e|evaluate|assess|address)\b/i, /\bthis (?:paper|study|work|article|review|report) (?:proposes?|presents?|introduces?|investigates?|examines?|explores?|reviews?|describes?|evaluates?|assesses?)\b/i, /\bhere,? we\b/i],
  methodology: [/\bwe (?:use|used|apply|applied|employ|employed|conduct|conducted|perform|performed|build|built|train|trained|construct|constructed|simulate|simulated|measure|measured|synthesi[sz]ed|sequenced|collected|analy[sz]ed)\b/i, /\busing\b/i, /\bmethods?\b/i, /\bapproach\b/i, /\bbased on\b/i, /\balgorithms?\b/i, /\bsimulations?\b/i, /\bexperiments?\b/i, /\brandomi[sz]ed\b/i, /\btrial\b/i, /\bsurvey\b/i, /\bframework\b/i, /\btechnique\b/i, /\bmeta-analysis\b/i, /\bsystematic review\b/i, /\bmodel(?:l?ing|s)?\b/i, /\bregression\b/i, /\bspectroscop/i, /\bsequencing\b/i],
  dataset: [/\bdata ?sets?\b/i, /\bdata (?:from|of|on)\b/i, /\bsamples?\b/i, /\bparticipants?\b/i, /\bpatients?\b/i, /\bcohorts?\b/i, /\bcorpus\b/i, /\bbenchmarks?\b/i, /\b[nN] ?= ?\d/, /\bspecimens?\b/i, /\bobservations?\b/i, /\bimages?\b/i, /\bgenomes?\b/i, /\bcatalog(?:ue)?\b/i, /\bsubjects\b/i, /\bregistry\b/i, /\bbiobank\b/i],
  findings: [/\bwe (?:find|found|show|showed|demonstrate|demonstrated|observe|observed|report|reported|identify|identified|obtain|obtained|achieve|achieved|conclude|concluded|reveal|revealed)\b/i, /\bresults? (?:show|showed|indicate|indicated|suggest|suggested|demonstrate|reveal|revealed|confirm)\b/i, /\b(?:shows?|showed|demonstrates?|reveals?|revealed|indicates?|indicated) that\b/i, /\bfound that\b/i, /\boutperform/i, /\bsignificantly\b/i, /\bachiev(?:es|ed|ing)\b/i, /\bimprov(?:es|ed|ement)\b/i, /\bconclusions?\b/i, /\bresults?\b/i, /\bidentified\b/i, /\bassociated with\b/i, /\bincreas(?:e|ed|es)\b/i, /\breduc(?:e|ed|es|tion)\b/i],
  limitations: [/\blimitations?\b/i, /\blimited (?:by|to|in)\b/i, /\bcaveats?\b/i, /\bshould be interpreted\b/i, /\bcannot\b/i, /\bnot (?:been )?(?:able|possible|yet)\b/i, /\bsmall (?:sample|number)\b/i, /\bheterogeneity\b/i, /\bbias(?:es)?\b/i, /\bremain(?:s)? (?:uncertain|unclear|limited)\b/i, /\bhowever\b/i, /\bconfounding\b/i, /\bgeneralis?ab/i, /\bonly (?:applies|valid|holds)\b/i, /\brestricted to\b/i, /\black(?:s|ing)? of\b/i],
  future: [/\bfuture (?:work|research|studies|study|directions?)\b/i, /\bfurther (?:research|studies|study|work|investigation|validation)\b/i, /\bremains? to be\b/i, /\bnext steps?\b/i, /\bopen (?:questions?|problems?|challenges?)\b/i, /\bwarrants?\b/i, /\bcould be extended\b/i, /\bwill (?:enable|help|allow)\b/i, /\bopens? (?:the way|new)\b/i, /\bshould (?:be|focus)\b/i, /\bneeded\b/i],
};
const MIN_SCORE: Record<SectionKey, number> = { question: 1, objectives: 1, methodology: 1, dataset: 1, findings: 1, limitations: 1, future: 1 };
const HEADING_MAP: [RegExp, SectionKey][] = [
  [/^(?:background|introduction|context|rationale)$/i, "question"], [/^(?:objectives?|aims?|purpose|goals?)$/i, "objectives"],
  [/^(?:methods?|methodology|design|approach|study design|materials and methods|data sources?|procedures?)$/i, "methodology"],
  [/^(?:setting|participants|data|datasets?|materials|samples?|population|subjects|patients)$/i, "dataset"],
  [/^(?:results?|findings|main outcomes?|outcomes?|measurements)$/i, "findings"], [/^(?:conclusions?|interpretation|discussion|significance)$/i, "findings"],
  [/^(?:limitations?)$/i, "limitations"], [/^(?:future (?:work|research|directions?)|implications)$/i, "future"],
];
const NOT_STATED: Record<SectionKey, string> = {
  question: "No research question is stated in the available abstract.", objectives: "No objective is stated in the available abstract.",
  methodology: "No methodology is described in the available abstract.", dataset: "No dataset or experimental material is named in the available abstract.",
  findings: "No findings are stated in the available abstract.", limitations: "The abstract does not state limitations. Check the full text.",
  future: "The abstract does not state future research directions.",
};

/** Split a structured abstract ("BACKGROUND: … METHODS: …") into labelled blocks. */
export function structuredBlocks(text: string): { heading: string; text: string }[] | null {
  const re = /(?:^|\s)([A-Z][A-Za-z ]{2,28}):\s+(?=[A-Z0-9(])/g;
  const marks: { h: string; at: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) if (HEADING_MAP.some(([r]) => r.test(m![1].trim()))) marks.push({ h: m[1].trim(), at: m.index + (m[0].startsWith(" ") ? 1 : 0), end: m.index + m[0].length });
  if (marks.length < 2) return null;
  return marks.map((k, i) => ({ heading: k.h, text: text.slice(k.end, i + 1 < marks.length ? marks[i + 1].at : undefined).trim() }));
}

export function analyzeAbstract(abstract: string, meta: { type?: string; venue?: string; source?: string } = {}): Analysis {
  const text = (abstract ?? "").trim();
  const empty: Analysis = {
    sections: SECTION_ORDER.map(key => ({ key, label: SECTION_LABELS[key], available: false, extracts: [], note: "No abstract is available for this record." })),
    structured: false, sentenceCount: 0, textBasis: "none", methods: [], sampleSizes: [], evidence: evidenceSignals("", meta),
  };
  if (text.length < 40) return empty;
  const blocks = structuredBlocks(text);
  const by: Record<SectionKey, Extract[]> = { question: [], objectives: [], methodology: [], dataset: [], findings: [], limitations: [], future: [] };
  let count = 0;
  if (blocks) {
    for (const b of blocks) {
      const key = HEADING_MAP.find(([r]) => r.test(b.heading))![1];
      for (const s of sentences(b.text)) { by[key].push({ sentence: s, basis: "labelled", cues: [b.heading] }); count++; }
    }
  } else {
    const ss = sentences(text); count = ss.length;
    ss.forEach((s, idx) => {
      const pos = ss.length > 1 ? idx / (ss.length - 1) : 0.5;
      let best: SectionKey | null = null, bestScore = 0, bestCues: string[] = [];
      for (const key of SECTION_ORDER) {
        const cues = CUES[key].map(r => r.exec(s)?.[0]).filter((x): x is string => !!x);
        let score = cues.length;
        if (!score) continue;
        // position prior: abstracts open with context and aims and close with findings and outlook
        if ((key === "question" || key === "objectives") && pos <= 0.4) score += 0.6;
        if (key === "findings" && pos >= 0.5) score += 0.6;
        if (key === "future" && pos >= 0.6) score += 0.4;
        if (key === "methodology" && pos > 0.15 && pos < 0.75) score += 0.3;
        if (score > bestScore && score >= MIN_SCORE[key]) { best = key; bestScore = score; bestCues = cues; }
      }
      if (best) by[best].push({ sentence: s, basis: "wording", cues: bestCues.slice(0, 3) });
    });
  }
  const sections = SECTION_ORDER.map(key => ({ key, label: SECTION_LABELS[key], available: by[key].length > 0, extracts: by[key].slice(0, 4), note: by[key].length ? (blocks ? "Taken from sections labelled in the abstract." : "Sentences chosen by wording; only the abstract was available, not the full text.") : NOT_STATED[key] }));
  return { sections, structured: !!blocks, sentenceCount: count, textBasis: "abstract", methods: methodCategories(text), sampleSizes: sampleSizes(text), evidence: evidenceSignals(text, meta) };
}

const METHOD_LEX: [string, RegExp][] = [
  ["Randomised trial", /\brandomi[sz]ed\b|\bplacebo\b|\bRCT\b/i], ["Meta-analysis / systematic review", /\bmeta-analys[ie]s\b|\bsystematic review\b/i],
  ["Observational or cohort study", /\bcohort\b|\bcase-control\b|\bcross-sectional\b|\bobservational\b|\bretrospective\b|\bprospective\b/i],
  ["Survey or questionnaire", /\bsurveys?\b|\bquestionnaires?\b|\binterviews?\b/i],
  ["Simulation or numerical modelling", /\bsimulat(?:ion|ions|ed|e)\b|\bnumerical (?:model|method|experiment)|\bmonte carlo\b|\bfinite[- ]element\b|\bclimate models?\b/i],
  ["Machine learning / deep learning", /\bmachine learning\b|\bdeep learning\b|\bneural networks?\b|\btransformers?\b|\bconvolutional\b|\bclassifier\b|\blanguage models?\b|\breinforcement learning\b/i],
  ["Theoretical or analytical derivation", /\btheor(?:y|etical)\b|\banalytic(?:al)?\b|\bwe prove\b|\btheorem\b|\bderiv(?:e|ed|ation)\b/i],
  ["Laboratory experiment", /\bexperiments?\b|\bin vitro\b|\bin vivo\b|\bassay\b|\bspectroscop|\bsynthesi[sz]|\bmicroscop|\bmeasurements?\b/i],
  ["Genomic or omics analysis", /\bsequencing\b|\bgenom(?:e|ic|es)\b|\btranscriptom|\bproteom|\bGWAS\b|\bsingle-cell\b|\bRNA-seq\b/i],
  ["Field or remote observation", /\bobservations? (?:of|from|with)\b|\btelescope\b|\bsatellite\b|\bremote sensing\b|\bfield (?:study|work|measurements)\b|\bsurvey data\b|\bcatalog(?:ue)?\b/i],
  ["Review or synthesis of literature", /\breview\b|\bstate of the art\b|\boverview\b|\bperspective\b/i],
  ["Benchmark comparison", /\bbenchmarks?\b|\boutperform|\bstate-of-the-art\b|\bbaselines?\b/i],
  ["Econometric or statistical modelling", /\bregression\b|\beconometric\b|\binstrumental variable\b|\bpanel data\b|\bbayesian\b|\bstatistical model/i],
];
export function methodCategories(text: string): string[] { return METHOD_LEX.filter(([, r]) => r.test(text)).map(([n]) => n); }

const UNITS = "participants|patients|subjects|individuals|samples|specimens|children|adults|women|men|mice|rats|studies|trials|articles|papers|genomes|cells|galaxies|stars|images|sequences|datasets|countries|households|respondents|observations|events|cases|compounds|models|species|sites|years";
export function sampleSizes(text: string): { value: number; unit: string; sentence: string }[] {
  const out: { value: number; unit: string; sentence: string }[] = [];
  const seen = new Set<string>();
  for (const s of sentences(text)) {
    for (const m of s.matchAll(new RegExp(`\\b(?:n|N)\\s?=\\s?([\\d,]{1,12})(?:\\s?\\(?(${UNITS})\\)?)?`, "g"))) push(m[1], m[2] ?? "n", s);
    for (const m of s.matchAll(new RegExp(`\\b(\\d{1,3}(?:,\\d{3})+|\\d{2,9})\\s+(?:\\w+\\s)?(${UNITS})\\b`, "gi"))) push(m[1], m[2].toLowerCase(), s);
  }
  function push(v: string, unit: string, sentence: string) {
    const value = Number(v.replace(/,/g, "")); if (!Number.isFinite(value) || value < 2) return;
    if (/^(?:19|20)\d{2}$/.test(v) && unit === "years") return;
    const key = `${value}|${unit}`; if (seen.has(key)) return; seen.add(key);
    out.push({ value, unit, sentence });
  }
  return out.slice(0, 6);
}

const HEDGES = ["may", "might", "could", "suggest", "suggests", "potential", "potentially", "preliminary", "propose", "proposes", "proposed", "hypothes", "pilot", "exploratory", "possible", "possibly", "appears", "likely", "tentative", "speculat"];
const STRONG = ["randomized", "randomised", "meta-analysis", "systematic review", "replicat", "large-scale", "multicentre", "multicenter", "pre-registered", "preregistered", "validated", "independent cohort", "confirmed", "consistent with"];
export function evidenceSignals(text: string, meta: { type?: string; venue?: string; source?: string } = {}): EvidenceSignals {
  const lower = text.toLowerCase();
  const hedges = [...new Set(HEDGES.filter(h => new RegExp(`\\b${h}`).test(lower)))];
  const strong = [...new Set(STRONG.filter(h => lower.includes(h)))];
  const isReview = meta.type === "review" || /\b(?:systematic review|meta-analysis|literature review|this review|we review)\b/i.test(text);
  const kind: EvidenceSignals["kind"] = isReview ? "review" : meta.type === "preprint" || meta.source === "arxiv" ? "preprint" : text ? "primary study" : "unknown";
  const caveats = ["Citation counts show attention, not correctness.", "Only the abstract was read; methods and results in the full text may differ in detail."];
  let statement: string;
  if (kind === "review") statement = "A review: it summarises other work. Its statements are interpretations of the literature, not new measurements.";
  else if (kind === "preprint") statement = "A preprint: it may not have been peer reviewed when posted. Treat conclusions as preliminary until a reviewed version is checked.";
  else if (hedges.length > strong.length + 1) statement = "The abstract uses tentative language (" + hedges.slice(0, 4).join(", ") + "). Its conclusions read as preliminary or hypothesis-level.";
  else if (strong.length) statement = "The abstract mentions design features that usually strengthen evidence (" + strong.slice(0, 3).join(", ") + "). This does not make the conclusions established fact.";
  else statement = "The abstract gives no explicit signal of evidence strength. Treat the conclusions as one study's findings.";
  if (kind === "preprint") caveats.unshift("Preprint status is taken from the record's metadata and may be out of date.");
  return { kind, hedges, strong, statement, caveats };
}

/** Polarity of a findings sentence: 'positive' (increase/improvement/effect), 'null' (no effect/negative), or null when unclear. */
export function polarity(sentence: string): "positive" | "null" | null {
  const NUL = /\b(?:no (?:significant(?:ly)?|statistically|clear|evidence|effect|association|difference)|not significant(?:ly)?|did not|does not|failed to|fail to|no association|absence of|lack of|insufficient evidence|ineffective|unable to)\b/gi;
  const nul = NUL.test(sentence);
  // Words inside a null phrase ("no significant difference") must not count as positive wording.
  const rest = sentence.replace(NUL, " ");
  const pos = /\b(?:improv(?:es|ed|ement)|increas(?:es|ed)|enhanc(?:es|ed)|outperform(?:s|ed)?|higher|greater|significant(?:ly)?|effective|accelerat|strong(?:er)? (?:evidence|association)|reduc(?:es|ed)|lower|decreas(?:es|ed))\b/i.test(rest);
  if (nul && !pos) return "null"; if (pos && !nul) return "positive"; return null;
}
