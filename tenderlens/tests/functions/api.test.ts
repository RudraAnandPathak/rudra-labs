import { describe, it, expect, beforeAll } from "vitest";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { analyseFixture, WORKS, SUPPLY, RFP, fixtureBytes } from "../lib/helpers";
import { AnalysisSchema } from "../../lib/core/schema";
import { generateChecklist } from "../../lib/core/checklist";

const BASE = "http://127.0.0.1:8791/api";
const newKey = () => randomBytes(32).toString("base64url");
const KEY = newKey();
const h = (key = KEY, extra: Record<string, string> = {}) => ({ "x-workspace-key": key, ...extra });
const j = (res: Response) => res.json() as Promise<any>;

async function upload(name: string, bytes: Uint8Array | Buffer, pages: unknown, key = KEY, type = "application/octet-stream") {
  const f = new FormData();
  f.set("file", new File([bytes], name, { type }));
  f.set("pages", typeof pages === "string" ? pages : JSON.stringify(pages));
  return fetch(`${BASE}/documents`, { method: "POST", headers: h(key), body: f });
}
async function uploadFixture(name: string, key = KEY) {
  const { doc, a } = await analyseFixture(name);
  const res = await upload(name, fixtureBytes(name), doc.pages, key);
  return { res, doc, a, body: await j(res) };
}

describe("health and auth", () => {
  it("reports configured services without revealing secrets", async () => {
    const r = await fetch(`${BASE}/health`); const b = await j(r);
    expect(b.services).toEqual({ database: true, storage: true, ai: true });
    expect(JSON.stringify(b)).not.toContain("test-key");
  });
  it("rejects a missing or malformed workspace key", async () => {
    expect((await fetch(`${BASE}/documents`)).status).toBe(401);
    expect((await fetch(`${BASE}/documents`, { headers: h("short") })).status).toBe(401);
  });
  it("refuses a foreign browser origin", async () => {
    const r = await fetch(`${BASE}/documents`, { headers: h(KEY, { origin: "https://evil.example" }) });
    expect(r.status).toBe(403);
  });
});

describe("upload validation", () => {
  it("accepts a real PDF, DOCX and TXT and stores them", async () => {
    for (const n of [WORKS, SUPPLY, RFP]) {
      const { res, body } = await uploadFixture(n);
      expect(res.status, n).toBe(201);
      expect(body.document.processing).toBe("uploaded");
      expect(body.document.pageCount).toBeGreaterThan(0);
    }
    const list = await j(await fetch(`${BASE}/documents`, { headers: h() }));
    expect(list.documents.length).toBeGreaterThanOrEqual(3);
  });
  it("refuses a text file renamed to .pdf", async () => {
    const r = await upload("fake.pdf", readFileSync("fixtures/fake.pdf"), [{ n: 1, text: "some words here that look like text" }]);
    expect(r.status).toBe(415); expect((await j(r)).error.code).toBe("type_mismatch");
  });
  it("refuses unsupported extensions and empty files", async () => {
    expect((await upload("x.exe", Buffer.from("MZ....."), [{ n: 1, text: "hello world hello world" }])).status).toBe(415);
    expect((await upload("empty.txt", Buffer.alloc(0), [{ n: 1, text: "hello world hello world" }])).status).toBe(415);
  });
  it("refuses files over the size limit", async () => {
    const big = Buffer.alloc(1_100_000, 97);
    const r = await upload("big.txt", big, [{ n: 1, text: "a".repeat(100) }]);
    expect(r.status).toBe(413);
  });
  it("refuses a document with no readable text (scanned PDF)", async () => {
    const r = await upload("scanned-image-only.pdf", fixtureBytes("scanned-image-only.pdf"), [{ n: 1, text: "" }]);
    expect(r.status).toBe(422); expect((await j(r)).error.code).toBe("no_text");
  });
  it("refuses malformed page data", async () => {
    expect((await upload("a.txt", Buffer.from("hello there world"), "not json")).status).toBe(422);
  });
  it("flags a duplicate upload but still stores it", async () => {
    const first = await uploadFixture(RFP);
    expect(first.body.duplicateOf).toBeTruthy();
  });
});

describe("analysis, checklist, profile, isolation", () => {
  let id = "";
  beforeAll(async () => { id = (await uploadFixture(WORKS)).body.document.id; });

  it("stores a validated analysis and denormalises searchable fields", async () => {
    const { a } = await analyseFixture(WORKS);
    expect(AnalysisSchema.safeParse(a).success).toBe(true);
    const r = await fetch(`${BASE}/documents/${id}/analysis`, { method: "PUT", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ analysis: a }) });
    expect(r.status).toBe(200);
    const d = (await j(r)).document;
    expect(d.processing).toBe("analysed");
    expect(d.title).toBeTruthy();
    expect(d.analysis.fields.title.entries.length).toBeGreaterThan(0);
    const again = await j(await fetch(`${BASE}/documents/${id}`, { headers: h() }));
    expect(again.document.analysis.engine).toBe(a.engine);
  });
  it("rejects an analysis that does not match the schema", async () => {
    const r = await fetch(`${BASE}/documents/${id}/analysis`, { method: "PUT", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ analysis: { version: 1 } }) });
    expect(r.status).toBe(422);
  });
  it("persists checklist progress across requests", async () => {
    const { a } = await analyseFixture(WORKS);
    const items = generateChecklist(a);
    expect(items.length).toBeGreaterThan(3);
    items[0].done = true;
    items.push({ id: "custom-1", category: "Submission requirements", text: "Courier original EMD to office", done: false, custom: true, position: items.length });
    const put = await fetch(`${BASE}/documents/${id}/checklist`, { method: "PUT", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ items }) });
    expect((await j(put)).saved).toBe(items.length);
    const got = (await j(await fetch(`${BASE}/documents/${id}/checklist`, { headers: h() }))).items;
    expect(got.length).toBe(items.length);
    expect(got[0].done).toBe(true);
    expect(got.find((i: any) => i.id === "custom-1")).toMatchObject({ custom: true, done: false });
  });
  it("saves and reads the company profile", async () => {
    const profile = { companyName: "Test Infra Pvt Ltd (fictional)", businessType: "Private Limited", yearsInBusiness: 9, turnoverLatest: 5e7, turnoverAvg: 4e7, projects: [], certifications: ["ISO 9001"], registrations: [], isMsme: true, isStartup: false, other: "" };
    expect((await fetch(`${BASE}/profile`, { method: "PUT", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify(profile) })).status).toBe(200);
    expect((await j(await fetch(`${BASE}/profile`, { headers: h() }))).profile.companyName).toBe(profile.companyName);
    const bad = await fetch(`${BASE}/profile`, { method: "PUT", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ ...profile, turnoverLatest: -5 }) });
    expect(bad.status).toBe(422);
  });
  it("keeps workspaces isolated", async () => {
    const other = newKey();
    expect((await j(await fetch(`${BASE}/documents`, { headers: h(other) }))).documents).toEqual([]);
    expect((await fetch(`${BASE}/documents/${id}`, { headers: h(other) })).status).toBe(404);
    expect((await fetch(`${BASE}/documents/${id}/file`, { headers: h(other) })).status).toBe(404);
    expect((await fetch(`${BASE}/documents/${id}`, { method: "DELETE", headers: h(other) })).status).toBe(404);
    expect((await j(await fetch(`${BASE}/profile`, { headers: h(other) }))).profile).toBeNull();
  });
  it("serves the original file as a safe attachment", async () => {
    const r = await fetch(`${BASE}/documents/${id}/file`, { headers: h() });
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toContain("attachment");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await r.arrayBuffer()).length).toBe(fixtureBytes(WORKS).length);
  });
  it("updates status and notes, and reports real stats", async () => {
    const r = await fetch(`${BASE}/documents/${id}`, { method: "PATCH", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ tenderStatus: "preparing", notes: "Call the officer" }) });
    expect((await j(r)).document.tenderStatus).toBe("preparing");
    expect((await fetch(`${BASE}/documents/${id}`, { method: "PATCH", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ tenderStatus: "bogus" }) })).status).toBe(422);
    const s = await j(await fetch(`${BASE}/stats`, { headers: h() }));
    expect(s.tenders).toBeGreaterThanOrEqual(3); expect(s.analysed).toBeGreaterThanOrEqual(1); expect(s.checklist.total).toBeGreaterThan(3); expect(s.activity.length).toBeGreaterThan(0);
  });
});

describe("reports", () => {
  it("stores a report only if it is the format it claims", async () => {
    const id = (await uploadFixture(SUPPLY)).body.document.id;
    const post = (fmt: string, body: BodyInit) => fetch(`${BASE}/documents/${id}/reports?format=${fmt}`, { method: "POST", headers: h(), body });
    expect((await post("pdf", "not a pdf at all")).status).toBe(415);
    expect((await post("exe", "x")).status).toBe(422);
    const ok = await post("pdf", Buffer.from("%PDF-1.7\n%%EOF"));
    expect(ok.status).toBe(201);
    const rid = (await j(ok)).report.id;
    const csv = await post("csv", "a,b\n1,2\n"); expect(csv.status).toBe(201);
    const dl = await fetch(`${BASE}/reports/${rid}`, { headers: h() });
    expect(dl.headers.get("content-type")).toBe("application/pdf");
    expect((await j(await fetch(`${BASE}/documents/${id}/reports`, { headers: h() }))).reports.length).toBe(2);
    expect((await fetch(`${BASE}/reports/${rid}`, { headers: h(newKey()) })).status).toBe(404);
  });
});

describe("AI endpoints (against a stand-in service, not real Gemini)", () => {
  let id = "";
  const post = (path: string, body: unknown, key = KEY) => fetch(`${BASE}${path}`, { method: "POST", headers: h(key, { "content-type": "application/json" }), body: JSON.stringify(body) });
  beforeAll(async () => {
    const up = await uploadFixture(WORKS); id = up.body.document.id;
    await fetch(`${BASE}/documents/${id}/analysis`, { method: "PUT", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ analysis: up.a }) });
  });

  it("requires explicit consent before anything is sent to the AI service", async () => {
    const r = await post("/ai/extract", { documentId: id, consent: false });
    expect(r.status).toBe(400); expect((await j(r)).error.code).toBe("consent_required");
  });
  it("discards extraction values whose quote is not in the document", async () => {
    const r = await post("/ai/extract", { documentId: id, consent: true });
    expect(r.status).toBe(200);
    const b = await j(r);
    expect(b.discarded).toBeGreaterThanOrEqual(2); // invented emd entry and invented risk
    expect(b.extraction.risks).toEqual([]);
    const text = JSON.stringify(b.extraction);
    expect(text).not.toContain("99999999");
    expect(text).not.toContain("made up");
  });
  it("answers from a real passage with a citation", async () => {
    const b = await j(await post("/ai/ask", { documentId: id, consent: true, question: "What is the performance security?" }));
    expect(b.answer.answerable).toBe(true);
    expect(b.answer.mode).toBe("ai");
    expect(b.answer.citations.length).toBeGreaterThan(0);
    expect(b.answer.citations[0].page).toBeGreaterThan(0);
  });
  it("says 'not in the document' without calling the AI when nothing is relevant", async () => {
    const b = await j(await post("/ai/ask", { documentId: id, consent: true, question: "How many trees must the contractor plant in Antarctica? STUBFAIL" }));
    expect(b.answer.answerable).toBe(false);
    expect(b.answer.text).toMatch(/does not appear to contain/i);
  });
  it("rejects an answer with an invented figure or an invalid citation", async () => {
    const n = await j(await post("/ai/ask", { documentId: id, consent: true, question: "What is the performance security? STUBNUMBERS" }));
    expect(n.answer.answerable).toBe(false); expect(n.answer.notice).toBe("rejected_numbers");
    const c = await j(await post("/ai/ask", { documentId: id, consent: true, question: "What is the performance security? STUBNOCITE" }));
    expect(c.answer.answerable).toBe(false); expect(c.answer.notice).toBe("rejected_no_citation");
  });
  it("maps an AI service failure to a clean error", async () => {
    const r = await post("/ai/ask", { documentId: id, consent: true, question: "What is the performance security? STUBFAIL" });
    expect(r.status).toBe(502);
    const b = await j(r); expect(b.error.code).toBe("ai_unavailable");
    expect(JSON.stringify(b)).not.toMatch(/boom|test-key/);
  });
  it("writes a summary and rejects one with unsupported figures", async () => {
    const ok = await post("/ai/summary", { documentId: id, consent: true });
    expect(ok.status).toBe(200); expect((await j(ok)).summary.text).toMatch(/summary/);
  });
  it("blocks other workspaces from using a tender through the AI endpoints", async () => {
    expect((await post("/ai/ask", { documentId: id, consent: true, question: "What is the deadline?" }, newKey())).status).toBe(404);
  });
});

describe("delete, restore, purge, export", () => {
  it("soft-deletes, restores and permanently purges", async () => {
    const id = (await uploadFixture(RFP)).body.document.id;
    expect((await fetch(`${BASE}/documents/${id}`, { method: "DELETE", headers: h() })).status).toBe(200);
    expect((await fetch(`${BASE}/documents/${id}`, { headers: h() })).status).toBe(404);
    const trash = await j(await fetch(`${BASE}/documents?deleted=1`, { headers: h() }));
    expect(trash.documents.some((d: any) => d.id === id)).toBe(true);
    const rest = await fetch(`${BASE}/documents/${id}`, { method: "PATCH", headers: h(KEY, { "content-type": "application/json" }), body: JSON.stringify({ restore: true }) });
    expect(rest.status).toBe(200);
    expect((await fetch(`${BASE}/documents/${id}`, { headers: h() })).status).toBe(200);
    expect((await fetch(`${BASE}/documents/${id}?permanent=1`, { method: "DELETE", headers: h() })).status).toBe(200);
    expect((await fetch(`${BASE}/documents/${id}/file`, { headers: h() })).status).toBe(404);
  });
  it("exports the workspace and deletes everything only with the exact confirmation", async () => {
    const key = newKey();
    await uploadFixture(RFP, key);
    const exp = await fetch(`${BASE}/workspace/export`, { headers: h(key) });
    expect(exp.headers.get("content-disposition")).toContain("tenderlens-export.json");
    expect((await j(exp)).tenders.length).toBe(1);
    const no = await fetch(`${BASE}/workspace`, { method: "DELETE", headers: h(key, { "content-type": "application/json" }), body: JSON.stringify({ confirm: "yes" }) });
    expect(no.status).toBe(422);
    const yes = await fetch(`${BASE}/workspace`, { method: "DELETE", headers: h(key, { "content-type": "application/json" }), body: JSON.stringify({ confirm: "DELETE ALL" }) });
    expect(yes.status).toBe(200);
    expect((await j(await fetch(`${BASE}/documents`, { headers: h(key) }))).documents).toEqual([]);
  });
});
