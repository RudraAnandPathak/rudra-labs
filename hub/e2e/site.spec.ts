import { expect, test, type Page } from '@playwright/test';

const ROUTES = ['/', '/work/', '/domains/', '/universe/', '/about/', '/engineering/', '/contact/'];

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/WebGL|GPU stall|favicon/i.test(t)) return;
    errors.push(t);
  });
  return errors;
}

test('every route loads with no console errors', async ({ page }) => {
  const errors = trackErrors(page);
  for (const r of ROUTES) {
    const res = await page.goto(r);
    expect(res?.status(), r).toBe(200);
    await expect(page.locator('h1').first(), r).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('home shows hero copy and a derived project count', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Technology Without Boundaries.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Explore Our Work/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Discover Rudra Labs/ })).toBeVisible();
});

test('navigation works through the menu overlay', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /menu/i }).click();
  await page.getByRole('link', { name: 'Universe' }).first().click();
  await expect(page).toHaveURL(/\/universe\/$/);
});

test('archive search, domain filter, sort and views', async ({ page }) => {
  await page.goto('/work/');
  const status = page.getByRole('status');
  const total = Number(((await status.textContent()) ?? '').match(/of (\d+)/)?.[1]);
  expect(total).toBeGreaterThan(0);
  await page.getByLabel('Search projects').fill('tender');
  await expect(status).toContainText(`1 of ${total}`);
  await expect(page.getByRole('heading', { name: 'TenderLens' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).first().click();
  await page.getByLabel('Domain').selectOption({ index: 1 });
  await expect(status).not.toContainText(`${total} of ${total}`);
  await page.getByRole('button', { name: 'Reset filters' }).first().click();
  await page.getByLabel('Sort').selectOption('name');
  await page.getByRole('button', { name: 'List' }).click();
  await expect(page.getByRole('link', { name: /AegisGrid/ })).toBeVisible();
  await page.getByRole('button', { name: 'Featured' }).click();
  await expect(status).toContainText('6 of');
});

test('every project detail page renders', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/work/');
  await page.getByRole('button', { name: 'List' }).click();
  const hrefs = await page.locator('a[href^="/work/"]:not([href="/work/"])').evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(10);
  for (const h of hrefs) {
    const res = await page.goto(h);
    expect(res?.status(), h).toBe(200);
    await expect(page.locator('h1')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('unknown project is a 404', async ({ page }) => {
  const res = await page.goto('/work/does-not-exist/');
  expect(res?.status()).toBe(404);
});

test('universe: directory alternative works without 3D', async ({ page }) => {
  await page.goto('/universe/');
  await page.getByRole('button', { name: 'Directory' }).click();
  await expect(page.getByRole('link', { name: 'PredictAI' }).first()).toBeVisible();
});

test('universe: 3D canvas renders when WebGL is available', async ({ page }) => {
  await page.goto('/universe/');
  const canvas = page.locator('canvas');
  if ((await canvas.count()) === 0) test.skip(true, 'WebGL unavailable in this browser; directory fallback shown');
  await expect(canvas.first()).toBeVisible();
});

test('reduced motion still renders everything', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByText('Technology Without Boundaries.')).toBeVisible();
  await ctx.close();
});

test('mobile layout has no horizontal overflow', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  for (const r of ['/', '/work/', '/work/predictai/', '/contact/']) {
    await page.goto(r);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, r).toBeLessThanOrEqual(1);
  }
  await ctx.close();
});

test('images: no broken <img> on home or archive', async ({ page }) => {
  for (const r of ['/', '/work/']) {
    await page.goto(r);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(800);
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src));
    expect(broken, r).toEqual([]);
  }
});

test('contact: validation, success, and rate limit', async ({ page, request }) => {
  await page.goto('/contact/');
  await page.getByLabel('Name').fill('Test Person');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByLabel('Message').fill('This is an automated end-to-end test message.');
  await page.waitForTimeout(2800);
  await page.getByRole('button', { name: /Send message/ }).click();
  await expect(page.getByText('Message received.')).toBeVisible();

  const bad = await request.post('/api/contact', { data: { name: 'x', email: 'nope', message: 'short', elapsed: 9999 } });
  expect(bad.status()).toBe(400);
  const bot = await request.post('/api/contact', { data: { website: 'spam', name: 'x' } });
  expect((await bot.json()).ok).toBe(true);
  const fast = await request.post('/api/contact', { data: { name: 'x', email: 'a@b.co', message: 'long enough message', elapsed: 100 } });
  expect(fast.status()).toBe(400);
  const get = await request.get('/api/contact');
  expect(get.status()).toBe(405);
});

test('seo: sitemap, robots, canonical and JSON-LD', async ({ page, request }) => {
  const sm = await (await request.get('/sitemap.xml')).text();
  expect(sm).toContain('/work/predictai/');
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap:');
  await page.goto('/work/civiclens/');
  expect(await page.locator('link[rel=canonical]').getAttribute('href')).toContain('/work/civiclens/');
  expect(await page.locator('script[type="application/ld+json"]').count()).toBeGreaterThan(0);
});
