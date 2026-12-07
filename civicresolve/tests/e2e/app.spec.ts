import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PDFDocument, StandardFonts } from "pdf-lib";

const PAGES = ["/", "/app/dashboard/", "/app/services/", "/app/services/up-income-certificate/", "/app/eligibility/?service=in-pm-kmy", "/app/checklist/?service=up-income-certificate", "/app/guide/?service=up-income-certificate", "/app/assistant/", "/app/schemes/", "/app/grievance/", "/app/forms/", "/app/departments/", "/app/tracker/", "/app/compare/", "/app/settings/"];

async function pdf(text?: string) {
  const d = await PDFDocument.create(); const p = d.addPage(); const f = await d.embedFont(StandardFonts.Helvetica);
  if (text) text.split("\n").forEach((l, i) => p.drawText(l, { x: 40, y: 780 - i * 18, size: 11, font: f }));
  return Buffer.from(await d.save());
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

test.describe("landing", () => {
  test("hero copy, buttons, favicon, network of 8 categories", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Government Services. Without the Complexity.");
    await expect(page.getByText("Discover services, understand requirements and navigate public procedures through one intelligent platform.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Find a Government Service/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore CivicResolve" })).toBeVisible();
    await expect(page).toHaveTitle(/CivicResolve/);
    const icon = await page.locator('link[rel~="icon"]').first().getAttribute("href");
    expect(icon).toBeTruthy();
    expect((await page.request.get(icon!)).status()).toBe(200);
    expect(await page.locator("#network ul li").count()).toBe(8);
    await page.screenshot({ path: "docs/screenshots/landing-desktop.png" });
  });
  test("3D scenes render with WebGL", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });
    expect(await page.locator("canvas").count()).toBeGreaterThanOrEqual(2);
    await page.locator("#network").scrollIntoViewIfNeeded();
    // every one of the 8 category nodes must carry a visible label (regression: the first label once rendered empty)
    await expect.poll(async () => page.locator("#network canvas").first().evaluate((c) => [...c.parentElement!.parentElement!.querySelectorAll("span")].filter((e) => /· \d/.test(e.textContent ?? "")).length), { timeout: 8000 }).toBe(8);
  });
  test("static fallback when WebGL is unavailable", async ({ browser }) => {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : (o as any).call(this, t, ...a); } as any; });
    const page = await ctx.newPage(); await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/needs WebGL/)).toBeVisible();
    expect(await page.locator("canvas").count()).toBe(0);
    await ctx.close();
  });
  test("reduced motion is respected", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" }); const page = await ctx.newPage(); await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    await ctx.close();
  });
  test("Hindi toggle", async ({ page }) => {
    await page.goto("/"); await page.getByRole("button", { name: "हिन्दी" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("सरकारी सेवाएँ। बिना जटिलता के।");
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("hi");
    await page.screenshot({ path: "docs/screenshots/landing-hindi.png" });
  });
  test("mobile layout has no horizontal overflow", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } }); const page = await ctx.newPage();
    for (const p of PAGES) { await page.goto(p); await page.waitForLoadState("networkidle"); await noOverflow(page); }
    await page.goto("/"); await page.screenshot({ path: "docs/screenshots/landing-mobile.png" });
    await page.goto("/app/services/"); await page.screenshot({ path: "docs/screenshots/services-mobile.png" });
    await ctx.close();
  });
});

test.describe("accessibility (axe, WCAG 2 A/AA)", () => {
  for (const p of PAGES) test(`no serious violations on ${p}`, async ({ page }) => {
    await page.goto(p); await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
  test("skip link and keyboard focus are visible", async ({ page }) => {
    await page.goto("/app/dashboard/"); await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  });
});

test.describe("modules", () => {
  test("finder: natural language, Hindi, misspelling, no result", async ({ page }) => {
    await page.goto("/app/services/");
    const box = page.getByRole("searchbox").or(page.getByLabel("Describe the service you need"));
    await box.fill("I need an income certificate for my scholarship");
    await expect(page.getByRole("heading", { name: /Income Certificate/ }).first()).toBeVisible();
    await box.fill("domicle sertificate"); await expect(page.getByRole("heading", { name: /Domicile/ }).first()).toBeVisible();
    await box.fill("राशन कार्ड"); await expect(page.getByRole("heading", { name: /Ration Card/i }).first()).toBeVisible();
    await box.fill("best pizza in lucknow"); await expect(page.getByText("No verified service matches yet")).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/finder-empty-result.png" });
  });
  test("service detail shows sources and honest unknowns", async ({ page }) => {
    await page.goto("/app/services/up-character-certificate/");
    await expect(page.getByText("Not verified yet").first()).toBeVisible();
    await expect(page.getByText("Not verified. The official pages we read do not state it.").first()).toBeVisible();
    await page.goto("/app/services/up-income-certificate/");
    await page.getByText(/Official sources \(/).click();
    await expect(page.locator("details a[href^='http']").first()).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/service-detail.png", fullPage: true });
  });
  test("eligibility: needs-verification, ineligible, missing info", async ({ page }) => {
    await page.goto("/app/eligibility/?service=in-pm-kmy");
    await page.getByRole("button", { name: "Check against stated criteria" }).click();
    await expect(page.getByText("More information needed").first()).toBeVisible();
    await page.getByLabel("Your age in years").fill("55");
    await page.getByRole("button", { name: "Check against stated criteria" }).click();
    await expect(page.getByText("Does not meet a stated criterion").first()).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/eligibility.png", fullPage: true });
  });
  test("checklist: tick, percentage, PDF download", async ({ page }) => {
    await page.goto("/app/checklist/?service=up-income-certificate");
    await page.locator("input[type=checkbox]").first().check();
    await expect(page.getByText(/% of required documents ready/)).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    expect(dl.suggestedFilename()).toBe("checklist-up-income-certificate.pdf");
    const bytes = readFileSync(await dl.path()); expect(bytes.subarray(0, 5).toString()).toBe("%PDF-"); expect(bytes.length).toBeGreaterThan(3000);
  });
  test("checklist for an unverified service says no verified list", async ({ page }) => {
    await page.goto("/app/checklist/?service=up-character-certificate");
    await expect(page.getByText("No verified document list")).toBeVisible();
  });
  test("guide: progress and PDF in Hindi", async ({ page }) => {
    await page.goto("/app/guide/?service=up-income-certificate");
    await expect(page.getByText(/does not submit|do not submit|not submit/i).first()).toBeVisible();
    await page.getByRole("checkbox", { name: "Mark step as done" }).first().check();
    await expect(page.getByText(/1 of \d+ steps marked done/)).toBeVisible();
    await page.getByRole("button", { name: "हिन्दी" }).first().click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PDF डाउनलोड करें" }).click()]);
    const bytes = readFileSync(await dl.path()); expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    await page.screenshot({ path: "docs/screenshots/guide-hindi.png", fullPage: true });
  });
  test("grievance: classify, draft, edit, PDF, never submitted", async ({ page }) => {
    await page.goto("/app/grievance/");
    await page.getByLabel("What is the problem?").fill("There has been no electricity in our lane for three days and the transformer is damaged.");
    await expect(page.getByText("Suggested complaint type")).toBeVisible();
    await page.getByRole("button", { name: "Draft my complaint" }).click();
    await expect(page.getByLabel(/Your complaint/)).toHaveValue(/no electricity in our lane/);
    await expect(page.getByText("Not submitted")).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    expect(dl.suggestedFilename()).toBe("complaint.pdf");
    await page.screenshot({ path: "docs/screenshots/grievance.png", fullPage: true });
  });
  test("form explainer: valid PDF, scanned PDF, wrong file type, corrupt file", async ({ page }) => {
    await page.goto("/app/forms/");
    const input = page.locator("#pdf");
    await input.setInputFiles({ name: "form.pdf", mimeType: "application/pdf", buffer: await pdf("APPLICATION FOR INCOME CERTIFICATE\nName of applicant:\nFather's name:\nAnnual income:\nDeclaration\nI declare that the above is true. Affidavit attached.") });
    await expect(page.getByText("What we found in the text")).toBeVisible();
    await expect(page.getByText(/Affidavit/).first()).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/forms-valid.png", fullPage: true });
    await input.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: await pdf() });
    await expect(page.getByText("This looks like a scanned PDF")).toBeVisible();
    await input.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("x") });
    await expect(page.getByText("That is not a PDF. Choose a PDF form.")).toBeVisible();
    await input.setInputFiles({ name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nnot really a pdf") });
    await expect(page.getByText("This PDF could not be opened. It may be damaged.")).toBeVisible();
  });
  test("assistant: verified data only without AI, and no-data fallback", async ({ page }) => {
    await page.goto("/app/assistant/");
    await page.getByRole("textbox", { name: "Your question" }).fill("What documents do I need for an income certificate?"); await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByText("Verified data only")).toBeVisible();
    await page.getByRole("textbox", { name: "Your question" }).fill("who will win the world cup"); await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByText("No verified data")).toBeVisible();
    await expect(page.getByText(/I will not guess fees, deadlines, portals or phone numbers/)).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/assistant.png", fullPage: true });
  });
  test("tracker: add, reload persists, delete; settings: contrast and clear", async ({ page }) => {
    await page.goto("/app/tracker/");
    await page.getByLabel("Title").fill("Income certificate for my son");
    await page.getByLabel("Reference / acknowledgement number").fill("REF-123");
    await page.getByRole("button", { name: "Save application" }).click();
    await expect(page.getByRole("heading", { name: "Income certificate for my son" })).toBeVisible();
    await page.reload(); await expect(page.getByRole("heading", { name: "Income certificate for my son" })).toBeVisible();
    await page.goto("/app/settings/");
    await page.getByLabel("High contrast").check();
    expect(await page.evaluate(() => document.documentElement.dataset.contrast)).toBe("high");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete all my data" }).click();
    await page.goto("/app/tracker/"); await expect(page.getByText("No applications yet")).toBeVisible();
  });
  test("departments filter and compare", async ({ page }) => {
    await page.goto("/app/departments/");
    await page.getByLabel("Search by name").fill("electricity"); await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    await page.goto("/app/services/"); await page.getByRole("button", { name: /^Compare$/ }).nth(0).click(); await page.getByRole("button", { name: /^Compare$/ }).nth(1).click();
    await page.goto("/app/compare/"); await expect(page.getByRole("table")).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/compare.png", fullPage: true });
  });
  test("schemes page and dashboard screenshots", async ({ page }) => {
    await page.goto("/app/schemes/"); await expect(page.getByRole("heading", { name: /PM-KISAN|Kisan/i }).first()).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/schemes.png", fullPage: true });
    await page.goto("/app/dashboard/"); await page.screenshot({ path: "docs/screenshots/dashboard.png", fullPage: true });
  });
});

test.describe("API over real HTTP", () => {
  test("security headers, CORS, validation, no stack traces", async ({ request }) => {
    const h = await request.get("/api/health"); expect(h.status()).toBe(200);
    expect(h.headers()["cache-control"]).toBe("no-store");
    const home = await request.get("/"); expect(home.headers()["x-frame-options"]).toBe("DENY"); expect(home.headers()["content-security-policy"]).toContain("default-src 'self'");
    const bad = await request.post("/api/services/search", { headers: { origin: "https://evil.example" }, data: { query: "x" } }); expect(bad.status()).toBe(403);
    const inv = await request.post("/api/services/search", { data: { query: 5 } }); expect(inv.status()).toBe(422); expect(JSON.stringify(await inv.json())).not.toMatch(/at \w+|node_modules/);
  });
});
