// Makes sure public/data exists before dev, test or build.
// The release ZIP ships the data only once, inside dist/data, to keep the download small.
// If public/data is missing, restore it from dist/data. If neither exists, tell the user how to regenerate it.
import { cpSync, existsSync } from "node:fs";

if (existsSync("public/data/manifest.json")) process.exit(0);
if (existsSync("dist/data/manifest.json")) {
  cpSync("dist/data", "public/data", { recursive: true });
  console.log("ensure-data: restored public/data from dist/data");
  process.exit(0);
}
console.error("ensure-data: no data found. Restore the release ZIP's dist/ folder or regenerate the data with `npm run data` (needs Python, see docs/DATA_SOURCES.md).");
process.exit(1);
