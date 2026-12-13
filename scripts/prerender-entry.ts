import { render } from 'svelte/server';
import Workspace from '../src/ui/Workspace.svelte';
import Example from '../src/ui/Example.svelte';
import raw from '../program-examine.json';
import { parseProgram, normalizePlan } from '../src/domain.ts';
import { withPageMetadata } from './page-metadata.ts';

export function renderWorkspace() {
  return render(Workspace).body;
}

export function renderExampleDocument(shell: string) {
  const model = parseProgram(raw);
  const preview = render(Example, { props: { model, plan: normalizePlan(model) } }).body;
  const html = shell
    .replace(/<script\b[^>]*><\/script>/g, '')
    .replace('<div id="workspace-root" style="display:contents"></div>', () => preview);
  return withPageMetadata(html, 'example');
}
