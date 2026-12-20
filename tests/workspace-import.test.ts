import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import type { SavedProgram } from '../src/model/types.ts';

const catalog = JSON.parse(await readFile(new URL('../program-examine.json', import.meta.url), 'utf8'));
const stored = new Map<string, string>();
let address = new URL('https://semester.example/');
let writes = 0;
let navigations = 0;
const keys = ['localStorage', 'location', 'history'] as const;
const original = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
Object.defineProperties(globalThis, {
  localStorage: { configurable: true, value: {
    setItem(key: string, value: string) { stored.set(key, value); writes++; },
    getItem(key: string) { return stored.get(key) ?? null; },
  } },
  location: { configurable: true, get: () => address },
  history: { configurable: true, value: {
    pushState(_state: unknown, _title: string, path: string) { address = new URL(path, address); navigations++; },
    replaceState(_state: unknown, _title: string, path: string) { address = new URL(path, address); navigations++; },
  } },
});

// Compile Svelte's model state with the project's actual Vite plugin, without a server.
const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
try {
  const workspace = await server.ssrLoadModule('/src/model/workspace.ts') as {
    addPrograms(items: { data: unknown; name: string }[]): void;
    programs(): SavedProgram[];
    activeId(): string;
  };
  workspace.addPrograms([{ data: catalog, name: 'Existing plan' }]);
  const initial = structuredClone(workspace.programs());
  const initialId = workspace.activeId(), initialUrl = address.href, initialStorage = [...stored];
  const initialWrites = writes, initialNavigations = navigations;
  assert.throws(() => workspace.addPrograms([
    { data: catalog, name: 'Valid first program' },
    { data: { modules: [] }, name: 'Invalid second program' },
  ]), /nonempty modules/);
  assert.throws(() => workspace.addPrograms([]), /at least one program/i);
  assert.deepEqual(workspace.programs(), initial);
  assert.equal(workspace.activeId(), initialId);
  assert.equal(address.href, initialUrl);
  assert.deepEqual([...stored], initialStorage);
  assert.equal(writes, initialWrites);
  assert.equal(navigations, initialNavigations);

  workspace.addPrograms([{ data: catalog, name: 'New program A' }, { data: catalog, name: 'New program B' }]);
  assert.deepEqual(workspace.programs().map(program => program.name), ['Existing plan', 'New program A', 'New program B']);
  assert.deepEqual(workspace.programs()[0], initial[0]);
  assert.equal(workspace.activeId(), workspace.programs()[1].id);
  assert.equal(writes, initialWrites + 1);
  assert.equal(navigations, initialNavigations + 1);
  assert.equal(JSON.parse(stored.get('semester.workspace.v1')!).programs.length, 3);
  console.log('PASS: invalid program batches preserve workspace, active program, URL and storage; valid batches append and persist together.');
} finally {
  await server.close();
  for (const key of keys) {
    const descriptor = original.get(key);
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
}
