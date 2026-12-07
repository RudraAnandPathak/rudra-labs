import { describe, expect, it } from "vitest";
import { searchServices } from "../../lib/engine/search";

const top = (q: string) => searchServices(q).hits[0]?.service.id;

describe("service search", () => {
  it("natural-language English", () => {
    expect(top("I need an income certificate for my scholarship")).toBe("up-income-certificate");
    expect(top("how do I get a driving licence")).toBe("up-driving-licence");
    expect(top("my electricity bill is wrong and there is no power")).toBe("up-electricity-complaint");
  });
  it("exact service names", () => {
    expect(top("domicile certificate")).toBe("up-domicile-certificate");
    expect(top("learner licence")).toBe("up-learner-licence");
    expect(top("PM-KISAN")).toBe("in-pm-kisan-registration");
  });
  it("misspellings", () => {
    expect(top("incom certifcate")).toBe("up-income-certificate");
    expect(top("domicle sertificate")).toBe("up-domicile-certificate");
  });
  it("Hindi and Hinglish", () => {
    expect(top("आय प्रमाण पत्र")).toBe("up-income-certificate");
    expect(top("jati praman patra")).toBe("up-caste-certificate");
    expect(top("राशन कार्ड")).toBe("up-ration-card");
  });
  it("returns nothing for unrelated text rather than guessing", () => {
    expect(searchServices("best pizza recipe in lucknow").hits).toHaveLength(0);
    expect(searchServices("").hits).toHaveLength(0);
  });
  it("respects category filter and limit", () => {
    const r = searchServices("certificate", { category: "certificates", limit: 3 });
    expect(r.hits.length).toBeLessThanOrEqual(3);
    for (const h of r.hits) expect(h.service.category).toBe("certificates");
  });
});
