import { credits, STUDY_STATUSES } from '../domain.ts';
import { calculateGpa, formatGpa } from '../gpa.ts';
import type { Course, Plan, Program, StudyStatus } from '../model/types.ts';
import { occurrenceStatus, semesterName } from '../occurrences.ts';
import { planningStatistics, weeklyHours } from '../planning-statistics.ts';

export const statusName = (status: StudyStatus) => status[0].toUpperCase() + status.slice(1);
export type Totals = Record<StudyStatus, { credits: number; courses: number }>;

function breakdown(model: Program, plan: Plan, predicate: (course: Course) => boolean = () => true, semester?: number): Totals {
  const totals: Totals = { selected: { credits: 0, courses: 0 }, ongoing: { credits: 0, courses: 0 }, finished: { credits: 0, courses: 0 } };
  for (const course of model.courses) {
    if (!plan.selected.includes(course.id) || !predicate(course)) continue;
    const status = semester === undefined ? plan.statuses[course.id] : occurrenceStatus(plan, course, semester);
    totals[status].credits += course.credits;
    totals[status].courses++;
  }
  return totals;
}
export function statistics(totals: Totals, limit = 0) {
  const { selected, ongoing, finished } = totals;
  const included = selected.credits + ongoing.credits + finished.credits;
  const coverage = { selected: included, ongoing: ongoing.credits + finished.credits, finished: finished.credits };
  const statuses = STUDY_STATUSES.map(status => ({
    status, name: statusName(status), ...totals[status], coverage: coverage[status],
    width: limit ? Math.min(100, coverage[status] / limit * 100) : 0,
  }));
  return {
    statuses, included, limit, percent: limit ? Math.min(100, Math.round(finished.credits / limit * 100)) : 0,
    label: statuses.map(({ name, credits, courses }) => `${name}: ${credits} credits, ${courses} ${courses === 1 ? 'course' : 'courses'}`).join('; '),
  };
}
export type Statistics = ReturnType<typeof statistics>;

export function degreeStatistics(model: Program, plan: Plan) {
  const result = calculateGpa(model, plan);
  return { name: model.name, progress: statistics(breakdown(model, plan), model.total), courses: plan.selected.length,
    gpa: formatGpa(result.gpa), gpaCoverage: `${result.courses} graded courses · ${result.credits} credits` };
}

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
export function overviewData(model: Program, plan: Plan) {
  const estimate = planningStatistics(model, plan), degree = degreeStatistics(model, plan);
  const hasTransfer = model.groups.some(group => group.slotSemesters?.some(semesters => semesters.includes(0))) || model.courses.some(course => course.transferred);
  const semesters = [...(hasTransfer ? [0] : []), ...Array.from({ length: model.semesters }, (_, i) => i + 1)].map(semester => {
    const totals = breakdown(model, plan, course => course.semesters.includes(semester), semester);
    const progress = statistics(totals), openSlots = estimate.semesters.find(row => row.semester === semester)?.openSlots || 0;
    return { semester, name: semesterName(semester), progress, openSlots, hours: semester === 0 ? '—' : number.format(weeklyHours(progress.included)),
      statuses: progress.statuses.filter(status => status.courses > 0) };
  });
  const groups = model.groups.map(group => ({
    id: group.id, name: group.name, credits: credits(model, plan.selected, course => course.groupId === group.id),
    progress: statistics(breakdown(model, plan, course => course.groupId === group.id), group.limit),
  }));
  return { degree, estimate, semesters, groups, years: number.format(estimate.remainingYears), hours: number.format(estimate.averageWeeklyHours) };
}
