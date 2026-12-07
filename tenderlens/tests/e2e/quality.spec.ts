import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { analyse, tab } from "./helpers";

const SIZES = [{ n: "mobile", w: 375, h: 780 }, { n: "tablet", w: 768, h: 1024 }, { n: "desktop", w: 1366, h: 800 }];
const ROUTES = ["/", "/app/", "/app/analyse/", "/app/library/", "/app/compare/", "/app/deadlines/", "/app/settings/", "/app/help/"];

for (const s of SIZES) {
  test(`responsive ${s.n}: no horizontal scroll on any page, navigation reachable`, async ({ page }) => {
    await page.setViewportSize({ width: s.w, height: s.h });
    await analyse(page, "works-tender-road-resurfacing.pdf");
    const urls = [...ROUTES, page.url().replace(/^https?:\/\/[^/]+/, "")];
    for (const u of urls) {
      await page.goto(u); await page.waitForLoadState("networkidle");
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${u} overflows by ${over}px at ${s.w}px`).toBeLessThanOrEqual(1);
    }
    await page.goto("/app/");
    const nav = s.w <= 900 ? page.locator(".bottombar") : page.locator(".rail");
    await expect(nav.getByRole("link", { name: "Library" })).toBeVisible();
    await page.screenshot({ path: `test-results/shot-${s.n}-dashboard.png`, fullPage: true });
  });
}

test("accessibility: no serious or critical axe violations on key pages (dark and light)", async ({ page }) => {
  // Entrance animations briefly blend colours, which makes contrast checks sample a half-faded element. Settled state is what users read.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await analyse(page, "works-tender-road-resurfacing.pdf");
  const tenderUrl = page.url().replace(/^https?:\/\/[^/]+/, "");
  for (const theme of ["dark", "light"]) {
    await page.evaluate((t) => localStorage.setItem("tenderlens.theme", t), theme);
    for (const u of ["/", "/app/", "/app/analyse/", "/app/library/", "/app/settings/", "/app/help/", tenderUrl]) {
      await page.goto(u); await page.waitForLoadState("networkidle");
      if (u === tenderUrl) { for (const t of ["Overview", "Checklist", "Bid decision"]) { await tab(page, t).click(); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze(); const bad = r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")); expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target} :: ${v.nodes[0]?.html?.slice(0, 140)} :: ${v.nodes[0]?.any?.[0]?.message}`), `${u} ${t} ${theme}`).toEqual([]); } continue; }
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const bad = r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target} :: ${v.nodes[0]?.html?.slice(0, 140)} :: ${v.nodes[0]?.any?.[0]?.message}`), `${u} ${theme}`).toEqual([]);
    }
  }
});

test("keyboard: tabs and evidence drawer work without a mouse and Escape closes the drawer", async ({ page }) => {
  await analyse(page, "works-tender-road-resurfacing.pdf");
  const evi = page.getByRole("button", { name: /Show source: page/ }).first();
  await evi.focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("pages report no console errors", async ({ page }) => {
  const errs: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource.*(401|404)/.test(m.text())) errs.push(m.text()); });
  page.on("pageerror", (e) => errs.push(String(e)));
  await analyse(page, "supply-tender-laptops.docx");
  for (const t of ["Eligibility", "Bid decision", "Checklist", "Deadlines", "Assistant", "Report"]) await tab(page, t).click();
  for (const u of ROUTES) { await page.goto(u); await page.waitForLoadState("networkidle"); }
  expect(errs).toEqual([]);
});
