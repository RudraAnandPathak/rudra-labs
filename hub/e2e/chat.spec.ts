import { expect, test } from '@playwright/test';

test('chat widget opens, sends, shows the reply, and closes with Escape', async ({ page }) => {
  await page.route('**/api/chat', async (route) => {
    const body = route.request().postDataJSON() as { messages: { role: string; content: string }[] };
    expect(body.messages.at(-1)?.content).toBe('What is Rudra Labs?');
    await route.fulfill({ json: { ok: true, reply: 'Rudra Labs is an independent technology initiative.' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ask Rudra Labs' }).click();
  const dialog = page.getByRole('dialog', { name: 'Rudra Labs assistant' });
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: 'What is Rudra Labs?' }).click();
  await expect(dialog.getByText('Rudra Labs is an independent technology initiative.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('chat widget shows a friendly error when the API fails', async ({ page }) => {
  await page.route('**/api/chat', (route) => route.fulfill({ status: 429, json: { ok: false, error: 'The assistant is busy right now (free-tier limit). Please try again in a minute.' } }));
  await page.goto('/about/');
  await page.getByRole('button', { name: 'Ask Rudra Labs' }).click();
  await page.getByLabel('Your message').fill('hello');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('busy right now');
});

test('chat widget is usable on mobile without overflow', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Ask Rudra Labs' }).click();
  const box = await page.getByRole('dialog').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await ctx.close();
});

test('api: validation and method handling (no key configured)', async ({ request }) => {
  expect((await request.get('/api/chat')).status()).toBe(405);
  // Without GEMINI_API_KEY the endpoint must refuse safely, not crash.
  const res = await request.post('/api/chat', { data: { messages: [{ role: 'user', content: 'hi' }] } });
  expect([503, 502]).toContain(res.status());
  expect((await res.json()).ok).toBe(false);
});

test('chat-context.json is public and lists the registry', async ({ request }) => {
  const j = await (await request.get('/chat-context.json')).json();
  expect(j.projects.length).toBeGreaterThan(10);
  expect(JSON.stringify(j)).not.toMatch(/api[_-]?key|secret/i);
});
