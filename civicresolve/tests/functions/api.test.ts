import { afterEach, describe, expect, it, vi } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import type { Env } from "../../functions/_lib/env";
import { onRequestGet as health } from "../../functions/api/health";
import { onRequestPost as search } from "../../functions/api/services/search";
import { onRequestPost as eligibility } from "../../functions/api/eligibility/check";
import { onRequestPost as checklist } from "../../functions/api/documents/checklist";
import { onRequestPost as classify } from "../../functions/api/grievances/classify";
import { onRequestPost as complaint } from "../../functions/api/grievances/generate";
import { onRequestPost as chat } from "../../functions/api/assistant/chat";
import { onRequestPost as explain } from "../../functions/api/forms/explain";
import { onRequestPost as saveApp } from "../../functions/api/applications/save";

let n = 0;
const call = async (fn: unknown, body: unknown, env: Partial<Env> = {}, headers: Record<string, string> = {}, raw?: string) => {
  const req = new Request("https://civicresolve.test/api/x", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": `10.0.${Math.floor(++n / 250)}.${n % 250}`, ...headers }, body: raw ?? JSON.stringify(body) });
  const res = await (fn as (c: unknown) => Promise<Response>)({ request: req, env, params: {} });
  return { status: res.status, json: (await res.json()) as any };
};
const KEY = { GEMINI_API_KEY: "test-key-1234567890" };
afterEach(() => vi.unstubAllGlobals());

const geminiReturns = (obj: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }] }), { status: 200 })));
const pdfB64 = async (text?: string) => {
  const d = await PDFDocument.create(); const p = d.addPage(); const f = await d.embedFont(StandardFonts.Helvetica);
  if (text) text.split("\n").forEach((l, i) => p.drawText(l, { x: 40, y: 780 - i * 18, size: 11, font: f }));
  return Buffer.from(await d.save()).toString("base64");
};

describe("health", () => {
  it("reports dataset and AI status with no secrets", async () => {
    const res = await (health as any)({ request: new Request("https://x/api/health"), env: { ...KEY }, params: {} });
    const j = await res.json();
    expect(res.status).toBe(200); expect(j.ok).toBe(true); expect(j.dataset.services).toBeGreaterThan(10); expect(j.ai.configured).toBe(true);
    expect(JSON.stringify(j)).not.toContain("test-key");
  });
});

describe("validation, CORS, limits", () => {
  it("rejects non-JSON, invalid JSON and bad fields", async () => {
    expect((await call(search, null, {}, { "content-type": "text/plain" }, "x")).status).toBe(415);
    expect((await call(search, null, {}, {}, "{bad")).json.error.code).toBe("invalid_json");
    expect((await call(search, { query: 5 })).status).toBe(422);
  });
  it("refuses a foreign origin, allows same origin and listed origins", async () => {
    expect((await call(search, { query: "income certificate" }, {}, { origin: "https://evil.example" })).json.error.code).toBe("origin_not_allowed");
    expect((await call(search, { query: "income certificate" }, {}, { origin: "https://civicresolve.test" })).status).toBe(200);
    expect((await call(search, { query: "income certificate" }, { ALLOWED_ORIGINS: "https://app.example" }, { origin: "https://app.example" })).status).toBe(200);
  });
  it("rate limits repeated form uploads from one client", async () => {
    const b64 = await pdfB64("x");
    const headers = { "cf-connecting-ip": "203.0.113.9" };
    let last = 0;
    for (let i = 0; i < 17; i++) last = (await call(explain, { mimeType: "application/pdf", dataBase64: b64, lang: "en" }, {}, headers)).status;
    expect(last).toBe(429);
  });
});

describe("services, eligibility, checklist", () => {
  it("search returns ranked verified services", async () => {
    const r = await call(search, { query: "income certificate", lang: "en" });
    expect(r.json.ok).toBe(true); expect(r.json.results[0].id).toBe("up-income-certificate");
  });
  it("eligibility returns a status and never a bare 'eligible'", async () => {
    const r = await call(eligibility, { serviceId: "in-pm-kmy", profile: { ageYears: 30 } });
    expect(r.status).toBe(200); expect(["more_info_needed", "needs_official_verification", "potentially_eligible", "ineligible"]).toContain(r.json.result.status);
    expect((await call(eligibility, { serviceId: "nope", profile: {} })).status).toBeGreaterThanOrEqual(400);
  });
  it("checklist for an unverified service says so", async () => {
    const r = await call(checklist, { serviceId: "up-character-certificate", have: [] });
    expect(r.status).toBe(200); expect(JSON.stringify(r.json)).toContain("do not guess");
  });
});

describe("grievance", () => {
  it("classifies and generates a complaint without submitting", async () => {
    const c = await call(classify, { text: "no electricity for two days" });
    expect(c.json.category.id).toBe("electricity");
    const g = await call(complaint, { categoryId: "electricity", lang: "en", description: "No supply since Monday in our lane." });
    expect(g.status).toBe(200); expect(g.json.complaint.text).toContain("No supply since Monday");
    expect(g.json.submitted).toBe(false); expect(g.json.stored).toBe(false);
  });
});

describe("assistant", () => {
  it("no retrieved data -> fixed answer, AI never called", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    const r = await call(chat, { messages: [{ role: "user", content: "who will win the cricket world cup" }], lang: "en", consent: true }, KEY);
    expect(r.json.reply.mode).toBe("no_verified_data"); expect(f).not.toHaveBeenCalled();
  });
  it("without consent -> dataset facts only, AI not called", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    const r = await call(chat, { messages: [{ role: "user", content: "documents for income certificate" }], lang: "en", consent: false }, KEY);
    expect(r.json.reply.mode).toBe("verified_data_only"); expect(f).not.toHaveBeenCalled(); expect(r.json.ai.used).toBe(false);
  });
  it("with consent -> uses Gemini reply when it stays inside verified facts", async () => {
    geminiReturns({ answer: "You apply through the official e-District portal; check the documents listed on the official page.", usedServiceIds: ["up-income-certificate"], confidence: "medium", needsOfficialCheck: true, followUp: null });
    const r = await call(chat, { messages: [{ role: "user", content: "how do I apply for income certificate" }], lang: "en", consent: true }, KEY);
    expect(r.json.reply.mode).not.toBe("no_verified_data"); expect(r.json.ai.used).toBe(true);
  });
  it("guard blocks an invented phone number and falls back to verified facts", async () => {
    geminiReturns({ answer: "Call 9876543210 now to get your income certificate in 2 days.", usedServiceIds: ["up-income-certificate"], confidence: "high", needsOfficialCheck: false, followUp: null });
    const r = await call(chat, { messages: [{ role: "user", content: "how do I apply for income certificate" }], lang: "en", consent: true }, KEY);
    expect(JSON.stringify(r.json)).not.toContain("9876543210"); expect(r.json.reply.mode).toBe("verified_data_only"); expect(r.json.ai.reason).toBe("guard_rejected_unsupported_facts");
  });
  it("Gemini failure still returns verified facts", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    const r = await call(chat, { messages: [{ role: "user", content: "how do I apply for income certificate" }], lang: "en", consent: true }, KEY);
    expect(r.status).toBe(200); expect(r.json.reply.mode).toBe("verified_data_only");
  });
});

describe("form explainer", () => {
  const base = { mimeType: "application/pdf", lang: "en" };
  it("valid text PDF -> sections, fields and terms without AI", async () => {
    const b64 = await pdfB64("APPLICATION FOR INCOME CERTIFICATE\nName of applicant:\nFather's name:\nAnnual income:\nDeclaration\nI declare the above is true. Affidavit attached. Self attested copy of address proof.");
    const r = await call(explain, { ...base, dataBase64: b64 });
    expect(r.status).toBe(200); expect(r.json.status).toBe("ok"); expect(r.json.analysis.fields.length).toBeGreaterThan(0); expect(r.json.ai.used).toBe(false);
  });
  it("scanned/blank PDF -> no_text_layer, with a clear message", async () => {
    const r = await call(explain, { ...base, dataBase64: await pdfB64() });
    expect(r.json.status).toBe("no_text_layer"); expect(r.json.message.en).toContain("scanned");
  });
  it("scanned PDF with consent goes to Gemini and is labelled ok_scanned", async () => {
    geminiReturns({ readable: true, purpose: "A form.", sections: [], fieldHelp: [], cautions: [] });
    const r = await call(explain, { ...base, dataBase64: await pdfB64(), useAi: true, consent: true }, KEY);
    expect(r.json.status).toBe("ok_scanned");
  });
  it("AI explanation without consent is refused", async () => {
    const r = await call(explain, { ...base, dataBase64: await pdfB64("some text content here for a form field name"), useAi: true, consent: false }, KEY);
    expect(r.status).toBeGreaterThanOrEqual(400);
  });
  it("rejects non-PDF, wrong bytes, empty, corrupt and oversized files", async () => {
    expect((await call(explain, { mimeType: "image/png", dataBase64: "aGVsbG8=", lang: "en" })).json.error.code).toBe("file_not_pdf");
    expect((await call(explain, { ...base, dataBase64: Buffer.from("not a pdf at all").toString("base64") })).json.error.code).toBe("file_not_pdf");
    expect((await call(explain, { ...base, dataBase64: Buffer.from("%PDF-1.4\ngarbage garbage").toString("base64") })).json.error.code).toBe("pdf_corrupt");
    const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(300)]).toString("base64");
    expect((await call(explain, { ...base, dataBase64: big }, { MAX_UPLOAD_BYTES: "100" })).json.error.code).toBe("file_too_large");
    expect((await call(explain, { ...base, dataBase64: "!!!not base64!!!" })).status).toBeGreaterThanOrEqual(400);
  });
});

describe("application tracker save", () => {
  it("validates and normalises, storing nothing server-side", async () => {
    const r = await call(saveApp, { title: "Income certificate", serviceId: "up-income-certificate", status: "submitted", submittedOn: "2026-12-01" });
    expect(r.status).toBe(200); expect(r.json.stored).toBe("client_only");
    expect((await call(saveApp, { title: "xy", submittedOn: "tomorrow" })).status).toBe(422);
  });
});
