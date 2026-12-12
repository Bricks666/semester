import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import { compactTransfer } from '../src/model/phone-transfer.ts';

const base = 'http://localhost:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('semester.workspace.v1')).programs);
const example = JSON.parse(readFileSync(new URL('../public/example-program.json', import.meta.url), 'utf8'));
const errors = [];

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.goto(base);
  await desktop.getByRole('button', { name: 'Explore the example program' }).click();
  await desktop.locator('nav [data-view="canvas"]').click();
  await desktop.getByRole('button', { name: 'Add semester', exact: true }).click();
  await desktop.locator('#semester-dialog button[type="submit"]').click();
  await desktop.locator('#semester-dialog').waitFor({ state: 'detached' });

  await desktop.locator('.program-actions-trigger').click();
  await desktop.getByRole('button', { name: 'Export', exact: true }).click();
  await desktop.getByRole('dialog', { name: 'Export', exact: true }).waitFor();
  await desktop.getByRole('img', { name: 'Plan transfer QR code' }).waitFor();
  await desktop.getByRole('button', { name: 'Copy link', exact: true }).click();
  await desktop.getByText('Transfer link copied.').waitFor();
  const link = await desktop.evaluate(() => navigator.clipboard.readText());
  assert.match(link, /^http:\/\/localhost:4173\/#transfer=1\./);
  assert.equal(link, await desktop.getByRole('textbox', { name: 'Transfer link' }).inputValue());

  const context = await browser.newContext(devices['Pixel 7']);
  const mobile = await context.newPage();
  mobile.on('pageerror', error => errors.push(error.message));
  const requests = [];
  mobile.on('request', request => requests.push(request.url()));
  await mobile.goto(base);
  await mobile.getByRole('button', { name: 'Explore the example program' }).click();
  await mobile.locator('.overview').waitFor();
  const existing = (await saved(mobile))[0];

  await mobile.goto(link);
  await mobile.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(new URL(mobile.url()).hash, '');
  assert.deepEqual(await saved(mobile), [existing]);
  assert.ok(requests.every(url => !url.includes('#transfer=')));

  const [{ id: sourceId, name, ...plan }] = await saved(desktop);
  assert.ok(plan.raw.emptySemesters.length);
  const compact = await compactTransfer({ name, backup: { format: 'semester-backup-v5', ...plan } }, example);
  await mobile.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await mobile.goto(base + compact);
  await mobile.getByRole('button', { name: 'Import plan', exact: true }).click();
  await mobile.locator('#phone-transfer').waitFor({ state: 'detached' });
  const [original, { id: receivedId, ...received }] = await saved(mobile);
  assert.deepEqual(original, existing);
  assert.notEqual(receivedId, sourceId);
  assert.deepEqual(received, { name, ...plan });
  assert.equal(new URL(mobile.url()).hash, '');
  await mobile.reload();
  await mobile.locator('.overview').waitFor();
  assert.equal(await mobile.locator('#phone-transfer').count(), 0);

  await mobile.evaluate(() => { location.hash = '#transfer=1.invalid'; });
  await mobile.getByText(/This transfer link is invalid/).waitFor();
  assert.equal(new URL(mobile.url()).hash, '');
  assert.equal((await saved(mobile)).length, 2);

  await desktop.getByRole('button', { name: 'Close transfer dialog' }).click();
  const custom = structuredClone(example);
  custom.program.nameEng = 'Custom curriculum';
  custom.modules[0].groups[0].books[0].book.reference = randomBytes(4096).toString('hex');
  await desktop.locator('#upload').setInputFiles({
    name: 'custom.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(custom)),
  });
  await desktop.getByRole('heading', { name: 'Custom curriculum' }).waitFor();
  await desktop.locator('.program-actions-trigger').click();
  await desktop.locator('#transfer-plan').click();
  await desktop.getByRole('textbox', { name: 'Transfer link' }).waitFor();
  await desktop.getByText(/too large for a single QR code/).waitFor();
  assert.equal(await desktop.getByRole('img', { name: 'Plan transfer QR code' }).count(), 0);
  const downloadPromise = desktop.waitForEvent('download');
  await desktop.getByRole('button', { name: 'Download JSON backup' }).click();
  assert.equal((await downloadPromise).suggestedFilename(), 'custom-backup.json');

  assert.deepEqual(errors, []);
  console.log('PASS: phone transfer QR rendering, clipboard, mobile confirmation and cancellation, offline import, preserved plans, and invalid-link handling.');
} finally {
  await browser.close();
}
