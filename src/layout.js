import {normalizePlan} from './domain.js';
export const SEMESTER_AXIS_WIDTH = 148;
const LABEL_WIDTH = SEMESTER_AXIS_WIDTH;
const BLOCK_GAP = 24;
const HEADER_HEIGHT = 104;
const CARD_WIDTH = 180;
const CARD_HEIGHT = 144;
const CARD_GAP = 20;
const ROW_PADDING = 24;
const COURSES_PER_ROW = 5;
const blockWidth = slots => {
  const columns = Math.min(COURSES_PER_ROW, slots);
  return 40 + columns * CARD_WIDTH + Math.max(0, columns - 1) * CARD_GAP;
};

export function layoutProgram(model, plan = normalizePlan(model), {showTransfer=false}={}) {
  // Repeated courses keep a fixed slot and group origin across their semesters.
  const pinned = new Map();
  let pinnedEnd = LABEL_WIDTH;
  for (const group of model.groups) {
    const courses = model.courses.filter(c => c.groupId === group.id);
    const repeated = courses.filter(c => c.semesters.length > 1);
    if (!repeated.length) continue;
    const slots = Math.max(repeated.length, ...Array.from({length:model.semesters},(_,i)=>courses.filter(c=>c.semesters.includes(i+1)).length));
    pinned.set(group.id,{x:pinnedEnd,slots:new Map(repeated.map((c,i)=>[c.id,i]))});
    pinnedEnd += blockWidth(group.core===false?plan.optionalSlots[group.id].length:slots) + BLOCK_GAP;
  }
  const semesters = [], occurrences = [], blocks = [], emptySlots = [];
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
        return {group,courses:entries.filter(e=>e.course).map(e=>e.course),entries,slots:positions,width:blockWidth(slotWidth),rows:Math.ceil(slotWidth/COURSES_PER_ROW),x:pinned.get(group.id)?.x};
      }
      const pin=pinned.get(group.id),repeatedHere=offered.filter(c=>pin?.slots.has(c.id)).sort((a,b)=>pin.slots.get(a.id)-pin.slots.get(b.id)),localSlots=new Map(repeatedHere.map((c,i)=>[c.id,i])),used=new Set(localSlots.values());
      const slots=offered.map(c=>{if(localSlots.has(c.id))return localSlots.get(c.id);let slot=0;while(used.has(slot))slot++;used.add(slot);return slot;});
      return {group,courses:offered,entries:offered.map(course=>({course})),slots,width:blockWidth(Math.max(...slots)+1),rows:Math.ceil((Math.max(...slots)+1)/COURSES_PER_ROW),x:pin?.x};
    }).filter(Boolean);
    const occupied=present.filter(b=>b.x!==undefined).map(b=>({x:b.x,width:b.width}));
    const row = {semester,y,height:semester===0&&!present.length?124:HEADER_HEIGHT+CARD_HEIGHT+CARD_GAP+ROW_PADDING*2,blocks:[]};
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
        if(entry.course)occurrences.push(occurrence);else emptySlots.push(occurrence);
      });
      row.height=Math.max(row.height,block.height+ROW_PADDING*2);
      width=Math.max(width,block.x+block.width+BLOCK_GAP);
    }
    semesters.push(row);y+=row.height;
  }
  return {width,height:y,semesters,blocks,occurrences,emptySlots};
}
