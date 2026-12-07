/**
 * A local stand-in for Google's Gemini REST API, used only for end-to-end tests (no key and no network
 * are needed). It is NOT Gemini: for images it runs real OCR (tesseract) and the repo's own rule-based
 * reader, then answers in the shape the API uses. It lets the tests prove the wiring, the consent gates,
 * the grounding checks and the UI. It cannot show how well real Gemini reads a real bill.
 */
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { heuristicExtract } from "../../lib/extract/heuristic";

const PORT = Number(process.env.STUB_PORT ?? 8790);
const seen: { path: string; key: string | undefined; kind: string }[] = [];

function ocr(b64: string): string {
  const dir = mkdtempSync(join(tmpdir(), "stub-"));
  const f = join(dir, "in.jpg");
  writeFileSync(f, Buffer.from(b64, "base64"));
  return execFileSync("tesseract", [f, "-", "--psm", "6"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

createServer((req, res) => {
  if (req.url === "/__seen") return void res.end(JSON.stringify(seen));
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const reply = (text: string) => res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));
    try {
      const j = JSON.parse(body);
      const system: string = j.systemInstruction?.parts?.[0]?.text ?? "";
      const parts: any[] = j.contents?.[0]?.parts ?? [];
      const texts = parts.filter((p) => p.text).map((p) => p.text as string);
      const image = parts.find((p) => p.inlineData)?.inlineData?.data as string | undefined;
      const kind = system.startsWith("You extract structured data") ? "extract" : system.startsWith("You read tariff") ? "tariff" : "chat";
      seen.push({ path: req.url ?? "", key: req.headers["x-goog-api-key"] as string | undefined, kind });
      if (kind === "extract") {
        const docText = image ? ocr(image) : (texts.find((t) => t.startsWith("DOCUMENT TEXT"))?.replace(/^DOCUMENT TEXT:\n"""\n/, "").replace(/\n"""$/, "") ?? "");
        const { bill } = heuristicExtract(docText);
        const { provenance, id, createdAt, currency, meterDigits, notes, ...rest } = bill as any;
        return reply(JSON.stringify(rest));
      }
      if (kind === "tariff") {
        return reply(JSON.stringify({ name: "Domestic (stand-in)", utility: "electricity", effectiveFrom: "2025-04-01", slabs: [{ fromUnit: 0, toUnit: 100, rate: 4 }, { fromUnit: 100, toUnit: null, rate: 6 }], fixedCharge: { basis: "flat", amount: 100 }, surcharges: [{ name: "Electricity duty", basis: "percent_of_energy_fixed", value: 6, category: "duty" }] }));
      }
      const ctx = texts.find((t) => t.startsWith("CONTEXT")) ?? "";
      const line = ctx.split("\n").find((l) => l.startsWith("VERIFICATION")) ?? "No verification in context.";
      return reply(`Stand-in assistant. From the context: ${line.replace("VERIFICATION (computed by BillSage): ", "")}`);
    } catch (e) {
      res.writeHead(500).end("{}");
    }
  });
}).listen(PORT, () => console.log(`gemini stub on ${PORT}`));
