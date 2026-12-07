import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const path of ["/", "/featured", "/shortlist", "/ntu", "/ntu/programmes/pg-ntu-dsai", "/universities", "/universities/toronto", "/universities/ucl", "/universities/delft", "/universities/cambridge", "/scholarships", "/compare?ids=toronto,mit,tum", "/analyzer", "/planner", "/counselor", "/tools/cost", "/tools/map", "/countries", "/data-quality", "/privacy", "/about"]) {
  test(`axe: no serious or critical violations on ${path}`, async ({ page }) => {
    await page.goto(path); await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

test("axe: planner with an application, reminders and the calendar view", async ({ page }) => {
  await page.goto("/planner");
  await page.getByLabel("University").first().selectOption("toronto");
  await page.getByRole("button", { name: "Add application" }).click();
  await page.getByText("Calendar", { exact: true }).click();
  await page.getByRole("button", { name: /\d{4}/ }).first().click();
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
});
