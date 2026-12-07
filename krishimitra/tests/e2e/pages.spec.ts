import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["app/dashboard", "app/farm", "app/crops", "app/soil", "app/plant", "app/weather", "app/irrigation", "app/fertilizer", "app/market", "app/schemes", "app/calendar", "app/economics", "app/assistant", "app/reports", "app/settings"];
const seed = { lang: "en", farm: { name: "Test farm", state: "Uttar Pradesh", district: "Lucknow", lat: 26.85, lon: 80.95, area: { value: 2, unit: "acre", customBighaM2: null }, soilType: "loam", water: "assured", crops: ["wheat"], plots: [] }, soil: { values: { ph: { value: 7.2 } }, savedAt: "2026-12-01T00:00:00Z" } };
const prep = (p: Page, lang = "en") => p.addInitScript(([s, l]) => { try { localStorage.setItem("krishimitra:v1", JSON.stringify({ ...(s as object), lang: l })); } catch { /* ignore */ } }, [seed, lang] as const);

test("landing page loads with hero and works without WebGL", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: any[]) { return /webgl/.test(t) ? null : (o as any).call(this, t, ...a); } as any; });
  await p.goto("/");
  await expect(p.getByRole("heading", { level: 1 })).toContainText("Grow Smarter");
  await expect(p.getByRole("link", { name: "Explore KrishiMitra" })).toBeVisible();
  await ctx.close();
});

for (const path of PAGES) {
  test(`${path}: loads, no console errors, passes axe`, async ({ page }) => {
    const errs: string[] = [];
    page.on("pageerror", (e) => errs.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await prep(page);
    await page.goto(`/${path}/`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 100)}`)).toEqual([]);
    expect(errs).toEqual([]);
  });
  test(`${path}: no horizontal scroll on a phone`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
    const p = await ctx.newPage(); await prep(p);
    await p.goto(`/${path}/`, { waitUntil: "networkidle" });
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await ctx.close();
  });
}

test("Hindi interface renders", async ({ page }) => {
  await prep(page, "hi"); await page.goto("/app/dashboard/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("स्वागत");
});

test("irrigation form gives an estimate", async ({ page }) => {
  await prep(page); await page.goto("/app/irrigation/", { waitUntil: "networkidle" });
  await page.getByLabel(/Reference evapotranspiration/).fill("4");
  await page.getByRole("button", { name: "Estimate water need" }).click();
  await expect(page.getByText("Irrigation to apply")).toBeVisible();
});

test("fertiliser calculator refuses to invent a requirement", async ({ page }) => {
  await prep(page); await page.goto("/app/fertilizer/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /requirement/i })).toBeVisible();
});

test("market page is honest when live prices are not connected", async ({ page }) => {
  await prep(page); await page.goto("/app/market/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Get prices" }).click();
  await expect(page.getByText("Live prices are not connected")).toBeVisible();
});

test("market CSV import shows source and dates", async ({ page }) => {
  await prep(page); await page.goto("/app/market/", { waitUntil: "networkidle" });
  const csv = "State,District,Market,Commodity,Variety,Arrival_Date,Min_Price,Max_Price,Modal_Price\nUttar Pradesh,Lucknow,Naka,Wheat,Dara,01/12/2026,2300,2500,2400\nUttar Pradesh,Kanpur,Kanpur,Wheat,Dara,01/12/2026,2250,2450,2350\n";
  await page.locator('input[type=file]').setInputFiles({ name: "prices.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("rows imported")).toBeVisible();
  await expect(page.getByRole("cell", { name: "2026-12-01" }).first()).toBeVisible();
  await expect(page.getByText(/Imported file prices.csv/)).toBeVisible();
});

test("calendar: add, tick a task, export", async ({ page }) => {
  await prep(page); await page.goto("/app/calendar/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add to calendar" }).click();
  await page.getByRole("checkbox").first().check();
  await expect(page.getByText(/1 \/ \d+ tasks done/)).toBeVisible();
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /\.ics/ }).click()]);
  expect(d.suggestedFilename()).toMatch(/\.ics$/);
});

test("economics scenario is calculated by the server", async ({ page }) => {
  await prep(page); await page.goto("/app/economics/", { waitUntil: "networkidle" });
  await page.getByLabel(/Total yield/).fill("40"); await page.getByLabel(/Selling price/).fill("2300");
  await page.getByLabel("Seed").fill("3000");
  await page.getByRole("button", { name: /Calculate and save/ }).click();
  await expect(page.getByText("Break-even price")).toBeVisible();
});

test("PDF report downloads (English and Hindi)", async ({ page }) => {
  for (const lang of ["en", "hi"]) {
    await prep(page, lang); await page.goto("/app/reports/", { waitUntil: "networkidle" });
    const [d] = await Promise.all([page.waitForEvent("download"), page.locator("li", { hasText: /Farm profile|खेत प्रोफ़ाइल/ }).getByRole("button", { name: "PDF" }).click()]);
    expect(d.suggestedFilename()).toMatch(/^krishimitra-farm-.*\.pdf$/);
    const fs = await import("node:fs"); const buf = fs.readFileSync(await d.path());
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(5000);
  }
});

test("assistant requires consent before any AI call", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("krishimitra:v1", JSON.stringify({ lang: "en" })));
  await page.goto("/app/assistant/", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: /I understand/ })).toBeVisible();
  await expect(page.getByPlaceholder("Type your question")).toHaveCount(0);
});

test("settings: delete all data", async ({ page }) => {
  await prep(page); await page.goto("/app/settings/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Delete all my data" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("All data deleted")).toBeVisible();
  expect(await page.evaluate(() => { const v = localStorage.getItem("krishimitra:v1"); return v ? JSON.parse(v).farm : null; })).toBeNull();
});

test("API: health and honest AI-not-configured", async ({ request }) => {
  expect((await (await request.get("/api/health")).json()).service).toBe("krishimitra");
  const r = await request.post("/api/assistant/chat", { data: { consent: true, lang: "en", messages: [{ role: "user", content: "hi" }] } });
  expect(r.status()).toBe(503);
  const r2 = await request.post("/api/assistant/chat", { data: { consent: false, lang: "en", messages: [{ role: "user", content: "hi" }] } });
  expect(r2.status()).toBe(400);
});
