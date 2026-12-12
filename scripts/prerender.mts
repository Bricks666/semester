import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
try {
  const { renderWorkspace, renderExampleDocument } = await vite.ssrLoadModule('/scripts/prerender-entry.ts');
  const shell = await readFile('dist/index.html', 'utf8');
  const root = '<div id="workspace-root" style="display:contents"></div>';
  if (!shell.includes(root)) throw Error('Could not find the workspace HTML to pre-render.');
  await writeFile('dist/index.html', shell.replace(root, () =>
    `<div id="workspace-root" style="display:contents" data-prerendered>${renderWorkspace()}</div>`,
  ));
  await mkdir('dist/example', { recursive: true });
  await writeFile('dist/example/index.html', renderExampleDocument(shell));
} finally {
  await vite.close();
}
