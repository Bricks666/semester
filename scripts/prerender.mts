import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { build, createServer } from 'vite';
import { withPageMetadata } from './page-metadata.ts';

const compiledTheme = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  build: {
    write: false,
    lib: { entry: 'src/theme-bootstrap.ts', name: 'SemesterTheme', formats: ['iife'] },
    minify: true,
  },
});
const themeScript = (Array.isArray(compiledTheme) ? compiledTheme : [compiledTheme])
  .flatMap(result => 'output' in result ? result.output : [])
  .flatMap(chunk => chunk.type === 'chunk' && chunk.isEntry ? [chunk.code] : [])[0];
if (!themeScript || /<\/script/i.test(themeScript)) {
  throw Error('Could not generate an inline color-scheme script.');
}

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
try {
  const { renderWorkspace, renderExampleDocument } = await vite.ssrLoadModule('/scripts/prerender-entry.ts');
  const { base } = vite.config;
  const html = await readFile('dist/index.html', 'utf8');
  // Vite emits one shared stylesheet. Embed it before the service worker inventories the build.
  const stylesheet = html.match(/<link\b(?=[^>]*\brel="stylesheet")(?=[^>]*\bhref="([^"<>]+\.css)")[^>]*>/);
  if (!stylesheet || !stylesheet[1].startsWith(base + 'assets/')) throw Error('Could not find the generated stylesheet to inline.');
  const stylesheetFile = `dist/${stylesheet[1].slice(base.length)}`;
  const css = await readFile(stylesheetFile, 'utf8');
  if (/<\/style/i.test(css)) throw Error('The generated stylesheet contains an HTML closing style tag.');
  const themeMarker = '<!-- INITIAL_COLOR_SCHEME -->';
  if (!html.includes(themeMarker)) throw Error('Could not find the color-scheme script marker.');
  const shell = html
    .replace(themeMarker, () => `<script>${themeScript}</script>`)
    .replace(stylesheet[0], () => `<style>${css}</style>`);
  const root = '<div id="workspace-root" style="display:contents"></div>';
  if (!shell.includes(root)) throw Error('Could not find the workspace HTML to pre-render.');
  const workspace = withPageMetadata(shell, 'workspace').replace(root, () =>
    `<div id="workspace-root" style="display:contents" data-prerendered>${renderWorkspace()}</div>`,
  );
  await writeFile('dist/index.html', workspace);
  // GitHub Pages serves this document for unknown paths, keeping the URL intact.
  await writeFile('dist/404.html', workspace);
  const manifestPath = 'dist/manifest.webmanifest';
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.id = manifest.start_url = manifest.scope = base;
  manifest.icons = manifest.icons.map((icon: { src: string }) => ({ ...icon, src: base + icon.src.replace(/^\//, '') }));
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  await mkdir('dist/example', { recursive: true });
  await writeFile('dist/example/index.html', renderExampleDocument(shell));
  await unlink(stylesheetFile);
} finally {
  await vite.close();
}
