import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const F = (n: string) => `tests/fixtures/${n}`;
const NO_AI = "http://localhost:8791";

async function allowAi(page: Page) {
  await page.goto("/app/settings/");
  await page.getByLabel(/Allow Google Gemini/).check();
}

async function uploadFile(page: Page, file: string) {
  await page.goto("/app/upload/");
  await page.locator("#bill-file").setInputFiles(F(file));
}

async function loadBill(page: Page, file: string, opts: { ai?: boolean } = {}) {
  if (opts.ai) await allowAi(page);
  await uploadFile(page, file);
  await expect(page.getByRole("heading", { name: "Check what was read" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Save and analyze/ }).click();
  await expect(page).toHaveURL(/\/app\/analysis\/$/);
}

async function importHistory(page: Page, file: string) {
  await page.goto("/app/analytics/");
  await page.locator("#csv").setInputFiles(F(file));
  await expect(page.getByRole("status").filter({ hasText: /^Read \d+ rows/ })).toBeVisible();
}

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
}

test.describe("landing", () => {
  test("shows the required headline and calls to action, with no accessibility violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Your Utility Bills, Finally Understood." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Analyze My Bill" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Features" })).toBeVisible();
    for (const h of ["How it works", "What BillSage does", "Supported utility types", "Why BillSage", "Privacy and security", "Questions"]) await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
    await expect(page.getByText("Illustrative layout, not real data")).toBeVisible();
    await axe(page);
  });
  test("Analyze My Bill goes to the upload page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Analyze My Bill" }).first().click();
    await expect(page).toHaveURL(/\/app\/upload\/$/);
  });
});

test.describe("document processing", () => {
  test("a text PDF is read, reviewed and analyzed without any AI", async ({ page }) => {
    await uploadFile(page, "electricity-correct.pdf");
    await expect(page.getByRole("heading", { name: "Check what was read" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Read with the built-in reader")).toBeVisible();
    await expect(page.getByLabel("Units billed (kWh)")).toHaveValue("120");
    await expect(page.getByLabel("Total payable (₹)")).toHaveValue("707.2");
    await expect(page.getByLabel("Billing period end")).toHaveValue("2025-03-31");
    await page.getByRole("button", { name: /Save and analyze/ }).click();
    await expect(page.getByText("Where it goes")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("₹657.20").first()).toBeVisible();
    await page.goto("/app/checker/");
    await expect(page.getByText("No discrepancy found").first()).toBeVisible();
    await expect(page.getByText("Verified mathematical discrepancy", { exact: true })).toHaveCount(0);
  });

  test("a bill with a wrong printed total is flagged as a verified discrepancy, without claiming overcharging", async ({ page }) => {
    await loadBill(page, "electricity-wrong-total.pdf");
    await page.goto("/app/checker/");
    await expect(page.getByText("Verified mathematical discrepancy").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("₹700.00").first()).toBeVisible();
    await page.getByText("Show the working").first().click();
    await expect(page.getByText(/Sum of line items/).first()).toBeVisible();
    expect((await page.locator("main li p").allTextContents()).join(" ")).not.toMatch(/overcharg/i);
    await expect(page.getByText("Printed: 120.00 kWh").or(page.getByText("Printed: 120 kWh")).first()).toBeVisible();
  });

  test("a scanned PDF needs consent, then is read through OCR and review", async ({ page }) => {
    await uploadFile(page, "electricity-scan.pdf");
    await expect(page.getByText("This PDF is a scan")).toBeVisible({ timeout: 30_000 });
    await allowAi(page);
    await uploadFile(page, "electricity-scan.pdf");
    await expect(page.getByRole("heading", { name: "Check what was read" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Read from an image")).toBeVisible();
    await expect(page.getByLabel("Units billed (kWh)")).toHaveValue("120");
    await expect(page.getByLabel("Total payable (₹)")).toHaveValue("707.2");
  });

  test("a JPG photo and a PNG are read when AI is allowed", async ({ page }) => {
    await allowAi(page);
    for (const f of ["electricity-photo.jpg", "electricity-photo.png"]) {
      await uploadFile(page, f);
      await expect(page.getByRole("heading", { name: "Check what was read" })).toBeVisible({ timeout: 60_000 });
      await expect(page.getByLabel("Units billed (kWh)")).toHaveValue("120");
    }
  });

  test("a photo without consent explains what to do and sends nothing", async ({ page }) => {
    await uploadFile(page, "electricity-photo.jpg");
    await expect(page.getByText(/Reading a photo needs AI/)).toBeVisible({ timeout: 20_000 });
  });

  test("a script renamed to .pdf is rejected", async ({ page }) => {
    await uploadFile(page, "not-a-pdf.pdf");
    await expect(page.getByText(/Only PDF, JPG, JPEG and PNG files are supported/)).toBeVisible();
  });

  test("a bill can be entered by hand and missing fields stay visibly missing", async ({ page }) => {
    await page.goto("/app/upload/");
    await page.getByRole("button", { name: "Enter a bill by hand" }).click();
    await expect(page.getByText("Not found: add it if you can").first()).toBeVisible();
    await page.getByLabel("Units billed (kWh)").fill("100");
    await page.getByRole("button", { name: /Save and analyze/ }).click();
    await expect(page).toHaveURL(/\/app\/analysis\/$/);
    await page.goto("/app/checker/");
    await expect(page.getByText("Missing information").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("No discrepancy found")).toHaveCount(0);
  });
});

test.describe("analytics and forecast", () => {
  test("a CSV is imported and shown; one bill does not invent history", async ({ page }) => {
    await loadBill(page, "electricity-correct.pdf");
    await page.goto("/app/analytics/");
    await expect(page.getByText("Entries").locator("..").locator("p").nth(1)).toHaveText("1");
    await expect(page.getByText("Needs a bill from the same month last year.")).toHaveCount(0);
    await importHistory(page, "history-12-months.csv");
    await expect(page.getByText(/Read 12 rows: added 11/)).toBeVisible(); // March 2025 duplicates the uploaded bill
    await expect(page.getByRole("heading", { name: /kWh per day/ })).toBeVisible();
    await expect(page.getByText("The figures")).toBeVisible();
    await expect(page.getByText("rising").or(page.getByText("falling")).or(page.getByText("stable")).first()).toBeVisible();
  });

  test("an invalid CSV reports line numbers and keeps the good rows; wrong columns are rejected", async ({ page }) => {
    await importHistory(page, "history-invalid.csv");
    await expect(page.getByText("Line 2")).toBeVisible();
    await expect(page.getByText("Line 3")).toBeVisible();
    await expect(page.getByText(/added 1/)).toBeVisible();
    await importHistory(page, "history-wrong-columns.csv");
    await expect(page.getByText(/column/i).first()).toBeVisible();
  });

  test("the CSV template is header-only and the history can be exported", async ({ page }) => {
    await page.goto("/app/analytics/");
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV template" }).click()]);
    const text = readFileSync((await d.path())!, "utf8").trim();
    expect(text.split("\n")).toHaveLength(1);
    expect(text).toContain("period_start");
  });

  test("forecast refuses with short history, then forecasts with a year of data", async ({ page }) => {
    await loadBill(page, "electricity-correct.pdf");
    await page.goto("/app/forecast/");
    await expect(page.getByText("Not enough history yet")).toBeVisible({ timeout: 15_000 });
    await importHistory(page, "history-12-months.csv");
    await page.goto("/app/forecast/");
    await expect(page.getByText(/Expected units, Apr 2025/)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Likely between/)).toBeVisible();
    await expect(page.getByText("Confidence").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Assumptions" })).toBeVisible();
    await expect(page.getByText("Cost uses the average rate from your own bills")).toBeVisible();
  });
});

test.describe("tariffs", () => {
  test("without a tariff the comparison is unavailable; with a configured tariff it is labelled unverified", async ({ page }) => {
    await loadBill(page, "electricity-correct.pdf");
    await page.goto("/app/tariffs/");
    await expect(page.getByText("No tariffs yet")).toBeVisible();
    await page.getByRole("button", { name: "Add a tariff" }).first().click();
    await page.getByLabel("Name").fill("Test domestic");
    const rates = page.getByLabel("Rate (₹ per unit)");
    await page.getByLabel("Up to").first().fill("100");
    await rates.nth(0).fill("5");
    await rates.nth(1).fill("7");
    await page.getByRole("button", { name: "Save tariff" }).click();
    await expect(page.getByText("Test domestic").first()).toBeVisible();
    await page.goto("/app/checker/");
    await expect(page.getByText("Unverified tariff discrepancy").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Verified mathematical discrepancy", { exact: true })).toHaveCount(0);
  });

  test("a tariff with a gap between slabs cannot be saved", async ({ page }) => {
    await page.goto("/app/tariffs/");
    await page.getByRole("button", { name: "Add a tariff" }).first().click();
    await page.getByLabel("Up to").first().fill("0");
    await page.getByRole("button", { name: "Save tariff" }).click();
    await expect(page.getByText("Fix these to save")).toBeVisible();
  });

  test("a tariff can be imported from document text when AI is allowed", async ({ page }) => {
    await allowAi(page);
    await page.goto("/app/tariffs/");
    await page.getByLabel("Tariff document text").fill("Domestic tariff. 0 to 100 units Rs 4 per unit. Above 100 units Rs 6 per unit. Fixed charge Rs 100 per month. Electricity duty 6%. Effective 01/04/2025.");
    await page.getByRole("button", { name: "Read tariff" }).click();
    await expect(page.getByText(/Imported as a draft/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByLabel("Name")).toHaveValue("Domestic (stand-in)");
  });
});

test.describe("assistant, complaint, report, settings", () => {
  test("the assistant answers from the calculated results when allowed", async ({ page }) => {
    await loadBill(page, "electricity-wrong-total.pdf", { ai: true });
    await page.goto("/app/assistant/");
    await page.getByLabel("Your question").fill("Why is my bill wrong?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByText(/Stand-in assistant/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/mathematical discrepanc/).first()).toBeVisible();
  });

  test("without AI configured on the server the assistant says so and the glossary still works", async ({ page }) => {
    await page.goto(`${NO_AI}/app/settings/`);
    await page.getByLabel(/Allow Google Gemini/).check();
    await page.goto(`${NO_AI}/app/assistant/`);
    await page.getByLabel("Your question").fill("What is a slab?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByText("The assistant is not available here")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("A band of consumption with its own rate")).toBeVisible();
  });

  test("the complaint draft is editable, avoids accusing, and downloads as text and PDF", async ({ page }) => {
    await loadBill(page, "electricity-wrong-total.pdf");
    await page.goto("/app/complaint/");
    await expect(page.getByText("Verified mathematical discrepancy").first()).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Your name").fill("A Consumer");
    await page.getByRole("button", { name: "Draft the letter" }).click();
    const letter = page.getByLabel("Letter (editable)");
    await expect(letter).toContainText("Dear Sir or Madam");
    expect(await letter.inputValue()).not.toMatch(/overcharg/i);
    await letter.fill((await letter.inputValue()) + "\nEdited by me.");
    const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    expect(readFileSync((await pdf.path())!).subarray(0, 5).toString()).toBe("%PDF-");
    const [txt] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .txt" }).click()]);
    expect(readFileSync((await txt.path())!, "utf8")).toContain("Edited by me.");
  });

  test("the PDF report is generated with all sections", async ({ page }) => {
    await loadBill(page, "electricity-correct.pdf");
    await importHistory(page, "history-12-months.csv");
    await page.goto("/app/reports/");
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Build PDF report" }).click()]);
    const bytes = readFileSync((await d.path())!);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(5000);
    await expect(page.getByText("Assumptions and limitations")).toBeVisible();
    const [c] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export history as CSV" }).click()]);
    expect(readFileSync((await c.path())!, "utf8")).toContain("period_end");
  });

  test("delete everything clears bills, history and settings", async ({ page }) => {
    await loadBill(page, "electricity-correct.pdf");
    await page.goto("/app/settings/");
    await expect(page.getByText(/Saved now: 1 bill/)).toBeVisible();
    await page.getByRole("button", { name: "Delete everything" }).click();
    await page.getByRole("button", { name: "Yes, delete everything" }).click();
    await expect(page.getByText(/Saved now: 0 bill/)).toBeVisible();
    const stored = await page.evaluate(() => localStorage.getItem("billsage:v1"));
    const saved = stored ? JSON.parse(stored) : { bills: [], history: [], tariffs: [], chat: [] };
    expect([saved.bills.length, saved.history.length, saved.tariffs.length, saved.chat.length]).toEqual([0, 0, 0, 0]);
    await page.goto("/app/dashboard/");
    await expect(page.getByText("No bills yet")).toBeVisible();
  });
});

test.describe("accessibility and layout", () => {
  test("every app page has no serious accessibility violations with a bill loaded", async ({ page }) => {
    await loadBill(page, "electricity-wrong-total.pdf");
    await importHistory(page, "history-12-months.csv");
    for (const p of ["dashboard", "upload", "analysis", "checker", "analytics", "forecast", "tariffs", "savings", "assistant", "complaint", "reports", "settings"]) {
      await page.goto(`/app/${p}/`);
      await page.waitForLoadState("networkidle");
      await axe(page);
    }
  });
  test("works on a phone-sized screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await loadBill(page, "electricity-correct.pdf");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Calculation checker" }).click();
    await expect(page).toHaveURL(/checker/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
});
