// MedlinePlus Health Topics web service (U.S. National Library of Medicine) — consumer-level, reviewed summaries.
import { stripTags, upstreamText } from "../core";

export const MEDLINEPLUS_SOURCE = { name: "MedlinePlus (U.S. National Library of Medicine)", url: "https://medlineplus.gov/about/developers/webservices/" };

export interface MedlinePlusTopic {
  title: string;
  url: string;
  organization?: string;
  sections: { heading: string; kind: "overview" | "causes" | "risk" | "symptoms" | "diagnosis" | "treatment" | "prevention" | "other"; text: string }[];
  snippet?: string;
}

function decodeEntities(s: string) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

function classify(heading: string): MedlinePlusTopic["sections"][number]["kind"] {
  const h = heading.toLowerCase();
  if (/what (is|are)\b/.test(h) && !/symptom|cause|risk|treat|prevent|diagnos/.test(h)) return "overview";
  if (/risk|more likely|who is at|who gets/.test(h)) return "risk";
  if (/cause/.test(h)) return "causes";
  if (/symptom|signs/.test(h)) return "symptoms";
  if (/diagnos/.test(h)) return "diagnosis";
  if (/treat/.test(h)) return "treatment";
  if (/prevent/.test(h)) return "prevention";
  return "other";
}

/** Split a MedlinePlus FullSummary (HTML with question headings) into labelled sections. */
export function parseFullSummary(html: string): MedlinePlusTopic["sections"] {
  const cleaned = decodeEntities(html).replace(/<span class="qt\d">(.*?)<\/span>/g, "$1");
  // Headings appear as bare text ending in "?" immediately before a <p> or <ul>.
  const tokens = cleaned.split(/(?<=^|<\/p>|<\/ul>|<\/ol>)\s*([^<>]{3,160}\?)\s*(?=<p>|<ul>|<ol>)/);
  const sections: MedlinePlusTopic["sections"] = [];
  let pending = "Overview";
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t || !t.trim()) continue;
    if (i % 2 === 1) {
      pending = t.trim();
      continue;
    }
    const text = stripTags(t.replace(/<li>/g, " • ").replace(/<\/p>/g, "\n"));
    if (text) sections.push({ heading: pending, kind: classify(pending), text });
  }
  return sections;
}

export function parseHealthTopics(xml: string): MedlinePlusTopic[] {
  const docs = [...xml.matchAll(/<document[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g)];
  return docs.map((m) => {
    const body = m[2];
    const field = (name: string) => {
      const r = body.match(new RegExp(`<content name="${name}">([\\s\\S]*?)</content>`));
      return r ? r[1] : "";
    };
    const title = stripTags(decodeEntities(field("title")));
    const full = field("FullSummary");
    return {
      title,
      url: m[1],
      organization: stripTags(decodeEntities(field("organizationName"))) || undefined,
      sections: full ? parseFullSummary(full) : [],
      snippet: stripTags(decodeEntities(field("snippet"))) || undefined,
    };
  });
}

export async function medlinePlusTopic(term: string): Promise<MedlinePlusTopic | null> {
  const xml = await upstreamText(`https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&term=${encodeURIComponent(term)}&retmax=3`, {
    source: "MedlinePlus",
    timeoutMs: 12000,
  });
  const topics = parseHealthTopics(xml ?? "");
  if (!topics.length) return null;
  const lower = term.toLowerCase();
  // Only accept a topic whose title actually matches the disease name — avoids attaching an unrelated page.
  const exact = topics.find((t) => t.title.toLowerCase() === lower) ?? topics.find((t) => t.title.toLowerCase().includes(lower) || lower.includes(t.title.toLowerCase()));
  return exact ?? null;
}
