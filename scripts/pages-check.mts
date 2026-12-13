import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { chromium } from '@playwright/test';

const base = '/semester/';
const output = new URL('../dist/', import.meta.url);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

// Serve unknown paths the way GitHub Pages does: a 404 document at the original URL.
const server = createServer(async (request, response) => {
  const path = new URL(request.url ?? '/', 'http://localhost').pathname;
  if (!path.startsWith(base)) { response.writeHead(404).end(); return; }
  const relative = path.slice(base.length) || 'index.html';
  const file = relative.endsWith('/') ? relative + 'index.html' : relative;
  try {
    const body = await readFile(new URL(file, output));
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    const body = await readFile(new URL('404.html', output));
    response.writeHead(404, { 'Content-Type': types['.html'] }).end(body);
  }
});

await new Promise<void>((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
try {
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}${base}`;
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const publicUrl = 'https://bricks666.github.io/semester/';
    const metadata = await browser.newContext({ javaScriptEnabled: false });
    const staticPage = await metadata.newPage();
    for (const [path, type] of [['', 'WebApplication'], ['example/', 'WebPage']]) {
      assert.equal((await staticPage.goto(url + path))?.status(), 200);
      assert.equal(await staticPage.locator('link[rel=canonical]').getAttribute('href'), publicUrl + path);
      assert.equal(await staticPage.locator('meta[property="og:url"]').getAttribute('content'), publicUrl + path);
      assert.equal(await staticPage.locator('meta[property="og:title"]').getAttribute('content'), await staticPage.title());
      assert.equal(await staticPage.locator('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image');
      assert.equal(await staticPage.locator('meta[property="og:image"]').getAttribute('content'), publicUrl + 'social-preview.jpg');
      const schema = JSON.parse((await staticPage.locator('script[type="application/ld+json"]').textContent())!);
      assert.equal(schema['@context'], 'https://schema.org');
      assert.equal(schema['@type'], type);
      assert.equal(schema.url, publicUrl + path);
    }
    const preview = await staticPage.request.get(url + 'social-preview.jpg');
    assert.equal(preview.status(), 200);
    assert.equal(preview.headers()['content-type'], 'image/jpeg');
    await metadata.close();
    await page.goto(url);
    const icon = await page.locator('link[rel=icon]').getAttribute('href');
    assert.equal(icon, base + 'icon.svg');
    const manifestUrl = await page.locator('link[rel=manifest]').getAttribute('href');
    assert.equal(manifestUrl, base + 'manifest.webmanifest');
    const manifest = await (await page.request.get(url + 'manifest.webmanifest')).json();
    assert.equal(manifest.scope, base);
    assert.equal(manifest.start_url, base);
    assert.equal(manifest.icons[0].src, base + 'icon.svg');
    await page.getByRole('button', { name: 'Explore the example program' }).click();
    await page.locator('nav [data-view=canvas]').click();
    await page.locator('[data-card="6103"] [data-focus]').click();
    const deepLink = page.url();
    assert.match(new URL(deepLink).pathname, /^\/semester\/programs\/[^/]+\/canvas$/);
    assert.equal(new URL(deepLink).searchParams.get('course'), '6103');

    await page.locator('.program-actions-trigger').click();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const shareLink = new URL(await page.getByRole('textbox', { name: 'Share link' }).inputValue());
    assert.match(shareLink.hash, /^#transfer=1\./);
    shareLink.hash = '';
    assert.equal(shareLink.href, url);
    const sharePreview = await page.request.get(shareLink.href);
    assert.equal(sharePreview.status(), 200);
    const shareHtml = await sharePreview.text();
    assert.match(shareHtml, /<meta property="og:title" content="Semester — Course planner">/);
    assert.match(shareHtml, /<meta property="og:description"/);
    assert.match(shareHtml, /<meta property="og:image"/);
    await page.getByRole('button', { name: 'Close transfer dialog' }).click();

    const direct = await browser.newContext({ serviceWorkers: 'block' });
    const saved = await page.evaluate(() => localStorage.getItem('semester.workspace.v1'));
    await direct.addInitScript(value => { if (value) localStorage.setItem('semester.workspace.v1', value); }, saved);
    const directPage = await direct.newPage();
    assert.equal((await directPage.goto(deepLink))?.status(), 404);
    await directPage.getByRole('region', { name: 'Course details' }).getByRole('heading', { name: 'Engineering Mathematics 1.1' }).waitFor();
    await direct.close();

    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    assert.equal(scope, url);
    await context.setOffline(true);
    await page.reload();
    await page.locator('#details h3').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('course'), '6103');
    assert.deepEqual(errors, []);
    console.log('PASS: GitHub Pages project path, social metadata and JSON-LD, manifest and worker scope, direct links via 404.html, and offline reload.');
  } finally {
    await browser.close();
  }
} finally {
  server.closeAllConnections();
  await new Promise<void>(resolve => server.close(() => resolve()));
}
