import {semesterName} from './occurrences.js';
import {moveCourses,validateMove} from './scheduling.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function openMoveDialog(model,{courseId,groupId,from,opener,onMove}){
 if(document.querySelector('#move-dialog'))return;
 const course=model.courses.find(c=>c.id===courseId),group=model.groups.find(g=>g.id===groupId);
 const sources=course?course.semesters:[from];
 let source=from??sources[0],target=null;
 const dialog=document.createElement('dialog');dialog.id='move-dialog';dialog.className='move-dialog';dialog.setAttribute('aria-labelledby','move-title');
 dialog.innerHTML=`<button class="close-move" aria-label="Close move dialog">×</button><span class="program-tag">MOVE ${course?'COURSE':'SEMESTER BLOCK'}</span><h2 id="move-title">${esc(course?.name||group.name)}</h2><p>Transfer credits waive prerequisites and are locked as Finished. Moving to a semester resets that occurrence to Selected. Empty semesters are removed and renumbered.</p><label class="move-source">Move from semester<select aria-label="Move from semester">${sources.map(s=>`<option value="${s}" ${s===source?'selected':''}>${semesterName(s)}</option>`).join('')}</select></label><p class="move-summary"></p><div class="move-targets" role="group" aria-label="Destination semester"></div><p class="move-error" role="alert"></p><div class="move-actions"><button data-cancel-move>Cancel</button><button class="primary" data-confirm-move disabled>Move</button></div>`;
 document.body.append(dialog);
 const request=to=>({courseId,groupId,from:source,to});
 const renderTargets=()=>{
  target=null;dialog.querySelector('[data-confirm-move]').disabled=true;
  const count=course?1:group.slotSemesters?group.slotSemesters.filter(s=>s.includes(source)).length:moveCourses(model,request(source)).length;
  dialog.querySelector('.move-summary').textContent=course&&sources.length>1?'Only this semester’s occurrence will move.':course?'Choose a destination semester.':`${count} ${group?.slotSemesters?'slots':'courses'} will move together, including empty slots. Other semesters of this group stay in place.`;
  dialog.querySelector('.move-targets').innerHTML=Array.from({length:model.semesters+1},(_,to)=>{let reason='';try{validateMove(model,request(to));}catch(error){reason=error.message;}
   return `<button class="move-target" data-move-target="${to}" aria-pressed="false" ${reason?'disabled':''}><strong>${semesterName(to)}</strong><span>${esc(reason||(to===0?'Recognized credits · Finished':to<source?'Move earlier · Selected':'Move later · Selected'))}</span></button>`;
  }).join('');
  dialog.querySelectorAll('[data-move-target]').forEach(button=>button.onclick=()=>{target=Number(button.dataset.moveTarget);dialog.querySelectorAll('[data-move-target]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));dialog.querySelector('[data-confirm-move]').disabled=false;dialog.querySelector('.move-error').textContent='';});
 };
 dialog.querySelector('select').onchange=event=>{source=Number(event.target.value);renderTargets();};
 dialog.querySelector('.close-move').onclick=dialog.querySelector('[data-cancel-move]').onclick=()=>dialog.close();
 dialog.querySelector('[data-confirm-move]').onclick=()=>{try{onMove(request(target));dialog.close();}catch(error){dialog.querySelector('.move-error').textContent=error.message;}};
 dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});});
 dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();});
 renderTargets();dialog.showModal();
}
