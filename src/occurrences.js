export const occurrenceStatus=(plan,course,semester)=>semester===0?'finished':plan.occurrenceStatuses?.[course.id]?.[semester]||plan.statuses?.[course.id]||'selected';
export const aggregateStatus=statuses=>statuses.every(s=>s==='finished')?'finished':statuses.every(s=>s!=='selected')?'ongoing':'selected';
export const semesterName=semester=>semester===0?'Transfer credits':`Semester ${semester}`;
