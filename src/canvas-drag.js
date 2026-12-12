import {validateMove} from './scheduling.js';

// Pointer coordinates and row rectangles stay in viewport units at any canvas zoom.
export function bindCanvasDrag({model,onMove,onStart,onError}){
 const planner=document.querySelector('#planner'),viewport=document.querySelector('.planner-scroll');if(!planner)return;
 planner._disposeDrag?.();
 const controller=new AbortController(),options={signal:controller.signal};let pending=null,drag=null,frame=0,suppressUntil=0;
 const rows=()=>[...planner.querySelectorAll('[data-semester-row]')];
 const update=()=>{
  if(!drag)return;
  const bounds=viewport.getBoundingClientRect();
  const inside=drag.x>=bounds.left&&drag.x<=bounds.right&&drag.y>=bounds.top&&drag.y<=bounds.bottom;
  const row=inside?rows().find(el=>{const r=el.getBoundingClientRect();return drag.y>=r.top&&drag.y<r.bottom;}):null;
  rows().forEach(el=>el.classList.toggle('drop-current',el===row));
  drag.to=row?Number(row.dataset.semesterRow):null;
  const reason=drag.to!==null?drag.reasons.get(drag.to):'Drop inside a semester row';
  drag.badge.textContent=reason||(drag.to===0?'Transfer credits · Finished':`Move to semester ${drag.to}`);drag.badge.classList.toggle('drag-blocked',!!reason);
  drag.badge.style.left=`${Math.max(8,Math.min(drag.x+16,innerWidth-drag.badge.offsetWidth-8))}px`;
  drag.badge.style.top=`${Math.max(8,Math.min(drag.y+18,innerHeight-drag.badge.offsetHeight-8))}px`;
 };
 const tick=()=>{
  if(!drag)return;
  const r=viewport.getBoundingClientRect(),edge=60;
  if(drag.x>=r.left&&drag.x<=r.right&&drag.y>=r.top&&drag.y<=r.bottom){
   const speed=(p,min,max)=>p<min+edge?-Math.ceil((min+edge-p)/4):p>max-edge?Math.ceil((p-max+edge)/4):0;
   viewport.scrollBy(speed(drag.x,r.left,r.right),speed(drag.y,r.top,r.bottom));
  }
  update();frame=requestAnimationFrame(tick);
 };
 const finish=(commit=false)=>{
  pending=null;if(!drag)return;
  const current=drag;drag=null;cancelAnimationFrame(frame);current.badge.remove();current.source.classList.remove('drag-source');document.body.classList.remove('canvas-dragging');
  rows().forEach(el=>{el.classList.remove('drop-allowed','drop-blocked','drop-current');el.removeAttribute('data-drop-label');});
  suppressUntil=performance.now()+350;
  if(commit&&current.to!==null){const reason=current.reasons.get(current.to);if(reason)onError?.(reason);else try{onMove({...current.request,to:current.to});}catch(error){onError?.(error.message);}}
 };
 planner.addEventListener('pointerdown',event=>{
  if(event.button!==0||event.pointerType!=='mouse')return;
  if(event.target.closest('select,input,a,[data-select],[data-replace]'))return;
  const slot=event.target.closest('[data-slot-group]'),card=event.target.closest('[data-card]'),header=event.target.closest('.block-header');if(!card&&!header&&!slot)return;
  const group=header?.closest('[data-group]'),source=card||slot||group;
  pending={source,id:event.pointerId,x:event.clientX,y:event.clientY,request:slot?{groupId:slot.dataset.slotGroup,slotIndex:Number(slot.dataset.slotIndex),from:Number(slot.dataset.slotSemester)}:card?{courseId:card.dataset.card,from:Number(card.dataset.semester)}:{groupId:group.dataset.group,from:Number(group.dataset.groupSemester)}};
 },options);
 document.addEventListener('pointermove',event=>{
  if(pending&&!drag&&event.pointerId===pending.id&&Math.hypot(event.clientX-pending.x,event.clientY-pending.y)>6){
   onStart?.();const reasons=new Map(),m=model();
   for(const row of rows()){const to=Number(row.dataset.semesterRow);let reason='';try{validateMove(m,{...pending.request,to});}catch(error){reason=error.message;}reasons.set(to,reason);row.classList.add(reason?'drop-blocked':'drop-allowed');row.dataset.dropLabel=reason?'Unavailable':`Drop in semester ${to}`;}
   const badge=document.createElement('div');badge.className='canvas-drag-badge';badge.setAttribute('role','status');document.body.append(badge);
   drag={...pending,x:event.clientX,y:event.clientY,reasons,badge};drag.source.classList.add('drag-source');document.body.classList.add('canvas-dragging');frame=requestAnimationFrame(tick);
  }
  if(drag){event.preventDefault();drag.x=event.clientX;drag.y=event.clientY;update();}
 },{...options,passive:false});
 document.addEventListener('pointerup',event=>{if(drag){drag.x=event.clientX;drag.y=event.clientY;update();}finish(true);},options);
 document.addEventListener('pointercancel',()=>finish(),options);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&drag){event.preventDefault();event.stopPropagation();finish();}},{...options,capture:true});
 window.addEventListener('blur',()=>finish(),options);
 planner.addEventListener('click',event=>{if(performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();}},{...options,capture:true});
 planner.addEventListener('dragstart',event=>event.preventDefault(),options);
 planner._disposeDrag=()=>{finish();controller.abort();};
}
