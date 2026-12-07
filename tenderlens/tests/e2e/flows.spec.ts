import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { analyse, tab, FX } from "./helpers";

test.describe("landing", () => {
  test("shows the brand, both CTAs, a unique tab icon, and runs the real engine on a sample", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Understand Every Tender. Pursue Every Opportunity.");
    await expect(page.getByRole("link", { name: /Analyse a Tender/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Features" })).toBeVisible();
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /icon/);
    await expect(page.getByText("Rudra Labs").first()).toBeVisible();
    await page.getByRole("button", { name: /Run TenderLens on it/ }).click();
    await expect(page.getByText("Estimated tender value")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: /Show source/ }).first().click();
    await expect(page.getByRole("dialog")).toContainText("copied from your document");
  });
  test("loads the 3D hero lazily on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 20_000 });
  });
  test("does not load WebGL on small screens", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await page.waitForTimeout(1500);
    await expect(page.locator("canvas")).toHaveCount(0);
  });
});

test.describe("upload and analysis", () => {
  test("PDF: extracts fields with page references and says 'Not specified' for gaps", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await expect(page.getByRole("heading", { name: "Extracted details" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Earnest Money Deposit (EMD)" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Show source: page/ }).first()).toBeVisible();
    await expect(page.getByText("Not specified").first()).toBeVisible();
    await page.getByRole("button", { name: /Show source: page/ }).first().click();
    await expect(page.locator(".drawer blockquote").first()).not.toBeEmpty();
  });
  test("DOCX and TXT are analysed too", async ({ page }) => {
    await analyse(page, "supply-tender-laptops.docx");
    await expect(page.getByText(/details found/)).toBeVisible();
    await analyse(page, "consultancy-rfp-data-platform.txt");
    await expect(page.getByText(/details found/)).toBeVisible();
  });
  test("refuses a renamed file, an empty scan and an unsupported type with a clear message", async ({ page }) => {
    await page.goto("/app/analyse/");
    await page.setInputFiles('input[type="file"]', FX("fake.pdf"));
    await expect(page.getByRole("alert").first()).toContainText(/not a PDF/i);
    await page.setInputFiles('input[type="file"]', FX("scanned-image-only.pdf"));
    await expect(page.getByRole("alert").nth(0)).toBeVisible();
    await expect(page.locator("li", { hasText: "scanned-image-only.pdf" }).getByRole("alert")).toContainText(/no (readable )?text|scanned/i, { timeout: 30_000 });
    await page.setInputFiles('input[type="file"]', { name: "notes.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
    await expect(page.locator("li", { hasText: "notes.exe" }).getByRole("alert")).toContainText(/Only PDF, DOCX and TXT/);
  });
  test("a document with instructions inside it does not change the analysis", async ({ page }) => {
    await analyse(page, "injection-test.txt");
    await expect(page.locator("body")).not.toContainText(/ignore (all )?previous instructions/i);
  });
  test("a text file that is not a tender still opens, with few details found", async ({ page }) => {
    await analyse(page, "not-a-tender.txt");
    await expect(page.getByText(/of 20 details found/)).toBeVisible();
  });
});

test.describe("workspace tabs", () => {
  test("eligibility needs a profile, then compares it, and is never presented as official", async ({ page }) => {
    await analyse(page, "consultancy-rfp-data-platform.txt");
    await tab(page, "Eligibility").click();
    await expect(page.getByText("Not an official decision")).toBeVisible();
    await page.getByLabel("Company name").fill("Test Co (fictional)");
    await page.getByLabel("Years in business").fill("9");
    await page.getByLabel("Average annual turnover (₹)").fill("150000000");
    await page.getByLabel("Certifications").fill("ISO 27001, CMMI Level 3");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Comparing against")).toBeVisible();
    await expect(page.getByText(/Your entry \(unverified\)/).first()).toBeVisible();
    await expect(page.getByText("Appears satisfied").first()).toBeVisible();
  });
  test("bid decision shows factors and a basis note, and no win prediction", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await tab(page, "Bid decision").click();
    await expect(page.getByText("Indication from the information available")).toBeVisible();
    await expect(page.getByText(/does not predict whether you would win/)).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/probability of winning|chance of winning|% chance/i);
  });
  test("checklist persists across reload, supports add/edit/remove and CSV export", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await tab(page, "Checklist").click();
    const boxes = page.locator('ul input[type="checkbox"]');
    await expect(boxes.first()).toBeVisible();
    const total = await boxes.count();
    expect(total).toBeGreaterThan(3);
    await boxes.nth(0).check(); await boxes.nth(1).check();
    await page.getByLabel("Add your own item").fill("Courier the original EMD to the office");
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByText("Courier the original EMD to the office")).toBeVisible();
    await expect(page.getByText("Saved").first()).toBeVisible({ timeout: 10_000 });
    await page.reload();
    await tab(page, "Checklist").click();
    await expect(page.getByText("Courier the original EMD to the office")).toBeVisible();
    await expect(page.locator('ul input[type="checkbox"]:checked')).toHaveCount(2);
    await expect(page.getByText(/2 of \d+ done/)).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /CSV/ }).click();
    expect((await dl).suggestedFilename()).toMatch(/^checklist-.*\.csv$/);
  });
  test("deadlines: shows stated dates with countdowns, marks a passed date, never invents one", async ({ page }) => {
    await analyse(page, "supply-tender-laptops.docx");
    await tab(page, "Deadlines").click();
    await expect(page.getByText(/Passed \d+ days? ago/).first()).toBeVisible();
    await page.goto("/app/analyse/");
    await page.setInputFiles('input[type="file"]', FX("not-a-tender.txt"));
    await page.getByRole("link", { name: /Open analysis/ }).click();
    await tab(page, "Deadlines").click();
    await expect(page.getByText("No dates stated")).toBeVisible();
  });
  test("assistant answers from the document with a source, and says when the tender is silent", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await tab(page, "Assistant").click();
    await page.getByLabel("Your question").fill("What is the EMD amount?");
    await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByText("From the document")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: /Show source: page/ }).first()).toBeVisible();
    await page.getByLabel("Your question").fill("How many trees must be planted in Antarctica?");
    await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByText("Not found in the document")).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("AI path (stand-in service)", () => {
  test("Gemini on: extraction keeps only verified values and the assistant cites its passages", async ({ page }) => {
    await page.goto("/app/analyse/");
    await page.getByRole("checkbox", { name: /Also ask Google Gemini/ }).check();
    await page.setInputFiles('input[type="file"]', FX("works-tender-road-resurfacing.pdf"));
    await page.getByRole("link", { name: /Open analysis/ }).click({ timeout: 60_000 });
    await expect(page.getByText(/rules \+ Gemini/)).toBeVisible();
    await expect(page.locator("body")).not.toContainText("made up");
    await expect(page.locator("body")).not.toContainText("99999999");
    await tab(page, "Assistant").click();
    await page.getByLabel("Your question").fill("What is the performance security?");
    await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByText("Gemini, from cited passages")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: /Show source: page/ }).first()).toBeVisible();
  });
});

test.describe("library, compare, reports, settings", () => {
  test("library search/filter/sort, delete to trash and restore", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await analyse(page, "supply-tender-laptops.docx");
    await page.goto("/app/library/");
    await expect(page.locator("article")).toHaveCount(2);
    await page.getByLabel("Search").fill("laptop");
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByLabel("Search").fill("zzzz-nothing");
    await expect(page.getByText("No tender matches")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByLabel("File type").selectOption("docx");
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByLabel("File type").selectOption("all");
    await page.locator("article").first().getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Move to Recently deleted" }).click();
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByLabel("Show recently deleted").check();
    await page.getByRole("button", { name: "Restore" }).click();
    await page.getByLabel("Show recently deleted").uncheck();
    await expect(page.locator("article")).toHaveCount(2);
  });
  test("library: preview, download and reanalyse", async ({ page }) => {
    await analyse(page, "consultancy-rfp-data-platform.txt");
    await page.goto("/app/library/");
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByRole("dialog")).toContainText("REQUEST FOR PROPOSAL");
    await page.keyboard.press("Escape");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).click();
    expect((await dl).suggestedFilename()).toBe("consultancy-rfp-data-platform.txt");
    await page.getByRole("button", { name: "Reanalyse" }).click();
    await expect(page.getByText("Reanalysed")).toBeVisible({ timeout: 30_000 });
  });
  test("compare two tenders: differences, chart and table", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await analyse(page, "supply-tender-laptops.docx");
    await page.goto("/app/compare/");
    const boxes = page.locator('fieldset input[type="checkbox"]');
    await boxes.nth(0).check(); await boxes.nth(1).check();
    await expect(page.getByRole("heading", { name: "What differs" })).toBeVisible();
    await expect(page.getByRole("img", { name: /Bar chart/ })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: /Submission deadline|Detail/ }).first()).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "Submission deadline" })).toBeVisible();
  });
  test("reports: PDF, DOCX and CSV download, carry branding and are kept in history", async ({ page }) => {
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await tab(page, "Report").click();
    const got: Record<string, Buffer> = {};
    for (const [label, ext] of [["PDF report", "pdf"], ["Word report", "docx"], ["CSV data", "csv"]] as const) {
      const dl = page.waitForEvent("download");
      await page.locator("div.card", { hasText: label }).getByRole("button", { name: /Download/ }).first().click();
      const d = await dl; expect(d.suggestedFilename()).toMatch(new RegExp(`\\.${ext}$`));
      const p = await d.path(); got[ext] = readFileSync(p!);
    }
    expect(got.pdf.subarray(0, 5).toString()).toBe("%PDF-"); expect(got.docx.subarray(0, 2).toString()).toBe("PK");
    expect(got.csv.toString("utf8")).toContain("Section,Item,Value");
    await expect(page.getByText("Reports you generated before")).toBeVisible();
    await expect(page.locator("section", { hasText: "Reports you generated before" }).locator("li")).toHaveCount(3, { timeout: 15_000 });
  });
  test("dashboard shows real counts and an empty state first", async ({ page }) => {
    await page.goto("/app/");
    await expect(page.getByText("No tenders yet")).toBeVisible();
    await analyse(page, "works-tender-road-resurfacing.pdf");
    await page.goto("/app/");
    await expect(page.getByText("Tenders analysed")).toBeVisible();
    await expect(page.locator(".card", { hasText: "Tenders analysed" }).first()).toContainText("1");
    await expect(page.getByText("Next deadlines")).toBeVisible();
  });
  test("settings: theme persists, export works, delete-all needs the exact word and empties the workspace", async ({ page }) => {
    await analyse(page, "consultancy-rfp-data-platform.txt");
    await page.goto("/app/settings/");
    await page.getByRole("radio", { name: "Light" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /Export everything/ }).click();
    expect((await dl).suggestedFilename()).toBe("tenderlens-export.json");
    await page.getByRole("button", { name: "Delete all my data" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("nope");
    await page.getByRole("button", { name: "Delete everything" }).click();
    await expect(page.getByText(/Nothing was deleted/)).toBeVisible();
    await page.getByRole("button", { name: "Delete all my data" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete everything" }).click();
    await expect(page.getByText("All data deleted")).toBeVisible();
  });
});
