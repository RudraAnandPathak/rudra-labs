import { describe, expect, it } from "vitest";
import { AiExtraction, answerExtractive, mergeAiExtraction, validateAnswer, verifyExtraction, validateSummary, NOT_FOUND } from "../../lib/core/ai";
import { buildChunks, search, relevant } from "../../lib/core/retrieval";
import { numbersGrounded, valuesMatchQuote } from "../../lib/core/grounding";
import { analyseFixture, RFP, WORKS } from "./helpers";

describe("grounding", () => {
  it("catches invented figures", () => {
    expect(numbersGrounded("The EMD is Rs. 9,70,000.", "EMD: Rs. 9,70,000/- (2% of estimated cost)").ok).toBe(true);
    expect(numbersGrounded("The EMD is Rs. 1,00,000.", "EMD: Rs. 9,70,000/-").unsupported).toEqual(["100000"]);
    expect(numbersGrounded("You have 10 days.", "within 15 days").ok).toBe(false);
  });
  it("requires claimed values to be readable from the quote", () => {
    expect(valuesMatchQuote("EMD: Rs. 9,70,000/-", { amount: 970_000 })).toBe(true);
    expect(valuesMatchQuote("EMD: Rs. 9,70,000/-", { amount: 1 })).toBe(false);
    expect(valuesMatchQuote("Last date 28/06/2027 15:00 Hrs", { iso: "2027-06-28T15:00" })).toBe(true);
    expect(valuesMatchQuote("Last date 28/06/2027", { iso: "2099-12-31" })).toBe(false);
  });
});

describe("AI extraction is verified before use", () => {
  it("keeps grounded values, discards fabricated ones, and never overwrites rules", async () => {
    const { a, doc } = await analyseFixture(WORKS);
    const ai = AiExtraction.parse({
      fields: [
        { key: "penalties", entries: [{ text: "Late bids are not accepted", quote: "Bids received after the due date and time will not be accepted.", page: 3 }] },
        { key: "emd", entries: [{ text: "EMD is Rs. 1", quote: "EMD: Rs. 1/-", page: 1, amount: 1 }, { text: "EMD Rs 9.7 lakh", quote: "EMD: Rs. 9,70,000/-", page: 1, amount: 970_000 }] },
        { key: "submissionDeadline", entries: [{ text: "Deadline 31 Dec 2099", quote: "Bid Submission End Date: 28/06/2027 15:00 Hrs", page: 1, iso: "2099-12-31" }] },
        { key: "title", entries: [{ text: "Wrong page claim", quote: "Resurfacing and strengthening of ward roads in Zone 3, Rampur (Package 2)", page: 3 }] },
      ],
      requirements: [{ kind: "certification", label: "NABL", quote: "NABL accreditation is mandatory", strength: "mandatory" }],
      risks: [{ title: "Invented risk", severity: "high", interpretation: "Not in the text", quote: "The contractor must pay a bribe" }],
    });
    const v = verifyExtraction(ai, doc.pages);
    expect(v.discarded).toBe(4);
    const merged = mergeAiExtraction(a, ai, doc.pages, { model: "test-model" });
    expect(merged.mode).toBe("rules+gemini");
    expect(merged.fields.submissionDeadline.entries.every((e) => e.iso === "2027-06-28T15:00")).toBe(true);
    expect(merged.fields.emd.entries.filter((e) => e.amount === 970_000).length).toBe(1);
    expect(merged.fields.penalties.entries.some((e) => e.origin === "ai" && /Late bids/.test(e.text) && e.evidence[0].section === "PENALTIES AND CONDITIONS")).toBe(true);
    expect(merged.requirements.some((r) => r.label === "NABL")).toBe(false);
    expect(merged.risks.some((r) => r.title === "Invented risk")).toBe(false);
    expect(merged.warnings.join(" ")).toMatch(/discarded because no matching quote/);
    expect(a.mode).toBe("rules");
  });
  it("accepts a grounded AI requirement and marks it as AI-written", async () => {
    const { a, doc } = await analyseFixture(RFP);
    const ai = AiExtraction.parse({ requirements: [{ kind: "other", label: "Key expert: Data Architect", quote: "Data Architect (10 years)", strength: "mandatory", years: 10 }], risks: [{ title: "Milestone penalties", severity: "medium", interpretation: "Delays are penalised", quote: "Delay in any milestone will attract a penalty of 1% of the contract value per week" }] });
    const m = mergeAiExtraction(a, ai, doc.pages);
    const r = m.requirements.find((x) => x.label.startsWith("Key expert"))!;
    expect(r.origin).toBe("ai"); expect(r.evidence[0].page).toBe(1);
    expect(m.risks.find((x) => x.title === "Milestone penalties")?.interpretation).toMatch(/AI interpretation/);
  });
  it("rejects replies that do not match the schema", () => {
    expect(() => AiExtraction.parse({ fields: [{ key: "not_a_field", entries: [] }] })).toThrow();
    expect(() => AiExtraction.parse({ fields: [{ key: "emd", entries: [{ text: "x", quote: "short" }] }] })).toThrow();
  });
});

describe("questions", () => {
  it("retrieves the right passages with tender vocabulary", async () => {
    const { doc } = await analyseFixture(WORKS);
    const chunks = buildChunks(doc.pages);
    expect(search(chunks, "What is the EMD amount?")[0].chunk.text).toMatch(/9,70,000/);
    expect(search(chunks, "minimum annual turnover")[0].chunk.text).toMatch(/turnover/i);
    expect(search(chunks, "how will I be paid")[0].chunk.text).toMatch(/Payment shall be made/);
    expect(relevant(search(chunks, "recipe for biryani"), "recipe for biryani")).toEqual([]);
  });
  it("answers from the extraction with citations, and says so when the tender is silent", async () => {
    const { a, doc } = await analyseFixture(WORKS);
    const chunks = buildChunks(doc.pages);
    const emd = answerExtractive("What is the EMD amount?", a, chunks);
    expect(emd.answerable).toBe(true); expect(emd.points[0].text).toMatch(/9,70,000/); expect(emd.citations[0].page).toBe(1);
    const turn = answerExtractive("What is the minimum annual turnover?", a, chunks);
    expect(turn.points[0].text).toMatch(/1,45,00,000/);
    const miss = answerExtractive("What happens if I miss the deadline?", a, chunks);
    expect(miss.points.map((p) => p.text).join(" ")).toMatch(/not be accepted|Bid Submission End Date/);
    const none = answerExtractive("Is the contractor required to plant trees?", a, chunks);
    expect(none.answerable).toBe(false); expect(none.text).toBe(NOT_FOUND);
    const govExp = answerExtractive("Is prior government experience mandatory?", a, chunks);
    expect(govExp.mode).not.toBe("ai");
  });
  it("accepts an AI answer only with valid citations and grounded numbers", () => {
    const ex = [{ id: "c1", page: 1, section: "NIT", text: "EMD: Rs. 9,70,000/- (2% of estimated cost)." }, { id: "c2", page: 2, text: "Bid validity: 120 days." }];
    expect(validateAnswer({ answerable: true, answer: "The EMD is Rs. 9,70,000, which is 2%.", citations: ["c1"] }, ex).mode).toBe("ai");
    expect(validateAnswer({ answerable: true, answer: "The EMD is Rs. 5,00,000.", citations: ["c1"] }, ex).notice).toBe("rejected_numbers");
    expect(validateAnswer({ answerable: true, answer: "Something.", citations: ["c9"] }, ex).notice).toBe("rejected_no_citation");
    expect(validateAnswer({ answerable: false, answer: "", citations: [] }, ex).text).toBe(NOT_FOUND);
  });
  it("checks the executive summary for invented figures", async () => {
    const { a } = await analyseFixture(WORKS);
    expect(validateSummary("EMD is Rs. 9,70,000 and the work takes 9 months.", a).ok).toBe(true);
    expect(validateSummary("The tender is worth Rs. 99,00,000.", a).ok).toBe(false);
  });
});
