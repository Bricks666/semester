import { readUniversityCatalog } from './catalog.ts';
import type { AccountProgram, UniversityProvider, UniversitySession } from './types.ts';

const universities = [
  { id: 'gtu', name: 'Georgian Technical University (Vici)', portal: 'https://vici.gtu.ge/' },
] as const;

function accountPrograms(token: string): AccountProgram[] {
  const invalid = () => Error('The university returned unsupported account or program information.');
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some(part => !part) || !/^[\w-]+$/.test(parts[1])) throw invalid();
    const bytes = Uint8Array.from(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')), character => character.charCodeAt(0));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!data || typeof data !== 'object' || !Array.isArray(data.programs)) throw invalid();
    const programId = (value: unknown) => {
      if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))
        || !Number.isSafeInteger(Number(value)) || Number(value) <= 0) throw invalid();
      return String(Number(value));
    };
    const currentId = data.currentProgram == null ? '' : programId(data.currentProgram.id);
    const programs = new Map<string, AccountProgram>();
    // This is display/request metadata; the university server authorizes catalog access.
    for (const entry of [...data.programs, ...(data.currentProgram == null ? [] : [data.currentProgram])]) {
      if (!entry || typeof entry !== 'object') throw invalid();
      const id = programId(entry.id);
      const name = [entry.nameEng, entry.name].find(value => typeof value === 'string' && value.trim());
      if (!programs.has(id)) programs.set(id, { id, name: name || `Program ${id}`, current: id === currentId });
    }
    return [...programs.values()];
  } catch {
    throw invalid();
  }
}

export function createIniProvider(fetcher: typeof fetch = fetch): UniversityProvider {
  async function request(url: string, body: unknown, signal: AbortSignal, bearer?: string) {
    signal.throwIfAborted();
    const timeout = AbortSignal.timeout(30_000);
    const combined = AbortSignal.any([signal, timeout]);
    try {
      const response = await fetcher(url, {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
        body: JSON.stringify(body), signal: combined,
      });
      if (response.status === 401 || response.status === 403) {
        throw Error(bearer ? 'Your university session has expired. Connect again.' : 'Sign-in failed. Check your username and password.');
      }
      if (!response.ok) throw Error('The university service is unavailable. Try again later.');
      let data: unknown;
      try { data = await response.json(); }
      catch { throw Error('The university returned an unreadable response. Try again later.'); }
      combined.throwIfAborted();
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('The university returned an unsupported response.');
      return data as Record<string, unknown>;
    } catch (error) {
      if (signal.aborted) throw signal.reason;
      if (timeout.aborted) throw Error('The university request timed out. Try again.');
      if (error instanceof TypeError) throw Error('Could not connect to the university. Check your connection; the portal may be unavailable or blocking browser access.');
      throw error;
    }
  }

  function sessionFor(token: string, portal: string): UniversitySession {
    let bearer = token;
    const programs = accountPrograms(token);
    const lifetime = new AbortController();
    return {
      programs,
      async loadProgram(id, signal) {
        if (!bearer) throw Error('Your university session has ended. Connect again.');
        if (!programs.some(program => program.id === id)) throw Error('Choose one of your available programs.');
        const data = await request(`${portal}student/program/get`, { id: Number(id) }, AbortSignal.any([signal, lifetime.signal]), bearer);
        return readUniversityCatalog(data);
      },
      dispose() { bearer = ''; lifetime.abort(); },
    };
  }

  return {
    id: 'ini', name: 'INI University', universities,
    async connect(universityId, credentials, signal) {
      const university = universities.find(item => item.id === universityId);
      if (!university) throw Error('Choose a supported university.');
      if (!credentials.username.trim()) throw Error('Enter your university username.');
      if (!credentials.password) throw Error('Enter your university password.');
      const data = await request(`${university.portal}student/login`, {
        username: credentials.username.trim(), password: credentials.password,
        authType: false, smsCode: credentials.smsCode?.trim() ?? '', generateCode: credentials.requestCode ? 'yes' : '', token: '',
      }, signal);
      if (data.result === 'sms') return { kind: 'verification' };
      if (data.result !== 'yes') {
        if (typeof data.result !== 'string') throw Error('The university returned an unsupported sign-in response.');
        throw Error('Sign-in failed. Check your university credentials and any verification code.');
      }
      if (typeof data.token !== 'string' || !data.token) throw Error('The university returned an unsupported sign-in response.');
      return { kind: 'connected', session: sessionFor(data.token, university.portal) };
    },
  };
}
