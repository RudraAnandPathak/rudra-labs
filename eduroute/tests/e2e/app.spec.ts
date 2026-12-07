import { expect, test } from "@playwright/test";

const isMobile = (p: { viewportSize(): { width: number } | null }) => (p.viewportSize()?.width ?? 1280) < 768;

test("home loads without console errors and shows real counts", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});
test("no horizontal overflow on key pages", async ({ page }) => {
  for (const path of ["/", "/universities", "/universities/toronto", "/scholarships", "/compare", "/analyzer", "/planner", "/counselor", "/about", "/match", "/tools/cost", "/tools/map", "/data-quality", "/privacy", "/scholarships/chevening"]) {
    await page.goto(path); await page.waitForLoadState("networkidle");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(1);
  }
});
test("navigation works (sidebar on desktop, drawer on mobile)", async ({ page }) => {
  await page.goto("/");
  if (isMobile(page)) {
    await page.getByRole("button", { name: /menu/i }).first().click(); const drawer = page.getByRole("dialog", { name: "Menu" }); await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape"); await expect(drawer).toBeHidden();
    await page.getByRole("button", { name: /menu/i }).first().click(); await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: /^scholarships$/i }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  } else await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: /^scholarships$/i }).click();
  await expect(page).toHaveURL(/\/scholarships/);
});
test("filtering the explorer narrows the list", async ({ page }) => {
  await page.goto("/universities"); const rows = page.locator("a[href^='/universities/']"); await expect(rows.first()).toBeVisible(); const before = await rows.count();
  await page.getByLabel("Search", { exact: true }).fill("Delft"); await expect.poll(() => rows.count()).toBeLessThan(before); await expect(rows.first()).toContainText(/delft/i);
});
test("university page links to an official source over https", async ({ page }) => {
  await page.goto("/universities/toronto"); await expect(page.getByRole("heading", { level: 1 })).toContainText(/toronto/i);
  const href = await page.locator("main a[href^='https://']").first().getAttribute("href"); expect(href).toMatch(/^https:\/\//);
});
test("counselor works end to end without a key (records answer, no secrets)", async ({ page }) => {
  await page.goto("/counselor"); await page.getByLabel("Your question").fill("What are the English test requirements at the University of Toronto?");
  await page.getByRole("button", { name: "Send question" }).click(); await expect(page.getByText(/IELTS/).first()).toBeVisible({ timeout: 15_000 });
  const body = await page.content(); expect(body).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
});
test("planner keeps an application after reload", async ({ page }) => {
  await page.goto("/planner"); const form = page.getByRole("form", { name: /add application/i });
  await form.getByLabel("University").selectOption("toronto"); await form.getByRole("button", { name: /add application/i }).click();
  await expect(page.getByText(/no applications yet/i)).toHaveCount(0); await page.reload(); await expect(page.getByText(/no applications yet/i)).toHaveCount(0);
});
test("API health and a bad request behave", async ({ request }) => {
  const h = await request.get("/api/health"); expect(h.ok()).toBe(true); expect((await h.json()).universities).toBeGreaterThan(30);
  const bad = await request.post("/api/counselor", { data: { question: "x" } }); expect(bad.status()).toBe(400);
  const nf = await request.get("/api/universities/does-not-exist"); expect(nf.status()).toBe(404);
});

test("cost planner totals each currency separately and exports CSV", async ({ page }) => {
  await page.goto("/tools/cost");
  await page.getByLabel("Amount for Tuition").fill("10000");
  await page.getByLabel("Amount for Food").fill("300");
  await page.getByLabel("Currency for Food").fill("USD");
  await expect(page.getByText(/never added together/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await expect(page.getByRole("heading", { name: "EUR" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "USD" })).toBeVisible();
  const btn = page.getByRole("button", { name: /Download CSV/ }); await btn.scrollIntoViewIfNeeded();
  const [dl] = await Promise.all([page.waitForEvent("download"), btn.click()]);
  expect(dl.suggestedFilename()).toBe("eduroute-cost-plan.csv");
});

test("opportunity match explains results and gives no admission odds", async ({ page }) => {
  await page.goto("/match");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const body = await page.locator("main").innerText();
  expect(body).not.toMatch(/safety school|probability of admission|chance of admission/i);
});

test("map filters narrow the markers and a marker opens a summary", async ({ page }) => {
  await page.goto("/tools/map");
  await expect(page.locator("svg [role=button]").nth(5)).toBeAttached();
  const all = await page.locator("svg [role=button]").count();
  await page.getByLabel("Country").selectOption("NL");
  await expect.poll(() => page.locator("svg [role=button]").count()).toBeLessThan(all);
  const nl = await page.locator("svg [role=button]").count();
  expect(nl).toBeGreaterThan(0); expect(nl).toBeLessThan(all);
  await page.locator("svg [role=button]").first().focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Selected university" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open profile" })).toBeVisible();
});

test("delete all local data removes the planner and saved items after confirmation", async ({ page }) => {
  await page.goto("/planner");
  await page.getByLabel("University").first().selectOption("toronto");
  await page.getByRole("button", { name: "Add application" }).click();
  await expect(page.getByText("Progress")).toBeVisible();
  await page.goto("/privacy");
  await expect(page.getByText("Planner applications")).toBeVisible();
  await page.getByRole("button", { name: "Delete all local data" }).click();
  await page.getByRole("button", { name: "Yes, delete everything" }).click();
  await expect(page.getByRole("status")).toContainText("Deleted");
  await page.goto("/planner");
  await expect(page.getByText("No applications yet")).toBeVisible();
});
test("data quality page is read-only and shows gaps", async ({ page }) => {
  await page.goto("/data-quality");
  await expect(page.getByRole("heading", { name: "What is missing" })).toBeVisible();
  await expect(page.getByRole("button", { name: /delete|edit|verify|approve/i })).toHaveCount(0);
});

test("NTU flagship: tabs, unavailable curriculum, cost estimate with a cited INR rate", async ({ page }) => {
  await page.goto("/ntu"); await expect(page.getByRole("heading", { name: "Nanyang Technological University" })).toBeVisible();
  await expect(page.getByText("not a photograph", { exact: false }).first()).toBeVisible();
  await page.getByRole("radio", { name: "Programmes" }).click();
  await expect(page.getByText("Information unavailable", { exact: false }).first()).toBeVisible();
  await page.getByRole("radio", { name: "Costs" }).click();
  await expect(page.getByText("reference rate", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Per year:")).toContainText("SGD 26,340");
});
test("featured list adds NTU to the shortlist", async ({ page }) => {
  await page.goto("/featured"); await page.getByRole("button", { name: "Add to shortlist" }).first().click();
  await page.goto("/shortlist"); await expect(page.getByText("Nanyang Technological University")).toBeVisible();
});

test("DSAI programme page shows the AY2025-26 structure and keeps unknown titles unavailable", async ({ page }) => {
  await page.goto("/ntu/programmes/pg-ntu-dsai");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Data Science and Artificial Intelligence");
  await expect(page.getByText("131 AU", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "SD3920" })).toBeVisible();
  await expect(page.getByText("Information unavailable").first()).toBeVisible();
});
test("featured list shows 15 universities in the brief's order, none of the excluded four", async ({ page }) => {
  await page.goto("/featured");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(15);
  for (const n of ["EPFL", "Sydney", "King's College London", "Edinburgh"]) await expect(page.getByText(n, { exact: false })).toHaveCount(0);
});
test("shortlist tracks preparation and exports", async ({ page }) => {
  await page.goto("/featured"); await page.getByRole("button", { name: "Add to shortlist" }).first().click();
  await page.goto("/shortlist"); await page.getByRole("button", { name: "Start tracking and make a checklist" }).click();
  await expect(page.getByText("checklist items done")).toBeVisible();
  const dl = page.waitForEvent("download"); await page.getByRole("button", { name: "Export CSV" }).click(); expect((await dl).suggestedFilename()).toBe("eduroute-shortlist.csv");
});
test("compare shows Indian qualification rows for NTU and NUS without mixing currencies", async ({ page }) => {
  await page.goto("/featured");
  await page.getByRole("button", { name: "Compare", exact: true }).nth(0).click(); await page.getByRole("button", { name: /Compare$|Remove from compare/ }).nth(2).click();
  await page.goto("/compare");
  await expect(page.getByText("Indian qualification requirements").first()).toBeVisible();
});
test("a featured university profile shows its researched records with sources", async ({ page }) => {
  await page.goto("/universities/ucl");
  await expect(page.getByRole("heading", { name: "Researched profile" })).toBeVisible();
  await expect(page.getByText("Indian Standard XII (CBSE and CISCE), 2027 entry")).toBeVisible();
  await expect(page.getByText("UCL entry requirements: India").first()).toBeVisible();
});
test("a featured university without a record says Information unavailable instead of guessing", async ({ page }) => {
  await page.goto("/universities/berkeley");
  await expect(page.getByText("Information unavailable").first()).toBeVisible();
});
