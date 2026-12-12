import { render } from 'svelte/server';
import Workspace from '../src/ui/Workspace.svelte';
import Example from '../src/ui/Example.svelte';
import raw from '../program-examine.json';
import { parseProgram, normalizePlan } from '../src/domain.ts';

export function renderWorkspace() {
  return render(Workspace).body;
}

export function renderExampleDocument(shell: string) {
  const model = parseProgram(raw);
  const preview = render(Example, { props: { model, plan: normalizePlan(model) } }).body;
  return shell
    .replace(/<script\b[^>]*><\/script>/g, '')
    .replace('<div id="workspace-root" style="display:contents"></div>', () => preview)
    .replace('<title>Semester — Course planner</title>', '<title>Example study plan — Semester</title>');
}
