import { derive, state } from './reactivity.svelte.ts';
import { blockers, chooseOptional, normalizePlan, parseProgram, transitionCourse, transitionOccurrence } from '../domain.ts';
import { DEFAULT_GRADE_BANDS, updateScore, validateBands } from '../gpa.ts';
import { navigationUrl, readNavigation, resolveNavigation } from '../navigation.ts';
import { occurrenceStatus } from '../occurrences.ts';
import { insertSemester, moveSchedule, validateMove } from '../scheduling.ts';
import type { Catalog, GradeBand, MoveRequest, Plan, Program, SavedProgram, ScoreKind, StudyStatus, Tab, Theme } from './types.ts';

import { parseTheme, resolveColorScheme, storageKey } from './theme.ts';

import { siteBase, sitePath } from '../site.ts';
import type { TransferArchive } from './phone-transfer.ts';

const backupFormats = new Set([1, 2, 3, 4, 5].map(version => `semester-backup-v${version}`));
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

export const programs = state<SavedProgram[]>([]);
export const activeId = state('');
export const theme = state<Theme>('system');
export const notice = state('');
export const online = state(true);
export const systemDark = state(false);
export const ready = state(false);
export const tab = state<Tab>('overview');
export const focus = state('');
export const focusedSemester = state<number | null>(null);
export const locationHref = state('https://semester.local/');
export const active = derive(() => programs().find(program => program.id === activeId()));
export const program = derive((): Program | undefined => {
  const saved = active();
  return saved && parseProgram(saved.raw, saved) as Program;
});
export const effectiveTheme = derive(() => resolveColorScheme(theme(), systemDark()));

function current() {
  const model = program(), plan = active();
  if (!model || !plan) throw Error('Open a saved program first.');
  return { model, plan };
}
const normalPlan = (model: Program, plan?: Partial<Plan>) => normalizePlan(model, plan) as Plan;

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ programs: programs(), activeId: activeId(), theme: theme() }));
    notice.set('All changes saved on this device');
  } catch {
    notice.set('Changes could not be saved. Export your program to keep a backup.');
  }
}

function writeUrl(replace: boolean) {
  const url = navigationUrl(location.href, { programId: activeId(), tab: tab(), courseId: focus() }, siteBase);
  if (url !== location.pathname + location.search + location.hash) {
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
  }
  locationHref.set(location.href);
}
function applyNavigation(state: ReturnType<typeof resolveNavigation>) {
  if (state.courseId !== focus() || state.programId !== activeId()) focusedSemester.set(null);
  activeId.set(state.programId);
  tab.set(state.tab as Tab);
  focus.set(state.courseId);
  if (state.unavailable) notice.set('The program in this link is not available on this device. Import it or choose a saved program.');
}
interface NavigationPatch { programId?: string; tab?: Tab; courseId?: string }
export function navigate(patch: NavigationPatch = {}, replace = false) {
  applyNavigation(resolveNavigation({ programId: activeId(), tab: tab(), courseId: focus(), ...patch }, programs(), activeId()));
  writeUrl(replace);
}

export function restoreNavigation() {
  applyNavigation(readNavigation(location.href, programs(), activeId(), siteBase));
  writeUrl(true);
}

export function initialize() {
  if (ready()) return;
  let migrated = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    theme.set(parseTheme(saved?.theme));
    const records: SavedProgram[] = Array.isArray(saved.programs) ? saved.programs : [];
    const normalized = records.map(record => {
      if (!Array.isArray(record.selected)) throw Error('Invalid saved selections.');
      const plan = normalPlan(parseProgram(record.raw, record) as Program, record);
      migrated ||= Object.entries(plan).some(([key, value]) => JSON.stringify(record[key as keyof SavedProgram]) !== JSON.stringify(value));
      return { ...record, ...plan };
    });
    programs.set(normalized);
    activeId.set(saved.activeId || normalized[0]?.id || '');
  } catch {
    notice.set('Saved workspace could not be read. Import a program to start again.');
  }
  if (migrated) persist();
  restoreNavigation();
  ready.set(true);
}

export function updatePlan(patch: Partial<SavedProgram>) {
  programs.set(current => current.map(item => item.id === activeId() ? { ...item, ...patch } : item));
  persist();
}

function prepareProgram(data: unknown) {
  if (!data || typeof data !== 'object') throw Error('Expected a program JSON object.');
  const source = data as { format?: string; raw?: Catalog } & Partial<Plan>;
  const isBackup = !!source.format && backupFormats.has(source.format);
  const raw = (isBackup ? source.raw : data) as Catalog;
  const record = isBackup ? source : undefined;
  const model = parseProgram(raw, record) as Program;
  return { model, raw, plan: normalPlan(model, record) };
}

export function describeProgram(data: unknown) {
  const { model } = prepareProgram(data);
  return { title: model.name, courses: model.courses.length };
}

export function addProgram(data: unknown, name: string) {
  addPrograms([{ data, name }]);
}

export function addPrograms(items: { data: unknown; name: string }[]) {
  if (!items.length) throw Error('Choose at least one program to import.');
  // Prepare the complete batch before changing the workspace.
  const added = items.map(({ data, name }) => {
    const { raw, plan } = prepareProgram(data);
    return { id: crypto.randomUUID(), name, raw, ...plan };
  });
  programs.set(current => [...current, ...added]);
  navigate({ programId: added[0].id, tab: 'overview', courseId: '' });
  persist();
}

export async function importPrograms(files: File[]) {
  for (const file of files) {
    try {
      addProgram(JSON.parse(await file.text()), file.name);
    } catch (error) {
      notice.set(`${file.name}: ${errorMessage(error)}`);
    }
  }
}

export async function exploreSample() {
  try {
    const response = await fetch(sitePath('example-program.json'));
    if (!response.ok) throw Error('Example is unavailable. Import a local JSON file.');
    addProgram(await response.json(), 'example-program.json');
  } catch (error) {
    notice.set(errorMessage(error));
  }
}

export function openProgram(id: string) {
  navigate({ programId: id, tab: 'overview', courseId: '' });
  persist();
}
export function setTheme(value: Theme) { theme.set(value); persist(); }
export function renameProgram(value: string) {
  const name = value.trim();
  if (!name) throw Error('Enter a program name.');
  updatePlan({ name });
}
export function deleteProgram() {
  programs.set(items => items.filter(item => item.id !== activeId()));
  navigate({ programId: programs()[0]?.id || '', tab: 'overview', courseId: '' }, true);
  persist();
}
export function programArchive(plan: SavedProgram): TransferArchive {
  const { id: _id, name, ...data } = plan;
  return { name, backup: { format: 'semester-backup-v5', ...data } };
}
export function backup(plan = current().plan) {
  const archive = programArchive(plan);
  return { name: archive.name.replace(/\.json$/i, '') + '-backup.json', content: JSON.stringify(archive.backup, null, 2) };
}

function optionalSlot(groupId: string, semester?: number) {
  const { model, plan } = current();
  const group = model.groups.find(group => group.id === groupId);
  return plan.optionalSlots[groupId]?.findIndex((id, i) => !id && (semester === undefined || group?.slotSemesters?.[i]?.includes(semester))) ?? -1;
}
export function changeCourse(id: string, status: StudyStatus | 'unselected', semester: number | undefined, confirmRemoval: (message: string) => boolean) {
  const { model, plan } = current();
  const course = model.courses.find(course => course.id === id);
  if (!course) throw Error('Unknown course.');
  let next: Plan;
  if (!course.core && !plan.selected.includes(id)) {
    const position = focusedSemester();
    const index = optionalSlot(course.groupId, semester ?? (position !== null && course.semesters.includes(position) ? position : course.semesters[0]));
    if (index < 0) throw Error('No empty slot is available at this location.');
    next = chooseOptional(model, plan, course.groupId, index, id) as Plan;
  } else if (status === 'unselected' && !course.core) {
    next = chooseOptional(model, plan, course.groupId, plan.optionalSlots[course.groupId].indexOf(id), null) as Plan;
  } else {
    next = (semester === undefined ? transitionCourse(model, plan, id, status) : transitionOccurrence(model, plan, id, semester, status)) as Plan;
  }
  const removed = plan.selected.filter(other => other !== id && !next.selected.includes(other));
  if (removed.length && !confirmRemoval(`Removing this course also removes ${names(model, removed)}. Continue?`)) return;
  updatePlan(next);
  navigate({ courseId: next.selected.includes(id) ? id : '' });
  if (semester !== undefined) focusedSemester.set(semester);
}

function names(model: Program, ids: string[]) {
  return ids.map(id => model.courses.find(course => course.id === id)?.name || id).join(', ');
}

export function chooseCourse(groupId: string, index: number, id: string, confirmRemoval: (message: string) => boolean) {
  const { model, plan } = current();
  const oldId = plan.optionalSlots[groupId][index];
  const next = chooseOptional(model, plan, groupId, index, id) as Plan;
  const removed = plan.selected.filter(other => other !== oldId && !next.selected.includes(other));
  if (removed.length && !confirmRemoval(`This replacement also clears ${names(model, removed)} because their prerequisites are no longer selected. Continue?`)) return false;
  updatePlan(next);
  navigate({ courseId: id });
  return true;
}

export function jumpToCourse(id: string, selectOptional = true) {
  const { model, plan } = current();
  const course = model.courses.find(course => course.id === id);
  if (!course) return;
  if (selectOptional && !plan.selected.includes(id)) {
    try {
      const index = optionalSlot(course.groupId);
      if (index < 0) throw Error('This optional group is full. Replace a course in the group to include this one.');
      updatePlan(chooseOptional(model, plan, course.groupId, index, id) as Plan);
    } catch (error) {
      notice.set(errorMessage(error));
    }
  }
  navigate({ tab: 'canvas', courseId: id });
}

export function moveCourse(request: MoveRequest) {
  const { plan } = current();
  const { destination, mapping, ...next } = moveSchedule(plan.raw, plan, request);
  focusedSemester.set(destination ?? null);
  updatePlan(next as Partial<SavedProgram>);
  return destination;
}
export function addSemester(before: number) {
  const { plan } = current();
  updatePlan(insertSemester(plan.raw, plan, before) as Partial<SavedProgram>);
}
export function moveRestriction(request: MoveRequest) {
  try { validateMove(current().model, request); return ''; }
  catch (error) { return errorMessage(error); }
}
export function choiceRestriction(groupId: string, index: number, id: string) {
  const { model, plan } = current();
  try { chooseOptional(model, plan, groupId, index, id); return ''; }
  catch (error) { return errorMessage(error); }
}
export function canReplace(id: string) {
  const { model, plan } = current();
  const course = model.courses.find(course => course.id === id);
  return !!course && !course.core && plan.selected.includes(id)
    && !course.semesters.some(semester => occurrenceStatus(plan, course, semester) === 'finished');
}

export function saveScore(id: string, kind: ScoreKind, value: string) {
  const { model, plan } = current();
  updatePlan(updateScore(model, plan, id, kind, value) as Partial<SavedProgram>);
}
export function saveBands(bands: GradeBand[]) {
  const gradingBands = validateBands(bands);
  updatePlan({ gradingBands });
  return gradingBands;
}
export function resetBands() { return saveBands(DEFAULT_GRADE_BANDS); }
export function courseBlockers(courseId: string) {
  const { model, plan } = current();
  const course = model.courses.find(course => course.id === courseId);
  return course ? blockers(model, course, plan.selected) : [];
}
