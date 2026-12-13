import { transformWithOxc } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const output = 'dist';
const excluded = new Set(['/sw.js', '/_redirects', '/404.html', '/social-preview.jpg']);
const assets = readdirSync(output, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).slice(output.length))
  .filter(path => !excluded.has(path) && !/\.(map|br|gz)$/.test(path))
  .sort();
const digest = createHash('sha256');
for (const path of assets) digest.update(path).update(readFileSync(output + path));
const source = readFileSync(new URL('../worker/sw.ts', import.meta.url), 'utf8');
const cache = `semester-shell-${digest.update(source).digest('hex').slice(0, 12)}`;
const worker = source
  .replace("'semester-shell-v1'", JSON.stringify(cache))
  .replace('/* BUILD_ASSETS */ []', JSON.stringify(assets));
const { code } = await transformWithOxc(worker, 'sw.ts');
writeFileSync(join(output, 'sw.js'), code);
