import type { SavedProgram } from './model/types.ts';
interface NavigationInput { programId?: string; tab?: string | null; courseId?: string }
import {parseProgram} from './domain.ts';
export const transferPrefix = '#transfer=';

export function resolveNavigation(input: NavigationInput, programs: Pick<SavedProgram,"id"|"raw">[], fallbackId = '') {
  const requested = programs.find(p => p.id === input.programId);
  const unavailable = Boolean(input.programId && !requested);
  const program = requested || programs.find(p => p.id === fallbackId) || programs[0];
  if (!program) return {programId:'', tab:'overview', courseId:'', unavailable};
  const tab = !unavailable && ['canvas','gpa','settings'].includes(input.tab||'') ? (input.tab==='settings'?'gpa':input.tab||'overview') : 'overview';
  const courseId = tab === 'canvas' && parseProgram(program.raw).courses.some(c => c.id === input.courseId) ? input.courseId||'' : '';
  return {programId:program.id, tab, courseId, unavailable};
}

export function readNavigation(url: string, programs: Pick<SavedProgram,"id"|"raw">[], fallbackId?: string, base = '/') {
  const current = new URL(url), params = current.searchParams;
  const relativePath = current.pathname.startsWith(base) ? current.pathname.slice(base.length) : '';
  const path = (`/${relativePath}`).match(/^\/programs\/([^/]+)(?:\/([^/]+))?\/?$/);
  let programId = params.get('program') || '', tab = params.get('tab');
  if (path) {
    try { programId = decodeURIComponent(path[1]); } catch { programId = path[1]; }
    tab = path[2] || 'overview';
  }
  return resolveNavigation({programId, tab, courseId:params.get('course') || ''}, programs, fallbackId);
}

export function navigationUrl(url: string, state: {programId: string; tab: string; courseId?: string}, base = '/') {
  const next = new URL(url);
  for (const key of ['program','tab','course']) next.searchParams.delete(key);
  next.pathname = state.programId ? `${base}programs/${encodeURIComponent(state.programId)}/${state.tab}` : base;
  if (state.programId && state.tab === 'canvas' && state.courseId) next.searchParams.set('course',state.courseId);
  return next.pathname + next.search + next.hash;
}
