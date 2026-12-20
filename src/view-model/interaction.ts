import { derive, state } from '../model/reactivity.svelte.ts';
import { active, activeId, canReplace, changeCourse, choiceRestriction, focusedSemester, jumpToCourse, moveRestriction, navigate, notice, program } from '../model/workspace.ts';
import type { MoveSource, SavedProgram, StudyStatus, Tab } from '../model/types.ts';
import { semesterName } from '../occurrences.ts';
import { showGraph } from './course-graph.ts';
import { inspectCourse, zoom } from './workspace.ts';

export type DialogState =
  | { kind: 'rename' | 'grades' | 'semester' | 'university-import'; opener?: HTMLElement }
  | { kind: 'picker'; groupId: string; index: number; semester: number; opener?: HTMLElement }
  | { kind: 'move'; source: Partial<MoveSource>; opener?: HTMLElement }
  | { kind: 'graph'; courseId: string; opener?: HTMLElement }
  | { kind: 'send-plan'; plan: SavedProgram; opener?: HTMLElement }
  | { kind: 'receive-plan'; fragment: string };

export const dialog = state<DialogState | null>(null);
export const canvasPosition = new Map<string, { x: number; y: number; zoom: number }>();
type ScrollTarget = { semester: number } | { courseId: string };
export const scrollTarget = state<ScrollTarget | null>(null);

export function viewTab(tab: Tab) {
  dialog.set(null);
  navigate({ tab, ...(tab !== 'canvas' ? { courseId: '' } : {}) });
}
export function openSemester(semester: number) {
  scrollTarget.set({ semester });
  viewTab('canvas');
}
export function followCourse(courseId: string, select = true) {
  dialog.set(null);
  jumpToCourse(courseId, select);
  scrollTarget.set({ courseId });
}
export function selectCourse(id: string, status: StudyStatus | 'unselected', semester?: number) {
  try {
    changeCourse(id, status, semester, message => confirm(message));
  } catch (error) {
    notice.set(error instanceof Error ? error.message : String(error));
    navigate({ courseId: id });
  }
}
export function showDetails(id: string, semester: number) { inspectCourse(id, semester); }
export function closeDetails() { navigate({ courseId: '' }); }
export function showOccurrence(semester: number) { focusedSemester.set(semester); }
export function openReplacement(id: string, semester: number, opener?: HTMLElement) {
  const course = program()?.courses.find(course => course.id === id), plan = active();
  if (!course || !plan || !canReplace(id)) return;
  const index = plan.optionalSlots[course.groupId].indexOf(id);
  if (index >= 0) dialog.set({ kind: 'picker', groupId: course.groupId, index, semester, opener });
}
export function openGraph(courseId: string, opener: HTMLElement) {
  showGraph(courseId);
  dialog.set({ kind: 'graph', courseId, opener });
}
export function restoreZoom() { zoom.set(canvasPosition.get(activeId())?.zoom ?? 1); }
export const picker = derive(() => {
  const state = dialog(), model = program(), plan = active();
  if (state?.kind !== 'picker' || !model || !plan) return;
  const group = model.groups.find(item => item.id === state.groupId);
  if (!group) return;
  const slots = plan.optionalSlots[group.id];
  return {
    ...state, group, slots: slots.length, location: semesterName(state.semester),
    old: model.courses.find(course => course.id === slots[state.index]),
    candidates: model.courses.filter(course => course.groupId === group.id && !plan.selected.includes(course.id))
      .map(course => ({ ...course, restriction: choiceRestriction(group.id, state.index, course.id) })),
  };
});
export function moveOptions(source: MoveSource) {
  return Array.from({ length: (program()?.semesters ?? 0) + 1 }, (_, to) => ({
    to, name: semesterName(to), restriction: moveRestriction({ ...source, to }),
  }));
}
