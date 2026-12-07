import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildIndex } from "../../src/lib/dataset";
import type { Dataset } from "../../src/lib/types";
export const dataset: Dataset = JSON.parse(readFileSync(join(process.cwd(), "public", "data", "dataset.json"), "utf8"));
export const ix = buildIndex(dataset);
