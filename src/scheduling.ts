import type { Catalog, MoveRequest, MoveSource, Plan, Program } from './model/types.ts';
import {parseProgram,normalizePlan,blockers} from './domain.ts';

export function moveCourses(model: Program,{courseId,groupId,from}: MoveSource){
 if(!Number.isInteger(from))throw Error('Choose the semester to move from.');
 const group=model.groups?.find(g=>g.id===groupId);
 const courses=model.courses.filter(c=>c.semesters.includes(from)&&(courseId?c.id===courseId:c.groupId===groupId));
 if(!courses.length&&!(group?.slotSemesters?.some(s=>s.includes(from))))throw Error('No courses belong to this block in that semester.');
 return courses;
}
function slotsToMove(model: Program,request: MoveRequest){
 const course=model.courses.find(c=>c.id===request.courseId),group=model.groups?.find(g=>g.id===(course?.groupId||request.groupId));
 if(!group||group.core||!group.slotSemesters||!group.slotCourses)return null;
 const {slotCourses,slotSemesters}=group;
 let index=course?slotCourses.indexOf(course.id):request.slotIndex;
 if(course&&index===-1){
  if(request.to!==0)throw Error('Select this optional course in a slot before moving it.');
  index=slotCourses.findIndex((id,i)=>!id&&slotSemesters[i].includes(request.from));
  if(index<0)throw Error('This group has no empty slot. Move an existing slot or course instead.');
 }
 const indexes=index!==undefined?[index]:slotSemesters.flatMap((s,i)=>s.includes(request.from)?[i]:[]);
 if(!indexes.length||indexes.some(i=>!slotSemesters[i]?.includes(request.from)))throw Error('This slot is not in the source semester.');
 return {group,indexes,slotCourses,slotSemesters};
}
export function validateMove(model: Program,request: MoveRequest){
 const courses=moveCourses(model,request),{from,to}=request;
 if(!Number.isInteger(to)||to<0||to>model.semesters)throw Error(`Choose Transfer credits or a semester from 1 to ${model.semesters}.`);
 if(to===from)throw Error('Choose a different destination.');
 const slots=slotsToMove(model,request);
 const moved=new Set(slots?slots.indexes.map(i=>slots.slotCourses[i]).filter(Boolean):courses.map(c=>c.id));
 if(slots&&request.courseId&&!moved.has(request.courseId)){
  const course=model.courses.find(c=>c.id===request.courseId),selected=model.courses.filter(c=>c.core||model.groups.some(g=>g.slotCourses?.includes(c.id))).map(c=>c.id);
  if(!course)throw Error("Unknown course.");
  const candidate={...course,semesters:[0]},reasons=blockers(model,candidate,selected);
  if(reasons.length)throw Error(reasons.join(' '));moved.add(course.id);
 }
 if(slots&&slots.indexes.some(i=>slots.slotSemesters[i].includes(to)))throw Error('A moved slot already has an occurrence at this destination.');
 const duplicate=courses.find(c=>moved.has(c.id)&&c.semesters.includes(to));
 if(duplicate)throw Error(`${duplicate.name} is already at this destination.`);
 const next=model.courses.map(c=>moved.has(c.id)?{...c,semesters:c.semesters.map(s=>s===from?to:s).sort((a,b)=>a-b)}:c);
 if(to===0)return next;
 const byId=new Map(next.map(c=>[c.id,c]));
 for(const dependent of next)for(const clause of dependent.clauses){
  if(dependent.semesters.includes(0)&&!moved.has(dependent.id))continue;
  if(moved.has(dependent.id)&&!clause.ids.length)throw Error(`${dependent.name} has a condition that cannot be checked automatically: ${clause.text}`);
  for(const id of clause.ids){
   if(!moved.has(dependent.id)&&!moved.has(id))continue;
   const prerequisite=byId.get(id);
   if(!prerequisite)throw Error(`${dependent.name} references unavailable prerequisite #${id}; its semester cannot be verified.`);
   if(prerequisite.semesters.includes(0))continue;
   if(Math.max(...prerequisite.semesters)>=Math.min(...dependent.semesters.filter(s=>s>0)))throw Error(`${prerequisite.name} must finish before ${dependent.name} starts (semester ${Math.max(...prerequisite.semesters)} → ${Math.min(...dependent.semesters.filter(s=>s>0))}).`);
  }
 }
 return next;
}
function rewrite(raw: Catalog,courseSemesters: Map<string,number[]>,slotSemesters: Map<string,number[][]>,count: number,explicit: number[]=[]): Catalog{
 return {...raw,plannerSemesters:count,emptySemesters:explicit,modules:raw.modules.map(module=>({...module,groups:module.groups.map(group=>({...group,...(slotSemesters.has(String(group.id))?{plannerSlots:slotSemesters.get(String(group.id))}:{}),books:group.books.map(entry=>{const semesters=courseSemesters.get(String(entry.book.id))||entry.semesters;return {...entry,semesters,transferCredit:semesters.some(semester=>Number(semester)===0)};})}))}))};
}
function placements(model: Program){return {courses:new Map(model.courses.filter(c=>c.core).map(c=>[c.id,[...c.semesters]])),slots:new Map((model.groups||[]).filter(g=>!g.core).map(g=>[g.id,(g.slotSemesters??[]).map(s=>[...s])]))};}
function compact(raw: Catalog,model: Program,record: Plan,occurrences: Plan["occurrenceStatuses"]){
 const {courses,slots}=placements(model),occupied=new Set([...courses.values(),...[...slots.values()].flat()].flat().filter(s=>s>0));
 const explicit=(raw.emptySemesters||[]).filter(s=>Number.isInteger(s)&&s>0&&s<=model.semesters&&!occupied.has(s));
 const kept=[...new Set([...occupied,...explicit])].sort((a,b)=>a-b),mapping=new Map<number,number>([[0,0],...kept.map((s,i)=>[s,i+1] as const)]);
 const remap=(values: number[])=>values.map(s=>mapping.get(s)!);
 const nextRaw=rewrite(raw,new Map([...courses].map(([id,s])=>[id,remap(s)])),new Map([...slots].map(([id,values])=>[id,values.map(remap)])),kept.length,explicit.map(s=>mapping.get(s)!));
 const occurrenceStatuses=Object.fromEntries(Object.entries(occurrences).map(([id,values])=>[id,Object.fromEntries(Object.entries(values).filter(([s])=>mapping.has(Number(s))).map(([s,status])=>[mapping.get(Number(s)),status]))]));
 const nextModel=parseProgram(nextRaw,record);
 return {raw:nextRaw,...normalizePlan(nextModel,{...record,occurrenceStatuses}),mapping};
}
export function moveSchedule(raw: Catalog,record: Plan,request: MoveRequest){
 const model=parseProgram(raw,record);validateMove(model,request);
 const {courses,slots}=placements(model),selectedSlots=slotsToMove(model,request),movedIds=new Set<string>();
 if(selectedSlots){for(const i of selectedSlots.indexes){const values=slots.get(selectedSlots.group.id)![i];slots.get(selectedSlots.group.id)![i]=values.map(s=>s===request.from?request.to:s).sort((a,b)=>a-b);const id=selectedSlots.slotCourses[i];if(id)movedIds.add(id);}}
 else for(const c of moveCourses(model,request)){courses.set(c.id,c.semesters.map(s=>s===request.from?request.to:s).sort((a,b)=>a-b));movedIds.add(c.id);}
 if(selectedSlots&&request.courseId&&!selectedSlots.slotCourses.includes(request.courseId)){
  const optionalSlots=structuredClone(record.optionalSlots);optionalSlots[selectedSlots.group.id][selectedSlots.indexes[0]]=request.courseId;record={...record,selected:[...record.selected,request.courseId],optionalSlots};movedIds.add(request.courseId);
 }
 const nextRaw=rewrite(raw,courses,slots,model.semesters,raw.emptySemesters||[]),nextModel=parseProgram(nextRaw,record);
 const plan=normalizePlan(model,record),occurrences=structuredClone(plan.occurrenceStatuses);
 for(const id of movedIds){const values=occurrences[id]||{};delete values[request.from];values[request.to]=request.to===0?'finished':'selected';occurrences[id]=values;}
 const result=compact(nextRaw,nextModel,record,occurrences);
 return {...result,destination:result.mapping.get(request.to)};
}
// Compatibility helper for consumers that only need the edited catalog.
export function moveProgram(raw: Catalog,request: MoveRequest){return moveSchedule(raw,normalizePlan(parseProgram(raw)),request).raw;}
export function insertSemester(raw: Catalog,record: Plan,before: number){
 const model=parseProgram(raw,record);if(!Number.isInteger(before)||before<1||before>model.semesters+1)throw Error('Choose where to insert the semester.');
 if(model.semesters>=40)throw Error('A program can contain at most 40 semesters.');
 const {courses,slots}=placements(model),shift=(s: number)=>s>=before?s+1:s;
 const nextRaw=rewrite(raw,new Map([...courses].map(([id,s])=>[id,s.map(shift)])),new Map([...slots].map(([id,values])=>[id,values.map(s=>s.map(shift))])),model.semesters+1,[...(raw.emptySemesters||[]).map(shift),before]);
 const plan=normalizePlan(model,record),occurrenceStatuses=Object.fromEntries(Object.entries(plan.occurrenceStatuses).map(([id,values])=>[id,Object.fromEntries(Object.entries(values).map(([s,status])=>[shift(Number(s)),status]))]));
 return {raw:nextRaw,...normalizePlan(parseProgram(nextRaw,record),{...record,occurrenceStatuses})};
}
