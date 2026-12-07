// Copies the PDF.js worker and the report fonts into /public so they are served from our own origin (CSP: no third-party hosts).
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
mkdirSync("public/fonts", { recursive: true });
copyFileSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "public/pdf.worker.min.mjs");
for (const [src, dst] of [
  ["node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff", "plex-sans-400.woff"],
  ["node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff", "plex-sans-600.woff"],
]) if (existsSync(src)) copyFileSync(src, `public/fonts/${dst}`);
console.log("assets copied");
