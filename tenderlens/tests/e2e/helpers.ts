import { expect, type Page } from "@playwright/test";
import path from "node:path";

export const FX = (n: string) => path.resolve("fixtures", n);
/** Uploads a fixture on the Analyse page and returns once its analysis can be opened. */
export async function analyse(page: Page, file: string) {
  await page.goto("/app/analyse/");
  await page.setInputFiles('input[type="file"]', FX(file));
  const open = page.getByRole("link", { name: /Open analysis/ }).first();
  await expect(open).toBeVisible({ timeout: 60_000 });
  await open.click();
  await expect(page.getByRole("tablist", { name: "Tender sections" })).toBeVisible();
}
export const tab = (page: Page, name: string) => page.getByRole("tab", { name: new RegExp(`^${name}( \\(\\d+\\))?$`) });
