import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, type Page } from '@playwright/test';

const url = process.env.SEMESTER_TEST_URL ?? 'http://localhost:4173/';
const raw = JSON.parse(await readFile(new URL('../program-examine.json', import.meta.url), 'utf8'));
const second = structuredClone(raw);
second.program.nameEng = 'Mathematics';
const secret = 'test-only-password';
const account = {
  programs: [{ id: 356, nameEng: 'Computer Science' }, { id: 42, name: 'მათემატიკა', nameEng: 'Mathematics' }],
  currentProgram: { id: 356 }, email: 'private-student@example.com',
};
const token = (data: unknown) => `header.${Buffer.from(JSON.stringify(data)).toString('base64url')}.signature`;
const accessToken = token(account);
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  let loginMode: 'success' | 'bad' | 'sms' | 'empty' | 'stall' = 'success';
  let release: (() => void) | undefined;
  let stalledProgram: number | undefined;
  let onCatalogStall: (() => void) | undefined;
  let releaseCatalog: (() => void) | undefined;
  const failed = new Set<number>();
  const invalid = new Set<number>();
  const requested: number[] = [];
  let logins = 0;
  await context.route('https://vici.gtu.ge/**', async route => {
    const request = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,authorization' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const body = request.postDataJSON();
    assert.equal(request.method(), 'POST');
    if (request.url().endsWith('/student/login')) {
      logins++;
      assert.equal(body.username, 'student');
      assert.equal(body.password, secret);
      if (loginMode === 'stall') await new Promise<void>(resolve => { release = resolve; });
      if (loginMode === 'bad') return route.fulfill({ json: { result: 'no', error: secret }, headers });
      if (loginMode === 'sms' && body.smsCode !== '123456') return route.fulfill({ json: { result: 'sms', smsTime: 60 }, headers });
      return route.fulfill({ json: { result: 'yes', token: loginMode === 'empty' ? token({ programs: [] }) : accessToken }, headers });
    }
    assert.equal(request.url(), 'https://vici.gtu.ge/student/program/get');
    assert.equal(request.headers().authorization, `Bearer ${accessToken}`);
    requested.push(body.id);
    if (body.id === stalledProgram) {
      await new Promise<void>(resolve => { releaseCatalog = resolve; onCatalogStall?.(); });
    }
    if (failed.delete(body.id)) return route.fulfill({ status: 503, json: { error: secret }, headers });
    if (invalid.has(body.id)) return route.fulfill({ json: { modules: [] }, headers });
    const catalog = body.id === 356 ? raw : second;
    return route.fulfill({ json: { ...catalog, token: accessToken, student: account }, headers });
  });

  const open = () => page.locator('.sidebar').getByRole('button', { name: 'Import from university', exact: true }).click();
  const dialog = () => page.getByRole('dialog', { name: 'Import from university', exact: true });
  const fillCredentials = async (target: Page = page) => {
    await target.getByLabel('Username', { exact: true }).fill('student');
    await target.getByLabel('Password', { exact: true }).fill(secret);
  };
  const connect = async () => { await fillCredentials(); await dialog().getByRole('button', { name: 'Connect', exact: true }).click(); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('semester.workspace.v1') ?? '{}'));

  await page.goto(url);
  await open();
  assert.equal(await dialog().getByRole('combobox', { name: 'Service', exact: true }).inputValue(), 'ini');
  assert.equal(await dialog().getByRole('combobox', { name: 'University', exact: true }).inputValue(), 'gtu');
  assert.equal(await page.getByLabel('Username', { exact: true }).evaluate(element => document.activeElement === element), true);
  loginMode = 'bad';
  await connect();
  await dialog().getByRole('alert').filter({ hasText: /Sign-in failed/ }).waitFor();
  assert.ok(!(await dialog().innerText()).includes(secret));
  assert.equal((await saved()).programs?.length ?? 0, 0);
  await page.keyboard.press('Escape');
  await dialog().waitFor({ state: 'detached' });
  assert.equal(await page.locator('.sidebar').getByRole('button', { name: 'Import from university', exact: true }).evaluate(element => document.activeElement === element), true);

  // Existing plans must survive failed downloads and a subsequent successful import.
  await page.getByRole('button', { name: 'Explore the example program' }).click();
  await page.locator('.overview').waitFor();
  const original = (await saved()).programs[0];
  const originalUrl = page.url();
  loginMode = 'sms';
  failed.add(42);
  await open();
  await connect();
  await dialog().getByLabel('SMS verification code', { exact: true }).waitFor();
  const beforeRequest = logins;
  await dialog().getByRole('button', { name: 'Send SMS code', exact: true }).click();
  await dialog().getByRole('status').filter({ hasText: /Verification code requested/ }).waitFor();
  assert.equal(logins, beforeRequest + 1);
  const beforeCode = logins;
  await dialog().getByLabel('SMS verification code', { exact: true }).fill('000000');
  await dialog().getByRole('button', { name: 'Verify', exact: true }).click();
  await dialog().getByRole('alert').filter({ hasText: /code/i }).waitFor();
  assert.equal(logins, beforeCode + 1);
  await dialog().getByLabel('SMS verification code', { exact: true }).fill('123456');
  await dialog().getByRole('button', { name: 'Verify', exact: true }).click();
  await dialog().getByRole('button', { name: 'Retry Mathematics', exact: true }).waitFor();
  assert.equal(await dialog().getByRole('button', { name: 'Import all programs', exact: true }).isDisabled(), true);
  assert.deepEqual((await saved()).programs, [original]);
  assert.equal(page.url(), originalUrl);
  assert.equal(await dialog().getByLabel('Password', { exact: true }).count(), 0);
  await dialog().getByRole('button', { name: 'Retry Mathematics', exact: true }).click();
  await dialog().getByText(/2 programs ready/).waitFor();
  assert.equal(await dialog().getByRole('button', { name: 'Import all programs', exact: true }).isEnabled(), true);
  assert.deepEqual([...new Set(requested)].sort((a, b) => a - b), [42, 356]);
  await page.screenshot({ path: '/tmp/semester-university-preview.png', fullPage: true });
  await dialog().getByRole('button', { name: 'Import all programs', exact: true }).click();
  await dialog().waitFor({ state: 'detached' });
  let workspace = await saved();
  assert.equal(workspace.programs.length, 3);
  assert.deepEqual(workspace.programs[0], original);
  assert.equal(workspace.programs[1].raw.program.nameEng, 'Computer Science');
  assert.equal(workspace.programs[2].raw.program.nameEng, 'Mathematics');
  assert.equal(workspace.activeId, workspace.programs[1].id);
  assert.equal(await page.locator('.header-program h2').innerText(), 'Computer Science');
  for (const value of [secret, accessToken, 'private-student@example.com']) assert.ok(!JSON.stringify(workspace).includes(value));
  assert.deepEqual(workspace.programs[1].raw.conditionsEng['6104'], ['[6103] Engineering Mathematics 1.1']);
  assert.equal(workspace.programs[1].raw.modules[0].groups[0].books.length, raw.modules[0].groups[0].books.length);
  await page.reload();
  await page.locator('.overview').waitFor();
  assert.equal(await page.locator('[data-program]').count(), 3);

  // A malformed second catalog must not import only the first program.
  loginMode = 'success';
  invalid.add(42);
  await open();
  await connect();
  await dialog().getByRole('button', { name: 'Retry Mathematics', exact: true }).waitFor();
  assert.equal(await dialog().getByRole('button', { name: 'Import all programs', exact: true }).isDisabled(), true);
  assert.equal((await saved()).programs.length, 3);
  await dialog().getByRole('button', { name: 'Cancel', exact: true }).click();
  invalid.clear();

  // Cancelling during a catalog download must leave the workspace unchanged.
  stalledProgram = 42;
  const catalogStarted = new Promise<void>(resolve => { onCatalogStall = resolve; });
  await open();
  await connect();
  await catalogStarted;
  await dialog().getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.ok(releaseCatalog);
  releaseCatalog();
  stalledProgram = undefined;
  assert.equal((await saved()).programs.length, 3);

  // Cancelling a pending login must ignore its eventual successful response.
  loginMode = 'stall';
  await open();
  await connect();
  await dialog().getByText('Connecting…', { exact: true }).waitFor();
  await dialog().getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.ok(release);
  release();
  loginMode = 'empty';
  await open();
  assert.equal(await dialog().getByLabel('Password', { exact: true }).inputValue(), '');
  await connect();
  await dialog().getByText(/No programs are available/).waitFor();
  assert.equal((await saved()).programs.length, 3);
  await dialog().getByRole('button', { name: 'Cancel', exact: true }).click();

  // All import controls fit small screens, including dark appearance and offline state.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#theme').selectOption('dark');
  await open();
  const box = await dialog().boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: '/tmp/semester-university-mobile.png', fullPage: true });
  await context.setOffline(true);
  await dialog().getByText(/Connect to the internet/).waitFor();
  assert.equal(await dialog().getByRole('button', { name: 'Connect', exact: true }).isDisabled(), true);
  await page.keyboard.press('Escape');
  await context.setOffline(false);
  await page.setViewportSize({ width: 320, height: 568 });
  await open();
  const smallBox = await dialog().boundingBox();
  assert.ok(smallBox && smallBox.x >= 0 && smallBox.x + smallBox.width <= 320 && smallBox.y >= 0 && smallBox.y + smallBox.height <= 568);
  await page.keyboard.press('Escape');
  workspace = await saved();
  assert.equal(workspace.programs.length, 3);
  assert.deepEqual(errors, []);
  console.log('PASS: university credentials/SMS, complete program preview, retry, safe storage, existing plans, cancellation, mobile layout, focus, and offline import state.');
} finally {
  await browser.close();
}
