import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Corpus } from "../../src/lib/shared/search";
import type { DataSource } from "../../src/lib/shared/types";

/** Serves the released static data from public/data, exactly as the browser would fetch it. */
export const fsSource: DataSource = {
  async json<T>(path: string): Promise<T> { return JSON.parse(readFileSync("public" + path, "utf8")) as T; },
  async bin(path: string) { const b = readFileSync("public" + path); const u = path.endsWith(".gz") ? gunzipSync(b) : b; return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer; },
};
let cached: Promise<Corpus> | null = null;
export const corpus = () => (cached ??= new Corpus(fsSource).init());
