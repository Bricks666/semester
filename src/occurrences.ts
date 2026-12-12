import type { Course, Plan, StudyStatus } from './model/types.ts';
export const occurrenceStatus=(plan: Partial<Plan>,course: Pick<Course,"id">,semester: number): StudyStatus=>semester===0?'finished':plan.occurrenceStatuses?.[course.id]?.[semester]||plan.statuses?.[course.id]||'selected';
export const aggregateStatus=(statuses: StudyStatus[]): StudyStatus=>statuses.every(s=>s==='finished')?'finished':statuses.every(s=>s!=='selected')?'ongoing':'selected';
export const semesterName=(semester: number)=>semester===0?'Transfer credits':`Semester ${semester}`;
