import type { Course, CourseGroup, Program } from './model/types.ts';

interface Block { group: CourseGroup; semester: number; courses: Course[]; x: number; y: number; width: number; height: number }
interface SemesterRow { semester: number; y: number; height: number; blocks: Block[] }
interface Position { semester: number; block: Block; x: number; y: number; width: number; height: number }
export interface Occurrence extends Position { course: Course; slotIndex?: number; assignedCourse?: Course }
interface EmptySlot extends Position { course: Course | null; slotIndex: number; assignedCourse?: Course }
import {normalizePlan} from './domain.ts';
export const SEMESTER_AXIS_WIDTH = 148;
const LABEL_WIDTH = SEMESTER_AXIS_WIDTH;
const BLOCK_GAP = 24;
const HEADER_HEIGHT = 104;
const CARD_WIDTH = 180;
const CARD_HEIGHT = 144;
const CARD_GAP = 20;
const ROW_PADDING = 24;
const COURSES_PER_ROW = 5;
const blockWidth = (slots: number) => {
  const columns = Math.min(COURSES_PER_ROW, slots);
  return 40 + columns * CARD_WIDTH + Math.max(0, columns - 1) * CARD_GAP;
};

export function layoutProgram(model: Program, plan = normalizePlan(model), {showTransfer=false}={}) {
  // Repeated courses keep a fixed slot and group origin across their semesters.
  const pinned = new Map<string,{x:number;slots:Map<string,number>}>();
  let pinnedEnd = LABEL_WIDTH;
  for (const group of model.groups) {
    const courses = model.courses.filter(c => c.groupId === group.id);
    const repeated = courses.filter(c => c.semesters.length > 1);
    if (!repeated.length) continue;
    const slots = Math.max(repeated.length, ...Array.from({length:model.semesters},(_,i)=>courses.filter(c=>c.semesters.includes(i+1)).length));
    pinned.set(group.id,{x:pinnedEnd,slots:new Map(repeated.map((c,i)=>[c.id,i]))});
    pinnedEnd += blockWidth(group.core===false?plan.optionalSlots[group.id].length:slots) + BLOCK_GAP;
  }
  const semesters: SemesterRow[] = [], occurrences: Occurrence[] = [], blocks: Block[] = [], emptySlots: EmptySlot[] = [];
  let y = 0, width = LABEL_WIDTH + blockWidth(1) + BLOCK_GAP;
  for (let semester = (showTransfer||model.courses.some(c=>c.semesters.includes(0))?0:1); semester <= model.semesters; semester++) {
    const present = model.groups.map(group => {
      const offered=model.courses.filter(c=>c.groupId===group.id&&c.semesters.includes(semester));
      if(!offered.length)return null;
      if(group.core===false){
        const entries=plan.optionalSlots[group.id].map((id,slotIndex)=>{
          const assignedCourse=model.courses.find(c=>c.id===id);
          return {course:offered.find(c=>c.id===id)||null,assignedCourse,slotIndex};
        }).filter(entry=>!group.slotSemesters||group.slotSemesters[entry.slotIndex].includes(semester)).sort((a,b)=>(Number((group.slotSemesters?.[b.slotIndex]?.length||1)>1)-Number((group.slotSemesters?.[a.slotIndex]?.length||1)>1))||a.slotIndex-b.slotIndex);
        if(!entries.length)return null;
        const positions=entries.map((e,i)=>i),slotWidth=Math.max(...positions)+1;
        return {group,courses:entries.flatMap(e=>e.course?[e.course]:[]),entries,slots:positions,width:blockWidth(slotWidth),rows:Math.ceil(slotWidth/COURSES_PER_ROW),x:pinned.get(group.id)?.x};
      }
      const pin=pinned.get(group.id),repeatedHere=offered.filter(c=>pin?.slots.has(c.id)).sort((a,b)=>pin!.slots.get(a.id)!-pin!.slots.get(b.id)!),localSlots=new Map(repeatedHere.map((c,i)=>[c.id,i])),used=new Set(localSlots.values());
      const slots=offered.map(c=>{if(localSlots.has(c.id))return localSlots.get(c.id)!;let slot=0;while(used.has(slot))slot++;used.add(slot);return slot;});
      return {group,courses:offered,entries:offered.map(course=>({course})),slots,width:blockWidth(Math.max(...slots)+1),rows:Math.ceil((Math.max(...slots)+1)/COURSES_PER_ROW),x:pin?.x};
    }).filter(b=>b!==null);
    const occupied=present.flatMap(b=>b.x===undefined?[]:[{x:b.x,width:b.width}]);
    const row: SemesterRow = {semester,y,height:semester===0&&!present.length?124:HEADER_HEIGHT+CARD_HEIGHT+CARD_GAP+ROW_PADDING*2,blocks:[]};
    for(const b of present){
      let x=b.x;
      if(x===undefined){
        x=LABEL_WIDTH;
        for(const other of [...occupied].sort((a,b)=>a.x-b.x)){
          if(x+b.width+BLOCK_GAP<=other.x)break;
          if(x<other.x+other.width+BLOCK_GAP)x=other.x+other.width+BLOCK_GAP;
        }
        occupied.push({x,width:b.width});
      }
      const block={group:b.group,semester,courses:b.courses,x,y:y+ROW_PADDING,width:b.width,height:HEADER_HEIGHT+b.rows*(CARD_HEIGHT+CARD_GAP)};
      row.blocks.push(block);blocks.push(block);
      b.entries.forEach((entry,index)=>{
        const occurrence={...entry,semester,block,
          x:block.x+20+(b.slots[index]%COURSES_PER_ROW)*(CARD_WIDTH+CARD_GAP),
          y:block.y+HEADER_HEIGHT+Math.floor(b.slots[index]/COURSES_PER_ROW)*(CARD_HEIGHT+CARD_GAP),
          width:CARD_WIDTH,height:CARD_HEIGHT};
        if(entry.course)occurrences.push({...occurrence,course:entry.course});
        else if("slotIndex" in entry)emptySlots.push({...occurrence,...entry});
      });
      row.height=Math.max(row.height,block.height+ROW_PADDING*2);
      width=Math.max(width,block.x+block.width+BLOCK_GAP);
    }
    semesters.push(row);y+=row.height;
  }
  return {width,height:y,semesters,blocks,occurrences,emptySlots};
}
