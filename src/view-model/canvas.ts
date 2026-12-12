import { derive } from '../model/reactivity.svelte.ts';
import { active, canReplace, courseBlockers, focus, focusedSemester, program as model } from '../model/workspace.ts';
import type { Course, Plan } from '../model/types.ts';
import { canvasLayout, courseHref, showAllLines } from './workspace.ts';
import { occurrenceStatus, semesterName } from '../occurrences.ts';
import { credits } from '../domain.ts';
import { scoreGrade } from '../gpa.ts';
import { dependentCourses } from '../relations.ts';

function controls(course: Course, plan: Plan, semester: number) {
  const included = plan.selected.includes(course.id);
  return { included, current: occurrenceStatus(plan, course, semester), locked: semester === 0,
    semester, replaceable: canReplace(course.id), reasons: courseBlockers(course.id) };
}
export type CourseControls = ReturnType<typeof controls>;
export const grid = derive(() => {
  const m = model(), p = active(), layout = canvasLayout();
  if (!m || !p || !layout) return;
  return {
    width: layout.width, height: layout.height, transferEmpty: !layout.semesters.find(row => row.semester === 0)?.blocks.length,
    semesters: layout.semesters.map(row => ({
      ...row, year: row.semester ? `YEAR ${Math.ceil(row.semester / 2)}` : 'RECOGNIZED STUDY',
      label: row.semester ? `Semester ${String(row.semester).padStart(2, '0')}` : 'Transfer credits',
      credits: m.courses.filter(course => course.semesters.includes(row.semester) && p.selected.includes(course.id))
        .reduce((sum, course) => sum + course.credits, 0),
    })),
    blocks: layout.blocks.map(block => {
      const { group, semester } = block, slots = layout.emptySlots.filter(slot => slot.block === block);
      return {
        ...block, titleId: `group-${group.id}-semester-${semester}`, location: semesterName(semester),
        groupCredits: credits(m, p.selected, course => course.groupId === group.id),
        semesterCredits: block.courses.filter(course => p.selected.includes(course.id)).reduce((sum, course) => sum + course.credits, 0),
        slotCount: slots.length + block.courses.length,
        slots: slots.map(slot => ({ ...slot, label: slot.assignedCourse
          ? `Assigned in semester ${slot.assignedCourse.semesters.join(', ')}` : `Slot ${slot.slotIndex + 1} of ${p.optionalSlots[group.id].length}` })),
        cards: layout.occurrences.filter(card => card.block === block).map(card => {
          const course = card.course, status = controls(course, p, semester), score = p.scores[course.id];
          return { ...card, status, focused: focus() === course.id,
            score: score === undefined ? 'Score not entered' : `Score ${score} / 100 · ${scoreGrade(score, p.gradingBands)?.code}`,
            repeat: course.semesters.length > 1 ? course.semesters.map(semesterName).join(' + ') : '' };
        }),
      };
    }),
  };
});
export const connectionPaths = derive(() => {
 const layout=canvasLayout(),paths: {d:string;highlighted:boolean;source:string;target:string;alternative:boolean;key:string}[]=[];if(!layout)return paths;
 for(const target of layout.occurrences)for(const clause of target.course.clauses)for(const id of clause.ids){
  const sources=layout.occurrences.filter(o=>o.course.id===id);
  const source=sources.filter(o=>o.semester<target.semester).at(-1)||sources[0];
  if(!source)continue;
  const highlighted=focus()===id||focus()===target.course.id;
  if(!showAllLines()&&!highlighted)continue;
  // Leave the bottom center and enter the top center, routing through row gaps.
  const x1=source.x+source.width/2,y1=source.y+source.height;
  const x2=target.x+target.width/2,y2=target.y;
  const side1=source.x+source.width+8;
  const gutter=source.block.x+source.block.width+8;
  const exit=source.block.y+source.block.height+8;
  const entry=y2-12;
  paths.push({
   d:`M${x1},${y1} L${x1},${y1+8} L${side1},${y1+8} L${side1},${exit} L${gutter},${exit} L${gutter},${entry} L${x2},${entry} L${x2},${y2}`,
   key:`${id}:${target.course.id}:${target.semester}:${paths.length}`, highlighted, source:id, target:target.course.id, alternative:clause.any,
  });
 }
 return paths;
});

export const timeline = derive(() => {
  const view = grid();
  return view?.semesters.map(row => ({
    semester: row.semester, label: semesterName(row.semester), credits: row.credits,
    groups: view.blocks.filter(block => block.semester === row.semester),
  }));
});

export const details = derive(() => {
  const m = model(), p = active(), course = m?.courses.find(item => item.id === focus());
  if (!course || !m || !p) return;
  const selected = focusedSemester();
  const semester = selected !== null && course.semesters.includes(selected) ? selected : course.semesters[0];
  const link = (id: string) => {
    const related = m.courses.find(item => item.id === id);
    return { id, href: related ? courseHref(id) : undefined, name: related?.name ?? `Unavailable course #${id}`, met: p.selected.includes(id) };
  };
  return { course, semester, status: controls(course, p, semester), actual: p.statuses[course.id] === 'finished',
    locations: course.semesters.map(value => ({ value, label: semesterName(value) })),
    group: m.groups.find(group => group.id === course.groupId)?.name,
    prerequisites: course.clauses.map(clause => ({ ...clause, links: clause.ids.map(link) })),
    unlocks: dependentCourses(m, course.id).map(item => link(item.id)),
    summary: p.selected.includes(course.id) ? `Study status: ${p.statuses[course.id]}` : 'Available to select',
  };
});
