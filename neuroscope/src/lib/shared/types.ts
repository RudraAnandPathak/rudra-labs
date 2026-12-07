/** Data model of the NeuroScope index (written by pipeline/run_build.py, read by the app, the tests and the Functions). */
export interface DisciplineInfo { slug: string; label: string; rule: string }
export interface Manifest {
  version: string; built: string; retrieved: string;
  counts: { works: number; bySource: Record<string, number>; withRefs: number; internalEdges: number; externalFrontier: number; authors: number; institutions: number; vocabulary: number };
  shards: { card: number; detail: number; graph: number; term: number; author: number; inst: number; doi: number };
  disciplines: DisciplineInfo[]; sources: string[]; types: string[]; years: [number, number];
  lsa: { k: number; vocab: number; scaleTerm: number; method: string };
  clusters: number;
}
export interface Card {
  i: number; t: string; a: string[]; n: number; y: number; d: string; v: string; doi: string | null;
  c: number | null; k: number; s: number; ty: number; oa: 0 | 1; sn: string; cl: number;
}
export interface Detail {
  i: number; ab: string; au: [string, string | null, number[]][]; kw: string[]; tp: string[]; cc: [string, number][];
  lic: string | null; url: string | null; oaid: string | null; ids: Record<string, string> | 0; nref: number | null; vn: string;
}
export interface Attrs { year: number[]; disc: number[]; cites: number[]; source: number[]; oa: number[]; type: number[] }
export type PostingTable = Record<string, number[]>; // token -> [df, docId deltas..., weighted tf...]

export interface DataSource {
  json<T>(path: string): Promise<T>;
  bin(path: string): Promise<ArrayBuffer>;
}

export interface Cluster { id: number; discipline: number; size: number; terms: string[]; medianYear: number; recentShare: number }
export interface RefsEntry { r: number[]; x: number; e: string[] }   // in-index refs, external count, external OpenAlex ids
export interface ExternalWork { t: string; y: number | null; d: string | null; c: number | null }
