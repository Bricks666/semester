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
  assert.ok(await page.getByRole('heading', { name: 'A clear path starts here.' }).isVisible());
  const example = await page.goto('http://localhost:4173/example/');
  assert.equal(example.status(), 200);
  assert.equal(await page.locator('script[src]').count(), 0);
  assert.ok(await page.getByRole('heading', { name: 'Schedule & workload' }).count());
  assert.ok(await page.locator('.semester-schedule-table tbody tr').count());
  const deepLink = await page.goto('http://localhost:4173/programs/local-only/canvas?course=6104');
  assert.equal(deepLink.status(), 200);
  assert.ok(await page.getByRole('heading', { name: 'A clear path starts here.' }).isVisible());
  console.log('PASS: pre-rendered shell and example with scripting disabled, and static fallback for local program URLs.');
} finally {
  await browser.close();
}
