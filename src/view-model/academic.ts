import { derive, state } from '../model/reactivity.svelte.ts';
import { calculateGpa, formatGpa, scoreGrade } from '../gpa.ts';
import { active, program } from '../model/workspace.ts';

export const scoreFeedback = state('');

export const academic = derive(() => {
  const model = program(), plan = active();
  if (!model || !plan) return;
  const current = calculateGpa(model, plan), predicted = calculateGpa(model, plan, true);
  const texts: Record<string, string> = {
    current: formatGpa(current.gpa),
    predicted: formatGpa(predicted.gpa),
    'current-coverage': `${current.courses} graded courses · ${current.credits} credits`,
    'predicted-coverage': `${predicted.courses} scored courses · ${predicted.credits} credits`,
    missing: `${predicted.missingCourses} included courses still need an actual or expected score.`,
  };
  const scores = Object.fromEntries(model.courses.map(({ id }) => {
    const score = plan.scores[id], grade = scoreGrade(score, plan.gradingBands);
    return [id, grade ? `Score ${score} / 100 · ${grade.code}` : 'Score not entered'];
  }));
  const forecasts = Object.fromEntries(model.courses.map(({ id }) => {
    const actual = plan.statuses[id] === 'finished' && Number.isInteger(plan.scores[id]);
    const grade = scoreGrade(actual ? plan.scores[id] : plan.expectedScores[id], plan.gradingBands);
    return [id, { grade: grade ? `${grade.code} · ${grade.points.toFixed(2)}` : '—', actual: actual ? 'Actual used' : '' }];
  }));
  const rows = model.courses.filter(course => plan.selected.includes(course.id))
    .sort((a,b) => a.semesters[0] - b.semesters[0])
    .map(course => ({ course, status: plan.statuses[course.id], forecast: forecasts[course.id] }));
  return { rows, current: texts.current, predicted: texts.predicted, currentCoverage: texts['current-coverage'],
    predictedCoverage: texts['predicted-coverage'], missing: texts.missing, covered: predicted.courses, included: plan.selected.length,
    scores, forecasts };
});
