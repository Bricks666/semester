import type { Catalog, Course, CourseGroup, Plan, Program, StudyStatus } from './model/types.ts';
import {aggregateStatus} from './occurrences.ts';
import {normalizeAcademic} from './gpa.ts';
export function parseProgram(raw: Catalog, record: Partial<Plan> = {}): Program {
  if (!raw || !Array.isArray(raw.modules) || !raw.modules.length) throw Error('Expected a program JSON file with a nonempty modules array.');
  const courses: Course[] = [], groups: CourseGroup[] = [], modules: Program["modules"] = [], seen = new Set();
  const number = (v: unknown, label: string) => { if (v === null || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0) throw Error(`Invalid ${label}.`); return Number(v); };
  for (const m of raw.modules) {
    if (!Array.isArray(m.groups)) throw Error('Each module must contain groups.');
    const module = {id: String(m.id), name: m.nameEng || m.name || 'Module', limit: number(m.credit, 'module credits')}; modules.push(module);
    for (const g of m.groups) {
      if (!Array.isArray(g.books)) throw Error('Each group must contain books.');
      if (groups.some(x => x.id === String(g.id))) throw Error('Duplicate group identifier.');
      const group: CourseGroup = {id: String(g.id), moduleId: module.id, name: g.nameEng || g.name || 'Course group', limit: number(g.creditLimit, 'group credit limit'), courses: [], core: false, exclusive: false};
      for (const entry of g.books) {
        const b = entry.book;
        if (!b || b.id == null || !Array.isArray(entry.semesters) || !entry.semesters.length) throw Error('Each course needs an ID, book details and semesters.');
        const id = String(b.id); if (seen.has(id)) throw Error(`Duplicate course ID ${id}.`); seen.add(id);
        const semesters = [...new Set(entry.semesters.map((s: number | string) => number(s, 'semester'))) ].sort((a,b)=>a-b);
        if (semesters.some(s => !Number.isInteger(s) || s < (entry.transferCredit===true?0:1) || s > 40)) throw Error('Semesters must be integers from 1 to 40.');
        const lines = raw.conditionsEng?.[id] ?? raw.conditions?.[id] ?? [];
        if (!Array.isArray(lines) || lines.some(x => typeof x !== 'string')) throw Error('Invalid prerequisite conditions.');
        const clauses = lines.filter(s => s.trim() && !/^\[\]\s*$/.test(s)).map(text => ({text, any: /^One of:|^ერთ-ერთი:/i.test(text), ids: [...text.matchAll(/\[(\d+)\]/g)].map(x=>x[1])}));
        if (entry.conditionStatus && !clauses.length && !lines.length) clauses.push({text:'Prerequisite information is missing from this file.', ids:[], any:false});
        const c = {id, name:b.altName || b.name || `Course ${id}`, code:b.code || id, credits:number(b.credit, 'course credits'), semesters, groupId:group.id, moduleId:module.id, clauses, core:false, transferred:false};
        courses.push(c); group.courses.push(id);
      }
      const members = courses.filter(c=>c.groupId===group.id);
      const availableCredits = members.reduce((n,c)=>n+c.credits,0);
      group.exclusive = availableCredits > group.limit;
      group.core = Math.abs(availableCredits-group.limit)<1e-8;
      members.forEach(c=>{c.core=group.core;});
      if(!group.core){
        const count=groupSlotCount({courses},group),offered=[...new Set(members.flatMap(c=>c.semesters))].sort((a,b)=>a-b);
        group.slotSemesters=Array.from({length:count},(_,i)=>{
          const value=g.plannerSlots?.[i];
          return Array.isArray(value)&&value.length&&value.every((s: number)=>Number.isInteger(s)&&s>=0&&s<=40)?[...new Set<number>(value)].sort((a,b)=>a-b):[...offered];
        });
        group.slotCourses=Array.from({length:count},(_,i)=>record.optionalSlots?.[group.id]?.[i]||null);
        for(const c of members){const index=group.slotCourses.indexOf(c.id);c.semesters=index>=0?[...group.slotSemesters[index]]:[...new Set(group.slotSemesters.flat())].sort((a,b)=>a-b);c.transferred=index>=0&&c.semesters.includes(0);}
      }else members.forEach(c=>c.transferred=c.semesters.includes(0));
      groups.push(group);
    }
  }
  if (!courses.length) throw Error('The file contains no courses.');
  return {name:raw.program?.nameEng || raw.program?.name || 'Untitled program', courses, groups, modules, semesters:Math.max(raw.plannerSemesters!==undefined&&Number.isInteger(raw.plannerSemesters)&&raw.plannerSemesters>=0&&raw.plannerSemesters<=40?raw.plannerSemesters:0,...courses.flatMap(c=>c.semesters)), total:modules.reduce((n,m)=>n+m.limit,0)};
}
export const credits = (model: Pick<Program,"courses">, ids: string[], predicate: (course: Course)=>boolean=()=>true) => model.courses.filter(c=>ids.includes(c.id)&&predicate(c)).reduce((n,c)=>n+c.credits,0);
export function missingPrerequisites(model: Pick<Program,"courses">, course: Course, selected: string[]) {
  if(course.semesters.includes(0))return [];
  return course.clauses.filter(clause => {
    const fulfilled = (id: string) => selected.includes(id) && model.courses.some(c=>c.id===id && c.semesters[0]<course.semesters[0]);
    return !clause.ids.length || !(clause.any ? clause.ids.some(fulfilled) : clause.ids.every(fulfilled));
  });
}
export function blockers(model: Program, course: Course, selected: string[]) {
  if (selected.includes(course.id)) return [];
  const reasons = missingPrerequisites(model,course,selected).map(c=>c.ids.length ? `${c.any?'Select one of':'Select'}: ${c.ids.map(id=>model.courses.find(c=>c.id===id)?.name || `unavailable course #${id}`).join(c.any?' or ':', ')} in an earlier semester.` : `Unresolved condition: ${c.text}`);
  const g=model.groups.find(g=>g.id===course.groupId), m=model.modules.find(m=>m.id===course.moduleId);
  if(!g||!m)throw Error("Unknown course group or module.");
  if(credits(model,selected,c=>c.groupId===g.id)+course.credits>g.limit) reasons.push(`${g.name}: the ${g.limit}-credit limit would be exceeded.`);
  if(credits(model,selected,c=>c.moduleId===m.id)+course.credits>m.limit) reasons.push(`${m.name}: the ${m.limit}-credit limit would be exceeded.`);
  if(!g.core&&model.courses.filter(c=>c.groupId===g.id&&selected.includes(c.id)).length>=groupSlotCount(model,g))reasons.push('This group has no empty slot. Replace a selected optional course instead.');
  return reasons;
}
export function removeCascade(model: Program, selected: string[], id: string) {
  let next=selected.filter(x=>x!==id), changed=true;
  while(changed){ const valid=next.filter(id=>model.courses.some(c=>c.id===id&&!missingPrerequisites(model,c,next).length)); changed=valid.length!==next.length; next=valid; }
  return next;
}

export const STUDY_STATUSES: StudyStatus[] = ['selected','ongoing','finished'];
export function groupSlotCount(model: Pick<Program,"courses">,group: CourseGroup){
 const choices=model.courses.filter(c=>c.groupId===group.id).map(c=>c.credits).sort((a,b)=>a-b);
 let total=0,count=0;for(const credit of choices){if(total+credit>group.limit+1e-8)break;total+=credit;count++;}
 return count;
}
export function normalizePlan(model: Program, record: Partial<Plan> = {}): Plan {
  const requested = new Set(Array.isArray(record.selected) ? record.selected : []);
  const selected = model.courses.filter(c=>c.core || c.transferred || requested.has(c.id)).map(c=>c.id);
  const occurrenceStatuses: Plan["occurrenceStatuses"]={},statuses: Plan["statuses"]={};
  for(const course of model.courses.filter(c=>selected.includes(c.id))){
    const savedStatus=record.statuses?.[course.id];
    const fallback=savedStatus&&STUDY_STATUSES.includes(savedStatus)?savedStatus:'selected';
    occurrenceStatuses[course.id]=Object.fromEntries(course.semesters.map(semester=>{
      const status=record.occurrenceStatuses?.[course.id]?.[semester];
      return [semester,semester===0?'finished':status&&STUDY_STATUSES.includes(status)?status:fallback];
    }));
    statuses[course.id]=aggregateStatus(Object.values(occurrenceStatuses[course.id]));
  }
  const optionalSlots: Plan["optionalSlots"]={};
  for(const group of model.groups.filter(g=>!g.core)){
    const valid=new Set(model.courses.filter(c=>c.groupId===group.id&&selected.includes(c.id)).map(c=>c.id));
    const assigned=new Set();
    const slots=Array.from({length:groupSlotCount(model,group)},(_,i)=>{
      const id=record.optionalSlots?.[group.id]?.[i];if(id&&valid.has(id)&&!assigned.has(id)){assigned.add(id);return id;}return null;
    });
    for(const id of valid)if(!assigned.has(id)){const i=slots.indexOf(null);if(i>=0){slots[i]=id;assigned.add(id);}}
    optionalSlots[group.id]=slots;
  }
  return {selected,statuses,occurrenceStatuses,optionalSlots,...normalizeAcademic(model,record)};
}
export function statusCredits(model: Program, plan: Plan, status: StudyStatus) {
  return credits(model,plan.selected,c=>plan.statuses[c.id]===status);
}
export function transitionCourse(model: Program, record: Partial<Plan>, id: string, status: StudyStatus | "unselected") {
  const plan=normalizePlan(model,record), course=model.courses.find(c=>c.id===id);
  if(!course)throw Error('Unknown course.');
  if(course.transferred)throw Error('Transferred occurrences are Finished and cannot be changed. Move the course back to a semester first.');
  if(status==='unselected'){
    if(course.core)throw Error('Core courses are always included in the plan.');
    if(plan.statuses[id]==='finished')throw Error('Finished courses cannot be replaced or cleared.');
    let selected=plan.selected.filter(x=>x!==id),changed=true;
    while(changed){
      const next=selected.filter(id=>{const c=model.courses.find(c=>c.id===id);return !!c&&(c.core||!missingPrerequisites(model,c,selected).length);});
      changed=next.length!==selected.length;selected=next;
    }
    const removedFinished=model.courses.find(c=>plan.selected.includes(c.id)&&!selected.includes(c.id)&&plan.statuses[c.id]==='finished');
    if(removedFinished)throw Error(`This change would remove the finished course ${removedFinished.name}.`);
    const invalidCore=model.courses.find(c=>c.core&&missingPrerequisites(model,c,selected).some(clause=>!missingPrerequisites(model,c,plan.selected).includes(clause)));
    if(invalidCore)throw Error(`This course is required by the core course ${invalidCore.name}.`);
    return normalizePlan(model,{...plan,selected,statuses:plan.statuses});
  }
  if(!STUDY_STATUSES.includes(status))throw Error('Unknown study status.');
  if(!plan.selected.includes(id)){
    const reasons=blockers(model,course,plan.selected);
    if(reasons.length)throw Error(reasons.join(' '));
    plan.selected.push(id);
  }
  return normalizePlan(model,{...plan,selected:plan.selected,statuses:{...plan.statuses,[id]:status},occurrenceStatuses:{...plan.occurrenceStatuses,[id]:Object.fromEntries(course.semesters.map(s=>[s,status]))}});
}

export function chooseOptional(model: Program,record: Partial<Plan>,groupId: string,index: number,newId: string | null){
 const plan=normalizePlan(model,record);const group=model.groups.find(g=>g.id===groupId);
 if(!group||group.core)throw Error('Choose an optional course group.');
 const slots=plan.optionalSlots[groupId];
 if(!Number.isInteger(index)||index<0||index>=slots.length)throw Error('Unknown optional course slot.');
 const oldId=slots[index];
 if(oldId&&Object.values(plan.occurrenceStatuses[oldId]).includes('finished'))throw Error('Finished courses cannot be replaced or cleared.');
 if(newId===oldId)return plan;
 let course=newId?model.courses.find(c=>c.id===newId&&c.groupId===groupId):undefined;
 if(newId&&!course)throw Error('Choose a course from this group.');
 if(newId&&plan.selected.includes(newId))throw Error('This course is already selected.');
 if(course&&group.slotSemesters){const semesters=group.slotSemesters[index];const placed={...course,semesters,transferred:semesters.includes(0)};course=placed;model={...model,courses:model.courses.map(c=>c.id===newId?placed:c)};}
 let selected=plan.selected.filter(id=>id!==oldId);
 if(course&&newId){const reasons=blockers(model,course,selected);if(reasons.length)throw Error(reasons.join(' '));selected.push(newId);}
 let changed=true;
 while(changed){const next=selected.filter(id=>{const c=model.courses.find(c=>c.id===id);return !!c&&(c.core||!missingPrerequisites(model,c,selected).length);});changed=next.length!==selected.length;selected=next;}
 if(newId&&!selected.includes(newId))throw Error('The replacement course has unmet prerequisites.');
 const removedFinished=model.courses.find(c=>plan.selected.includes(c.id)&&!selected.includes(c.id)&&plan.statuses[c.id]==='finished');
 if(removedFinished)throw Error(`This change would remove the finished course ${removedFinished.name}.`);
 const invalidCore=model.courses.find(c=>c.core&&missingPrerequisites(model,c,selected).some(clause=>!missingPrerequisites(model,c,plan.selected).includes(clause)));
 if(invalidCore)throw Error(`This change would block the core course ${invalidCore.name}.`);
 const statuses={...plan.statuses};if(newId)statuses[newId]=group.slotSemesters?.[index]?.includes(0)?'finished':'selected';
 const occurrenceStatuses={...plan.occurrenceStatuses};if(newId)delete occurrenceStatuses[newId];
 const optionalSlots=Object.fromEntries(Object.entries(plan.optionalSlots).map(([id,values])=>[id,[...values]]));
 optionalSlots[groupId][index]=newId||null;
 return normalizePlan(model,{...plan,selected,statuses,optionalSlots,occurrenceStatuses});
}

export function transitionOccurrence(model: Program,record: Partial<Plan>,id: string,semester: number,status: StudyStatus | "unselected"){
 const plan=normalizePlan(model,record),course=model.courses.find(c=>c.id===id);
 if(!course||!course.semesters.includes(semester))throw Error('Unknown course occurrence.');
 if(semester===0)throw Error('Transfer credits are always Finished. Move this occurrence to a semester to change its status.');
 if(status==='unselected')return transitionCourse(model,plan,id,status);
 if(!STUDY_STATUSES.includes(status))throw Error('Unknown study status.');
 if(!plan.selected.includes(id))return transitionCourse(model,plan,id,status);
 return normalizePlan(model,{...plan,occurrenceStatuses:{...plan.occurrenceStatuses,[id]:{...plan.occurrenceStatuses[id],[semester]:status}}});
}
