import { readFileSync } from "node:fs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";
import { readDocument } from "../../lib/extract/read";
import { analyseDocument } from "../../lib/core/rules";
import type { DocText } from "../../lib/core/types";

export const NOW = new Date("2026-12-02T10:00:00+05:30");
export const fixtureBytes = (name: string) => new Uint8Array(readFileSync(`fixtures/${name}`));
export const deps = { pdfjs: pdfjs as never, docxToText: async (b: Uint8Array) => (await mammoth.extractRawText({ buffer: Buffer.from(b) })).value };
export const load = (name: string): Promise<DocText> => readDocument(name, fixtureBytes(name), deps);
export async function analyseFixture(name: string) { const doc = await load(name); return { doc, a: analyseDocument(doc, name, NOW) }; }
export const WORKS = "works-tender-road-resurfacing.pdf", SUPPLY = "supply-tender-laptops.docx", RFP = "consultancy-rfp-data-platform.txt";
