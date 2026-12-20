import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createIniProvider } from '../src/imports/ini.ts';
import { readUniversityCatalog } from '../src/imports/catalog.ts';

const catalog = JSON.parse(readFileSync(new URL('../program-examine.json', import.meta.url), 'utf8'));
const credentials = { username: 'student', password: 'private-password' };
const payload = {
  programs: [{ id: 356, name: 'კომპიუტერული მეცნიერება', nameEng: 'Computer Science' }, { id: '42', name: 'მათემატიკა' }],
  currentProgram: { id: 356 },
  email: 'private@example.com',
};
const token = (data: unknown) => `header.${Buffer.from(JSON.stringify(data)).toString('base64url')}.signature`;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

function service(responses: (Response | Error)[]) {
  const requests: Request[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    requests.push(request);
    request.signal.throwIfAborted();
    const response = responses.shift();
    if (response instanceof Error) throw response;
    assert.ok(response, 'Unexpected additional university request');
    return response;
  };
  return { provider: createIniProvider(fetcher), requests };
}

test('connects only to a registered university and sends the observed login contract', async () => {
  const { provider, requests } = service([json({ result: 'yes', token: token(payload) }), json(catalog)]);
  const connection = await provider.connect('gtu', credentials, new AbortController().signal);
  assert.equal(connection.kind, 'connected');
  if (connection.kind !== 'connected') return;
  assert.deepEqual(connection.session.programs, [
    { id: '356', name: 'Computer Science', current: true },
    { id: '42', name: 'მათემატიკა', current: false },
  ]);
  assert.equal(requests[0].url, 'https://vici.gtu.ge/student/login');
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].credentials, 'omit');
  assert.equal(requests[0].cache, 'no-store');
  assert.equal(requests[0].redirect, 'error');
  assert.equal(requests[0].headers.get('authorization'), null);
  assert.deepEqual(await requests[0].json(), {
    username: 'student', password: 'private-password', authType: false,
    smsCode: '', generateCode: '', token: '',
  });
  const result = await connection.session.loadProgram('356', new AbortController().signal);
  assert.equal(result.program?.nameEng, 'Computer Science');
  assert.equal(requests[1].url, 'https://vici.gtu.ge/student/program/get');
  assert.equal(requests[1].headers.get('authorization'), `Bearer ${token(payload)}`);
  assert.deepEqual(await requests[1].json(), { id: 356 });
  await assert.rejects(connection.session.loadProgram('999', new AbortController().signal), /available programs/);
  connection.session.dispose();
  await assert.rejects(connection.session.loadProgram('356', new AbortController().signal), /connect again/i);
  assert.equal(requests.length, 2);
});

test('handles SMS challenges without automatically sending another request', async () => {
  const { provider, requests } = service([
    json({ result: 'sms', smsTime: 60 }), json({ result: 'sms', smsTime: 59 }),
    json({ result: 'yes', token: token(payload) }),
  ]);
  assert.equal((await provider.connect('gtu', credentials, new AbortController().signal)).kind, 'verification');
  assert.equal(requests.length, 1);
  assert.equal((await provider.connect('gtu', { ...credentials, smsCode: '000000' }, new AbortController().signal)).kind, 'verification');
  const success = await provider.connect('gtu', { ...credentials, smsCode: '123456' }, new AbortController().signal);
  assert.equal(success.kind, 'connected');
  assert.equal((await requests[2].json()).smsCode, '123456');
});

test('requests an SMS code only when the student explicitly asks', async () => {
  const { provider, requests } = service([json({ result: 'sms', smsTime: 60 })]);
  const result = await provider.connect('gtu', { ...credentials, requestCode: true }, new AbortController().signal);
  assert.equal(result.kind, 'verification');
  assert.equal(requests.length, 1);
  assert.equal((await requests[0].json()).generateCode, 'yes');
});

test('rejects unknown universities and empty credentials before sending a request', async () => {
  const { provider, requests } = service([]);
  await assert.rejects(provider.connect('https://untrusted.example', credentials, new AbortController().signal), /university/i);
  await assert.rejects(provider.connect('gtu', { ...credentials, username: ' ' }, new AbortController().signal), /username/i);
  await assert.rejects(provider.connect('gtu', { ...credentials, password: '' }, new AbortController().signal), /password/i);
  assert.equal(requests.length, 0);
});

test('deduplicates program IDs and includes an accessible current program omitted from the list', async () => {
  const { provider } = service([json({ result: 'yes', token: token({
    programs: [{ id: 356, name: 'First' }, { id: '356', name: 'Duplicate' }],
    currentProgram: { id: '42', nameEng: 'Current' },
  }) })]);
  const result = await provider.connect('gtu', credentials, new AbortController().signal);
  assert.equal(result.kind, 'connected');
  if (result.kind === 'connected') assert.deepEqual(result.session.programs, [
    { id: '356', name: 'First', current: false }, { id: '42', name: 'Current', current: true },
  ]);
});

test('accepts a valid account without programs so the dialog can explain the empty result', async () => {
  const { provider } = service([json({ result: 'yes', token: token({ programs: [] }) })]);
  const result = await provider.connect('gtu', credentials, new AbortController().signal);
  assert.equal(result.kind, 'connected');
  if (result.kind === 'connected') assert.deepEqual(result.session.programs, []);
});

test('rejects malformed account metadata rather than skipping inaccessible programs', async () => {
  for (const data of [{}, { programs: {} }, { programs: [null] }, { programs: [{ id: '../other' }] },
    { programs: [{ id: 0 }] }, { programs: [{ id: 1.5 }] }, { programs: [{ id: 1 }], currentProgram: { id: 'bad' } }]) {
    const { provider } = service([json({ result: 'yes', token: token(data) })]);
    await assert.rejects(provider.connect('gtu', credentials, new AbortController().signal), /account|program/i);
  }
  for (const invalid of [null, 'invalid', 'a.!@#.b', token(null)]) {
    const { provider } = service([json({ result: 'yes', token: invalid })]);
    await assert.rejects(provider.connect('gtu', credentials, new AbortController().signal), /account|sign-in/i);
  }
});

test('does not echo private server errors and distinguishes failed login from expired sessions', async () => {
  for (const response of [json({ result: 'no', error: credentials.password }), json({}, 401)]) {
    const { provider } = service([response]);
    await assert.rejects(provider.connect('gtu', credentials, new AbortController().signal), error => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /credentials|username|password/i);
      assert.ok(!error.message.includes(credentials.password));
      return true;
    });
  }
  const { provider } = service([json({ result: 'yes', token: token(payload) }), json({ error: 'token_expired' }, 401)]);
  const result = await provider.connect('gtu', credentials, new AbortController().signal);
  if (result.kind !== 'connected') return assert.fail('Expected a session');
  await assert.rejects(result.session.loadProgram('356', new AbortController().signal), /session.*expired/i);
});

test('reports blocked browser access, unavailable services, unexpected responses, and failed catalogs', async () => {
  const cases = [
    { response: new TypeError('Failed to fetch'), message: /connection|browser|network/i },
    { response: json({}, 503), message: /unavailable|try again/i },
    { response: new Response('<html>Unavailable</html>'), message: /response|unavailable/i },
    { response: json({}), message: /response|sign-in/i },
  ];
  for (const { response, message } of cases) {
    const { provider } = service([response]);
    await assert.rejects(provider.connect('gtu', credentials, new AbortController().signal), message);
  }
  const { provider } = service([json({ result: 'yes', token: token(payload) }), json({ result: 'no' }), json(catalog)]);
  const result = await provider.connect('gtu', credentials, new AbortController().signal);
  if (result.kind !== 'connected') return assert.fail('Expected a session');
  await assert.rejects(result.session.loadProgram('356', new AbortController().signal), /catalog|program/i);
  assert.ok((await result.session.loadProgram('356', new AbortController().signal)).modules.length);
});

test('cancels authentication and catalog requests, including disposal during a download', async () => {
  const controller = new AbortController();
  controller.abort();
  const { provider, requests } = service([]);
  await assert.rejects(provider.connect('gtu', credentials, controller.signal), { name: 'AbortError' });
  assert.equal(requests.length, 0);

  const pending: typeof fetch = async (_input, init) => new Promise((_resolve, reject) => {
    init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason), { once: true });
  });
  const abort = new AbortController();
  const authentication = createIniProvider(pending).connect('gtu', credentials, abort.signal);
  abort.abort();
  await assert.rejects(authentication, { name: 'AbortError' });

  let calls = 0;
  const sessionProvider = createIniProvider(async (input, init) => ++calls === 1
    ? json({ result: 'yes', token: token(payload) }) : pending(input, init));
  const result = await sessionProvider.connect('gtu', credentials, new AbortController().signal);
  if (result.kind !== 'connected') return assert.fail('Expected a session');
  const download = result.session.loadProgram('356', new AbortController().signal);
  result.session.dispose();
  await assert.rejects(download, { name: 'AbortError' });
});

test('times out a stalled university request', async () => {
  const original = AbortSignal.timeout;
  AbortSignal.timeout = () => original(5);
  const keepAlive = setTimeout(() => {}, 100);
  try {
    const provider = createIniProvider(async (_input, init) => new Promise((_resolve, reject) => {
      init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason), { once: true });
    }));
    await assert.rejects(provider.connect('gtu', credentials, new AbortController().signal), /timed out/i);
  } finally {
    AbortSignal.timeout = original;
    clearTimeout(keepAlive);
  }
});

test('retains course prerequisites and electives while discarding account and personal metadata', () => {
  const source = structuredClone(catalog);
  source.token = 'private-token';
  source.student = { email: 'private@example.com' };
  source.program.password = credentials.password;
  source.modules[0].groups[0].books[0].student = { email: 'private@example.com' };
  const clean = readUniversityCatalog(source);
  assert.equal(clean.modules[0].groups[0].books[0].book.altName, 'Engineering Mathematics 1.1');
  assert.deepEqual(clean.conditionsEng?.['6104'], ['[6103] Engineering Mathematics 1.1']);
  assert.equal(clean.modules[0].groups[1].creditLimit, source.modules[0].groups[1].creditLimit);
  const serialized = JSON.stringify(clean);
  for (const secret of ['private-token', 'private@example.com', credentials.password, 'created_at', 'hasPassed']) {
    assert.ok(!serialized.includes(secret), `Catalog retained ${secret}`);
  }
  assert.equal(source.token, 'private-token', 'Sanitization must not mutate the source');
});

test('rejects incomplete or malformed university catalogs', () => {
  for (const invalid of [null, {}, { modules: [] }, { modules: [null] }]) {
    assert.throws(() => readUniversityCatalog(invalid), /catalog|program|module/i);
  }
  const bad = structuredClone(catalog);
  bad.modules[0].groups[0].books[0].semesters = ['not-a-semester'];
  assert.throws(() => readUniversityCatalog(bad), /semester/i);
  bad.modules[0].groups[0].books[0].semesters = [0];
  assert.throws(() => readUniversityCatalog(bad), /semester/i);
});
