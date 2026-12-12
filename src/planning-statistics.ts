import type { Program, Plan } from './model/types.ts';
import {occurrenceStatus} from './occurrences.ts';

export const weeklyHours=(credits: number)=>credits*20/30;
export function planningStatistics(model: Program,plan: Plan){
 const semesters=Array.from({length:model.semesters},(_,i)=>{
  const semester=i+1,courses=model.courses.filter(c=>plan.selected.includes(c.id)&&c.semesters.includes(semester));
  const counts={selected:0,ongoing:0,finished:0},creditTotals={selected:0,ongoing:0,finished:0};
  for(const course of courses){const status=occurrenceStatus(plan,course,semester);counts[status]++;creditTotals[status]+=course.credits;}
  const openSlots=(model.groups||[]).reduce((sum,group)=>sum+(group.slotSemesters||[]).filter((locations,index)=>locations.includes(semester)&&!plan.optionalSlots?.[group.id]?.[index]).length,0);
  const credits=courses.reduce((sum,c)=>sum+c.credits,0),pendingCredits=creditTotals.selected+creditTotals.ongoing;
  return {semester,courses:courses.length,credits,pendingCredits,counts,openSlots,hours:weeklyHours(credits),pendingHours:weeklyHours(pendingCredits),pending:counts.selected+counts.ongoing>0||openSlots>0};
 });
 const pending=semesters.filter(s=>s.pending),firstSemester=pending[0]?.semester??null,lastSemester=pending.at(-1)?.semester??null;
 const remainingSemesters=firstSemester!==null&&lastSemester!==null?lastSemester-firstSemester+1:0;
 const remainingCredits=semesters.reduce((sum,s)=>sum+s.pendingCredits,0);
 return {semesters,remainingSemesters,remainingYears:remainingSemesters/2,firstSemester,lastSemester,averageWeeklyHours:remainingSemesters?weeklyHours(remainingCredits)/remainingSemesters:0,remainingCredits,openSlots:semesters.reduce((sum,s)=>sum+s.openSlots,0)};
}
