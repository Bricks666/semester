import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const root = await page.goto('http://localhost:4173/');
  assert.equal(root.status(), 200);
  assert.equal(await page.locator('link[rel="stylesheet"]').count(), 0);
  assert.ok(await page.locator('head style').count());
  assert.ok(await page.getByRole('heading', { name: 'A clear path starts here.' }).isVisible());
  const example = await page.goto('http://localhost:4173/example/');
  assert.equal(example.status(), 200);
  assert.equal(await page.locator('link[rel="stylesheet"]').count(), 0);
  assert.ok(await page.locator('head style').count());
  assert.equal(await page.locator('script[src]').count(), 0);
  assert.ok(await page.getByRole('heading', { name: 'Schedule & workload' }).count());
  assert.ok(await page.locator('.semester-schedule-table tbody tr').count());
  const deepLink = await page.goto('http://localhost:4173/programs/local-only/canvas?course=6104');
  assert.equal(deepLink.status(), 200);
  assert.ok(await page.getByRole('heading', { name: 'A clear path starts here.' }).isVisible());
  const themeContext = await browser.newContext({ colorScheme: 'dark', serviceWorkers: 'block' });
  await themeContext.route('**/assets/*.js', route => route.abort());
  const themePage = await themeContext.newPage();
  await themePage.goto('http://localhost:4173/');
  assert.equal(await themePage.locator('html').getAttribute('data-theme'), 'dark');
  await themePage.evaluate(() => localStorage.setItem('semester.workspace.v1', JSON.stringify({ theme: 'light' })));
  await themePage.reload();
  assert.equal(await themePage.locator('html').getAttribute('data-theme'), 'light');
  await themePage.goto('http://localhost:4173/example/');
  assert.equal(await themePage.locator('html').getAttribute('data-theme'), 'light');
  await themePage.evaluate(() => localStorage.setItem('semester.workspace.v1', 'invalid'));
  await themePage.reload();
  assert.equal(await themePage.locator('html').getAttribute('data-theme'), 'dark');
  console.log('PASS: pre-rendered shell, inline CSS and color-scheme logic, and static fallback for local program URLs.');
} finally {
  await browser.close();
}
