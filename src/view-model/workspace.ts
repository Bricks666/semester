import { derive, state } from '../model/reactivity.svelte.ts';
import { layoutProgram } from '../layout.ts';
import { navigationUrl } from '../navigation.ts';
import * as model from '../model/workspace.ts';
import { siteBase } from '../site.ts';
import type { Tab } from '../model/types.ts';

export const zoom = state(1);
export const showAllLines = state(true);
export const canvasLayout = derive(() => {
  const program = model.program(), plan = model.active();
  return program && plan ? layoutProgram(program, plan, { showTransfer: true }) : undefined;
});

const tabs: { id: Tab; label: string }[] = [
  { id: 'overview', label: '◫ Overview' },
  { id: 'canvas', label: '▦ Canvas' },
  { id: 'gpa', label: 'GPA Planner' },
];

export const shell = derive(() => {
  const program = model.program(), plan = model.active();
  return {
    programs: model.programs().map(({ id, name }) => ({ id, name, current: id === model.activeId() })),
    name: plan?.name,
    theme: model.theme(),
    tab: model.tab(),
    online: model.online(),
    canvasMode: !!program && model.tab() === 'canvas',
    header: program && plan ? {
      name: program.name,
      year: plan.raw.program?.year || 'STUDY PLAN',
      semesters: program.semesters,
      credits: program.total,
      courses: program.courses.length,
    } : undefined,
    tabs: tabs.map(item => ({ ...item, current: model.tab() === item.id })),
  };
});

export const courseHref = (id: string) => navigationUrl(model.locationHref(), {
  programId: model.activeId(), tab: 'canvas', courseId: id,
}, siteBase);

export function toggleLines() { showAllLines.set(value => !value); }
export function inspectCourse(id: string, semester: number | null) {
  model.navigate({ tab: 'canvas', courseId: id });
  model.focusedSemester.set(semester);
}
