import {openSemesterDialog} from './semester-dialog.js';
import {bindCanvasDrag} from './canvas-drag.js';
import {openMoveDialog} from './move-dialog.js';
import {moveSchedule,insertSemester} from './scheduling.js';
import {occurrenceStatus,semesterName} from './occurrences.js';
import {openCourseGraph} from './course-graph.js';
import {bindStatistics,dismissStatistics} from './statistics-tooltip.js';
import {atom,computed} from '@reatom/core';
import {parseProgram,credits,blockers,normalizePlan,transitionCourse,transitionOccurrence,chooseOptional} from './domain.js';
import './style.css';
import {navigation,overview,canvas,courseControls,programHeader} from './views.js';
import {layoutProgram,SEMESTER_AXIS_WIDTH} from './layout.js';
import {planner,settings,scoreEditor} from './gpa-views.js';
import {calculateGpa,formatGpa,scoreGrade,updateScore,validateBands,DEFAULT_GRADE_BANDS} from './gpa.js';
import {dependentCourses} from './relations.js';
import {readNavigation,resolveNavigation,navigationUrl} from './navigation.js';
const key='semester.workspace.v1';
let saved={}, initialError='',migrationNeeded=false;
try{saved=JSON.parse(localStorage.getItem(key)||'{}');if(!Array.isArray(saved.programs))saved={};for(const p of saved.programs||[]) {const m=parseProgram(p.raw,p);if(!Array.isArray(p.selected))throw Error('Invalid saved selections.');const plan=normalizePlan(m,p);if(JSON.stringify({selected:p.selected,statuses:p.statuses,scores:p.scores,expectedScores:p.expectedScores,gradingBands:p.gradingBands,optionalSlots:p.optionalSlots,occurrenceStatuses:p.occurrenceStatuses})!==JSON.stringify(plan))migrationNeeded=true;Object.assign(p,plan);}}catch{initialError='Saved workspace could not be read. Import a program to start again.';saved={};}
const programs=atom(saved.programs||[],'programs');
const activeId=atom(saved.activeId||saved.programs?.[0]?.id||'','activeId');
const theme=atom(saved.theme||'system','theme');
const focus=atom('','focusedCourse');
let focusedSemester=null;
const view=atom('overview','workspaceView');
const zoom=atom(1,'canvasZoom');
const canvasPositions=new Map();
function rememberCanvas(){const box=document.querySelector('.planner-scroll');if(box)canvasPositions.set(activeId(),{x:box.scrollLeft,y:box.scrollTop,zoom:zoom()});}
function restoreCanvas(){const box=document.querySelector('.planner-scroll'),pos=canvasPositions.get(activeId());if(box&&pos){box.scrollLeft=pos.x;box.scrollTop=pos.y;}}
function switchView(next){navigate({tab:next,courseId:next==='canvas'?focus():''});}

const notice=atom(initialError,'notice');
const active=computed(()=>programs().find(p=>p.id===activeId()),'activeProgram');
const model=computed(()=>active()?parseProgram(active().raw,active()):null,'programModel');
let allLines=true;
let courseClickTimer;
function writeNavigation(replace=false){
 const url=navigationUrl(location.href,{programId:activeId(),tab:view(),courseId:focus()});
 if(url!==location.pathname+location.search+location.hash)history[replace?'replaceState':'pushState'](null,'',url);
}
function applyNavigation(state){
 const changed=state.programId!==activeId();
 activeId.set(state.programId);view.set(state.tab);focus.set(state.courseId);
 if(changed)zoom.set(canvasPositions.get(state.programId)?.zoom||1);
 if(state.unavailable)notice.set('The program in this link is not available on this device. Import it or choose a saved program.');
}
function navigate(patch){
 rememberCanvas();
 applyNavigation(resolveNavigation({programId:activeId(),tab:view(),courseId:focus(),...patch},programs(),activeId()));
 writeNavigation();render();
}
function restoreNavigation(){
 rememberCanvas();applyNavigation(readNavigation(location.href,programs(),activeId()));writeNavigation(true);render();
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persist(){try{localStorage.setItem(key,JSON.stringify({programs:programs(),activeId:activeId(),theme:theme()}));notice.set('All changes saved on this device');}catch{notice.set('Changes could not be saved. Device storage may be full. Export your program to keep a backup.');}}
function updatePlan(plan){programs.set(ps=>ps.map(p=>p.id===activeId()?{...p,...plan}:p));persist();}
function add(raw,name){const m=parseProgram(raw);const p={id:crypto.randomUUID(),name,raw,...normalizePlan(m)};programs.set(ps=>[...ps,p]);activeId.set(p.id);focus.set('');view.set('overview');zoom.set(1);persist();writeNavigation();}
const media=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){document.documentElement.dataset.theme=theme()==='system'?(media.matches?'dark':'light'):theme();}
media.addEventListener('change',applyTheme);
function render(){
 clearTimeout(courseClickTimer);
 document.querySelector('#planner')?._disposeDrag?.();
 dismissStatistics();
 document.querySelector('#grade-dialog')?.close();document.querySelector('#course-picker')?.close();document.querySelector('#rename-dialog')?.close();document.querySelector('#course-graph-dialog')?.close();document.querySelector('#move-dialog')?.close();document.querySelector('#semester-dialog')?.close();
 applyTheme(); document.body.classList.toggle('canvas-mode',view()==='canvas'&&!!active()); const p=active(), m=model();
 document.querySelector('#app').innerHTML=`<aside class="sidebar"><a class="brand" href="#"><img class="brand-icon" src="/icon.svg" alt="" width="32" height="32"> semester<span class="brand-dot">.</span></a><div class="workspace-label">YOUR WORKSPACE</div><div class="program-list">${programs().map(pr=>`<div class="program-row ${pr.id===activeId()?'current':''}"><button class="program ${pr.id===activeId()?'current':''}" data-program="${esc(pr.id)}"><span>▤</span><span>${esc(pr.name)}</span></button>${pr.id===activeId()?`<button class="program-actions-trigger" popovertarget="program-actions" aria-label="Actions for saved program ${esc(pr.name)}" title="Actions for ${esc(pr.name)}">⋯</button>`:''}</div>`).join('')||'<p class="muted">Your programs will appear here.</p>'}</div><button class="import sidebar-import" data-upload>＋ Import a program</button><div class="sidebar-bottom"><div class="local-note"><span class="status-dot"></span> Local by design<p>Your plans stay on your device.<br>No account. No distractions.</p></div><label class="theme-label">Appearance<select id="theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></div></aside>
 <main><header class="topbar">${m?programHeader(m,p)+navigation(view()):'<span class="workspace-welcome">Your workspace</span>'}<span class="offline"><span class="status-dot"></span>${navigator.onLine?'Ready for offline planning':'Working offline'}</span></header><section class="content">
 ${m?(view()==='overview'?overview(m,p):view()==='gpa'?planner(m,p):canvas(m,p,allLines,zoom())):`<section class="empty"><div class="empty-icon">▦</div><span class="program-tag">MAKE ROOM FOR WHAT'S NEXT</span><h2>A clear path starts here.</h2><p>Bring your university program into one connected view.<br>Plan semesters, explore prerequisites, and make every credit count.</p><button class="primary" data-upload>＋ Import your program</button><button id="sample">Explore the example program ↗</button><p class="small">JSON program files · Saved automatically · Works offline</p></section>`}
 <footer><span>Made for the bigger picture.</span><span id="notice" role="status">${esc(notice()||'Your workspace is saved on this device')}</span></footer></section></main><input id="upload" type="file" accept=".json,application/json" multiple hidden>${p?`<div id="program-actions" class="saved-program-actions" popover="auto" aria-label="Saved program actions"><span class="program-tag">SAVED PROGRAM</span><h3>${esc(p.name)}</h3><button id="rename">Rename saved program</button><button id="export">Export backup</button><button id="delete" class="danger">Delete saved program</button></div>`:''}`;
 document.querySelector('#theme').value=theme();
 if(m&&view()==='canvas'){drawGrid(m,p);drawDetails(m,p);restoreCanvas();}
 bind();
}
function courseLink(id,name,className=''){
 const href=navigationUrl(location.href,{programId:activeId(),tab:'canvas',courseId:id});
 return `<a href="${esc(href)}" class="course-relation-link ${className}" data-course-link="${esc(id)}" title="${esc(name)}">${esc(name)}</a>`;
}
function drawGrid(m,p){
 const planner=document.querySelector('#planner');
 const layout=layoutProgram(m,p,{showTransfer:true});
 planner.dataset.width=layout.width;planner.dataset.height=layout.height;
 planner.style.width=`${layout.width}px`;planner.style.height=`${layout.height}px`;
 const cardHtml=({course:c,semester,block,x,y})=>{
  const chosen=p.selected.includes(c.id),reasons=blockers(m,c,p.selected),status=occurrenceStatus(p,c,semester);
  return `<article class="course ${chosen?`selected status-${status}`:''} ${reasons.length?'blocked':''} ${focus()===c.id?'focused':''}" style="left:${x-block.x}px;top:${y-block.y}px" data-card="${esc(c.id)}" data-semester="${semester}"><button class="card-detail" data-focus="${esc(c.id)}" aria-label="Details for ${esc(c.name)}"><span class="course-code">${esc(c.code)}</span><span class="course-kind">${c.core?'Core':'Optional'}</span><h4>${esc(c.name)}</h4>${status==='finished'?`<span class="course-score" data-score-display="${esc(c.id)}">${p.scores[c.id]===undefined?'Score not entered':`Score ${p.scores[c.id]} / 100 · ${scoreGrade(p.scores[c.id],p.gradingBands).code}`}</span>`:''}${c.semesters.length>1?`<span class="repeat">${c.semesters.map(semesterName).join(' + ')}</span>`:''}</button>${courseControls(m,p,c,'card',semester)}</article>`;
 };
 planner.innerHTML=`<svg class="connections" width="${layout.width}" height="${layout.height}" aria-hidden="true"><defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7" fill="currentColor"/></marker></defs></svg>`+
 layout.semesters.map(row=>`<div class="semester-row" data-semester-row="${row.semester}" style="top:${row.y}px;width:${layout.width}px;height:${row.height}px"></div>`).join('')+
 layout.blocks.map(block=>{
  const g=block.group,groupCredits=credits(m,p.selected,c=>c.groupId===g.id),semesterCredits=block.courses.filter(c=>p.selected.includes(c.id)).reduce((n,c)=>n+c.credits,0);
  const titleId=`group-${g.id}-semester-${block.semester}`;
  const slotCount=g.core?0:layout.emptySlots.filter(o=>o.block===block).length+block.courses.length;
  return `<section class="semester-group ${g.exclusive?'choice-group':''}" data-group="${esc(g.id)}" data-group-semester="${block.semester}" aria-labelledby="${esc(titleId)}" style="left:${block.x}px;top:${block.y}px;width:${block.width}px;height:${block.height}px"><header class="block-header"><button class="move-group" data-move-group="${esc(g.id)}" data-move-from="${block.semester}" aria-label="Move ${esc(g.name)} block from ${semesterName(block.semester)}" title="Drag to another semester or click to move"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5"/></svg></button><h3 id="${esc(titleId)}">${esc(g.name)}</h3><p class="block-total">${groupCredits} / ${g.limit} credits${g.exclusive?' · Choice group':''}</p><p class="block-attendance">${g.core?'':`${block.courses.length} / ${slotCount} slots filled · `}${semesterCredits} credits ${block.semester===0?'transferred':'this semester'}</p></header>${layout.occurrences.filter(o=>o.block===block).map(cardHtml).join('')}${layout.emptySlots.filter(o=>o.block===block).map(o=>`<button class="optional-slot" style="left:${o.x-block.x}px;top:${o.y-block.y}px" data-slot-group="${esc(g.id)}" data-slot-index="${o.slotIndex}" data-slot-semester="${o.semester}" aria-label="Choose course for ${esc(g.name)} slot ${o.slotIndex+1}" ><span class="slot-plus">＋</span><strong>Choose course</strong><small>${o.assignedCourse?`Assigned in semester ${o.assignedCourse.semesters.join(', ')}`:`Slot ${o.slotIndex+1} of ${p.optionalSlots[g.id].length}`}</small></button>`).join('')}</section>`;
 }).join('')+(!layout.semesters.find(row=>row.semester===0).blocks.length?'<p class="transfer-empty">Transfer credits · Drag courses or group slots here. Prerequisites are waived.</p>':'');
 planner.parentElement.querySelector('.semester-axis')?.remove();
 const axis=document.createElement('div');axis.className='semester-axis';
 axis.innerHTML=layout.semesters.map(row=>{
  const sum=m.courses.filter(c=>c.semesters.includes(row.semester)&&p.selected.includes(c.id)).reduce((n,c)=>n+c.credits,0);
  return `<div class="semester-label" data-row-y="${row.y}" data-row-height="${row.height}"><span>${row.semester===0?'RECOGNIZED STUDY':`YEAR ${Math.ceil(row.semester/2)}`}</span><h4>${row.semester===0?'Transfer credits':`Semester ${String(row.semester).padStart(2,'0')}`}</h4><p>${sum} credits included</p></div>`;
 }).join('');planner.parentElement.append(axis);
 applyZoom();
 drawConnections(layout);
}
function drawConnections(layout){
 const svg=document.querySelector('#planner .connections');
 svg.querySelectorAll(':scope > path').forEach(path=>path.remove());
 for(const target of layout.occurrences)for(const clause of target.course.clauses)for(const id of clause.ids){
  const sources=layout.occurrences.filter(o=>o.course.id===id);
  const source=sources.filter(o=>o.semester<target.semester).at(-1)||sources[0];
  if(!source)continue;
  const highlighted=focus()===id||focus()===target.course.id;
  if(!allLines&&!highlighted)continue;
  // Leave the bottom center and enter the top center, routing through row gaps.
  const x1=source.x+source.width/2,y1=source.y+source.height;
  const x2=target.x+target.width/2,y2=target.y;
  const side1=source.x+source.width+8;
  const gutter=source.block.x+source.block.width+8;
  const exit=source.block.y+source.block.height+8;
  const entry=y2-12;
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',`M${x1},${y1} L${x1},${y1+8} L${side1},${y1+8} L${side1},${exit} L${gutter},${exit} L${gutter},${entry} L${x2},${entry} L${x2},${y2}`);
  path.setAttribute('class',highlighted?'highlighted':'');path.setAttribute('marker-end','url(#arrow)');
  path.dataset.source=id;path.dataset.target=target.course.id;
  if(clause.any)path.setAttribute('stroke-dasharray','5 4');svg.append(path);
 }
}
function drawDetails(m,p){
 const c=m.courses.find(c=>c.id===focus()),el=document.querySelector('#details');el.hidden=!c;
 if(!c){el.innerHTML='';return;}
 const reasons=blockers(m,c,p.selected),semester=c.semesters.includes(focusedSemester)?focusedSemester:c.semesters[0];
 el.innerHTML=`<button id="close-details" class="close-details" aria-label="Close course details">×</button><div class="detail-panel"><div><span class="program-tag">${c.core?'CORE':'OPTIONAL'} COURSE · ${esc(c.code)}</span><h3>${esc(c.name)}</h3><p>${c.credits} credits · ${c.semesters.map(semesterName).join(', ')} · ${esc(m.groups.find(g=>g.id===c.groupId).name)}</p>${c.core?'<p class="core-note">Always included in your program.</p>':''}${c.semesters.length>1?`<label class="detail-occurrence">Occurrence<select data-detail-occurrence aria-label="Course occurrence">${c.semesters.map(s=>`<option value="${s}" ${s===semester?'selected':''}>${semesterName(s)}</option>`).join('')}</select></label>`:''}${semester===0?'<p class="core-note">Recognized credits · Prerequisites waived · Finished status is locked.</p>':''}${courseControls(m,p,c,'details',semester)}${scoreEditor(c,p)}<button class="move-course" data-move-course="${esc(c.id)}" data-move-from="${semester}">Move to semester…</button><button class="view-course-graph" data-open-course-graph="${esc(c.id)}">View full graph ↗</button></div><div><h4>Prerequisites</h4>${c.clauses.length?c.clauses.map(cl=>`<p>${cl.any?'One of: ':''}${cl.ids.map(id=>`<span class="${p.selected.includes(id)?'met':'unmet'}">${m.courses.some(c=>c.id===id)?courseLink(id,m.courses.find(c=>c.id===id).name):esc(`Unavailable course #${id}`)}</span>`).join(cl.any?' or ':' + ')||esc(cl.text)}</p>`).join(''):'<p>No prerequisites. Start here.</p>'}${reasons.length?`<p class="blocking-reason">${reasons.map(esc).join('<br>')}</p>`:`<p class="met">${p.selected.includes(c.id)?`Study status: ${esc(p.statuses[c.id])}`:'Available to select'}</p>`}</div><section class="detail-dependents"><h4>Unlocks</h4>${dependentCourses(m,c.id).length?`<ul>${dependentCourses(m,c.id).map(dependent=>`<li>${courseLink(dependent.id,dependent.name)}</li>`).join('')}</ul>`:'<p>None</p>'}</section></div>`;
 el.querySelector('#close-details').onclick=()=>navigate({courseId:''});
}
function bind(){
 const actions=document.querySelector('#program-actions');
 if(actions)actions.addEventListener('toggle',event=>{if(event.newState!=='open')return;const anchor=document.querySelector('.program-actions-trigger').getBoundingClientRect(),box=actions.getBoundingClientRect();actions.style.left=`${Math.max(10,Math.min(anchor.right-box.width,innerWidth-box.width-10))}px`;actions.style.top=`${anchor.bottom+8+box.height<innerHeight?anchor.bottom+8:Math.max(10,anchor.top-box.height-8)}px`;});
 document.querySelector('.brand').onclick=e=>{e.preventDefault();switchView('overview');};
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
 document.querySelectorAll('button[data-semester]').forEach(b=>b.onclick=()=>{switchView('canvas');const box=document.querySelector('.planner-scroll');const row=document.querySelector(`[data-semester-row="${Number(b.dataset.semester)}"]`);box.scrollTop=Number.parseFloat(row.style.top)*zoom();rememberCanvas();});
 const zoomIn=document.querySelector('#zoom-in');if(zoomIn)zoomIn.onclick=()=>changeZoom(.15);
 const zoomOut=document.querySelector('#zoom-out');if(zoomOut)zoomOut.onclick=()=>changeZoom(-.15);
 const reset=document.querySelector('#reset-view');if(reset)reset.onclick=()=>{zoom.set(1);applyZoom();const box=document.querySelector('.planner-scroll');box.scrollLeft=0;box.scrollTop=0;rememberCanvas();};
 document.querySelectorAll('[data-upload]').forEach(b=>b.onclick=()=>document.querySelector('#upload').click());
 document.querySelectorAll('[data-program]').forEach(b=>b.onclick=()=>{navigate({programId:b.dataset.program,tab:'overview',courseId:''});persist();});
 document.querySelector('#theme').onchange=e=>{theme.set(e.target.value);persist();applyTheme();};
 document.querySelector('#upload').onchange=async e=>{for(const f of e.target.files)try{const raw=JSON.parse(await f.text());if(['semester-backup-v1','semester-backup-v2','semester-backup-v3','semester-backup-v4','semester-backup-v5'].includes(raw.format)){add(raw.raw,f.name);updatePlan(normalizePlan(parseProgram(active().raw,raw),raw));}else add(raw,f.name);}catch(error){notice.set(`${f.name}: ${error.message}`);}render();};
 const sample=document.querySelector('#sample');if(sample)sample.onclick=async()=>{try{const r=await fetch('/example-program.json');if(!r.ok)throw Error('Example is unavailable. Import a local JSON file.');add(await r.json(),'example-program.json');}catch(e){notice.set(e.message);}render();};
 const rename=document.querySelector('#rename');if(rename)rename.onclick=openRenameProgram;
 const del=document.querySelector('#delete');if(del)del.onclick=()=>{document.querySelector('#program-actions')?.hidePopover();if(confirm(`Delete “${active().name}” and its saved selections?`)){programs.set(ps=>ps.filter(p=>p.id!==activeId()));activeId.set(programs()[0]?.id||'');focus.set('');view.set('overview');zoom.set(canvasPositions.get(activeId())?.zoom||1);persist();writeNavigation(true);render();}};
 const exp=document.querySelector('#export');if(exp)exp.onclick=()=>{document.querySelector('#program-actions')?.hidePopover();const p=active();const url=URL.createObjectURL(new Blob([JSON.stringify({format:'semester-backup-v5',raw:p.raw,selected:p.selected,statuses:p.statuses,scores:p.scores,expectedScores:p.expectedScores,gradingBands:p.gradingBands,optionalSlots:p.optionalSlots,occurrenceStatuses:p.occurrenceStatuses},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=p.name.replace(/\.json$/i,'')+'-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const lines=document.querySelector('#lines');if(lines)lines.onclick=()=>{allLines=!allLines;lines.setAttribute('aria-pressed',String(allLines));refreshGrid();};
 bindCards();bindAcademic();bindStatistics();
}
function applyZoom(){
 const planner=document.querySelector('#planner');if(!planner)return;
 const scale=zoom();
 // The semester axis stays at a fixed width while course coordinates scale around it.
 planner.style.transform=`translateX(${SEMESTER_AXIS_WIDTH*(1-scale)}px) scale(${scale})`;
 const world=planner.parentElement;
 world.style.width=`${SEMESTER_AXIS_WIDTH+(Number(planner.dataset.width)-SEMESTER_AXIS_WIDTH)*scale}px`;
 world.style.height=`${Number(planner.dataset.height)*scale}px`;
 const axis=world.querySelector('.semester-axis');
 if(axis){axis.style.width=`${SEMESTER_AXIS_WIDTH}px`;axis.style.height=world.style.height;
  axis.querySelectorAll('.semester-label').forEach(label=>{label.style.top=`${Number(label.dataset.rowY)*scale}px`;label.style.height=`${Number(label.dataset.rowHeight)*scale}px`;});
 }
 const output=document.querySelector('#zoom-level');if(output)output.textContent=`${Math.round(scale*100)}%`;
 const plus=document.querySelector('#zoom-in'),minus=document.querySelector('#zoom-out');if(plus)plus.disabled=scale>=1.6;if(minus)minus.disabled=scale<=.4;
}
function changeZoom(delta){
 const box=document.querySelector('.planner-scroll'),old=zoom(),next=Math.min(1.6,Math.max(.4,Math.round((old+delta)*100)/100));
 const padding=getComputedStyle(box),originX=parseFloat(padding.paddingLeft)+SEMESTER_AXIS_WIDTH,originY=parseFloat(padding.paddingTop);
 const x=(box.scrollLeft+box.clientWidth/2-originX)/old,y=(box.scrollTop+box.clientHeight/2-originY)/old;
 zoom.set(next);applyZoom();box.scrollLeft=originX+x*next-box.clientWidth/2;box.scrollTop=originY+y*next-box.clientHeight/2;rememberCanvas();
}
function refreshGrid(){const box=document.querySelector('.planner-scroll');const x=box.scrollLeft,y=box.scrollTop;drawGrid(model(),active());drawDetails(model(),active());bindCards();bindAcademic();bindStatistics();box.scrollLeft=x;box.scrollTop=y;document.querySelector('#notice').textContent=notice();}
function changeCourse(id,status,semester){
 try{
  const p=active(),m=model(),c=m.courses.find(c=>c.id===id);let next;
  if(!c.core&&!p.selected.includes(id)){
   const group=m.groups.find(g=>g.id===c.groupId),target=Number.isInteger(semester)?semester:c.semesters.includes(focusedSemester)?focusedSemester:c.semesters[0];
   const index=p.optionalSlots[c.groupId].findIndex((assigned,i)=>!assigned&&group.slotSemesters[i].includes(target));
   if(index<0)throw Error('No empty slot is available at this location.');
   next=chooseOptional(m,p,c.groupId,index,id);
  }else next=status==='unselected'&&!c.core?chooseOptional(m,p,c.groupId,p.optionalSlots[c.groupId].indexOf(id),null):Number.isInteger(semester)?transitionOccurrence(m,p,id,semester,status):transitionCourse(m,p,id,status);
  const removed=p.selected.filter(x=>!next.selected.includes(x)&&x!==id);
  if(removed.length&&!confirm(`Removing this course also removes ${removed.map(id=>m.courses.find(c=>c.id===id).name).join(', ')}. Continue?`))return;
  updatePlan(next);navigate({courseId:next.selected.includes(id)?id:''});
 }catch(error){notice.set(error.message);navigate({courseId:id});}
}
function openCourseDetails(id,semester){
 focusedSemester=Number.isInteger(semester)?semester:null;
 focus.set(id);writeNavigation();
 drawDetails(model(),active());drawConnections(layoutProgram(model(),active(),{showTransfer:true}));
 document.querySelectorAll('[data-card]').forEach(card=>card.classList.toggle('focused',card.dataset.card===id));
 bindCards();bindAcademic();
}
function revealLinkedCourse(id){
 const box=document.querySelector('.planner-scroll');if(!box)return;
 const course=model().courses.find(c=>c.id===id);
 const card=document.querySelector(`[data-card="${CSS.escape(id)}"]`);
 const target=card||document.querySelector(`[data-group="${CSS.escape(course.groupId)}"][data-group-semester="${course.semesters[0]}"]`);
 if(!target)return;
 const rect=target.getBoundingClientRect(),viewport=box.getBoundingClientRect(),progress=document.querySelector('.floating-progress').getBoundingClientRect(),details=document.querySelector('#details').getBoundingClientRect();
 const left=viewport.left+SEMESTER_AXIS_WIDTH+12;
 const right=innerWidth>640?Math.min(viewport.right-80,details.left-16):viewport.right-65;
 const top=Math.max(viewport.top,progress.bottom+16);
 const bottom=innerWidth<=640?Math.min(viewport.bottom-70,details.top-16):viewport.bottom-70;
 const desiredLeft=left+Math.max(0,(right-left-rect.width)/2);
 const desiredTop=top+Math.max(0,(bottom-top-rect.height)/2);
 box.scrollBy({left:rect.left-desiredLeft,top:rect.top-desiredTop,behavior:'instant'});
 card?.querySelector('[data-focus]')?.focus({preventScroll:true});rememberCanvas();
}
function jumpToCourse(id){
 clearTimeout(courseClickTimer);
 const m=model(),p=active(),course=m.courses.find(c=>c.id===id);if(!course)return;
 if(!p.selected.includes(id)){
  const index=p.optionalSlots[course.groupId]?.indexOf(null)??-1;
  try{if(index<0)throw Error('This optional group is full. Replace a course in the group to include this one.');updatePlan(chooseOptional(m,p,course.groupId,index,id));}
  catch(error){notice.set(error.message);}
 }
 navigate({tab:'canvas',courseId:id});revealLinkedCourse(id);
}
function applySemesterMove(request){
 const result=moveSchedule(active().raw,active(),request),{mapping,destination,...plan}=result;rememberCanvas();
 focusedSemester=destination;updatePlan(plan);render();
 const box=document.querySelector('.planner-scroll'),row=document.querySelector(`[data-semester-row="${destination}"]`);
 if(box&&row){box.scrollTop=parseFloat(row.style.top)*zoom();rememberCanvas();}
}
function bindCards(){
 const addSemester=document.querySelector('#open-add-semester');if(addSemester)addSemester.onclick=()=>openSemesterDialog(model(),{opener:addSemester,onInsert:before=>{rememberCanvas();updatePlan(insertSemester(active().raw,active(),before));render();}});
 const occurrence=document.querySelector('[data-detail-occurrence]');if(occurrence)occurrence.onchange=()=>{focusedSemester=Number(occurrence.value);drawDetails(model(),active());bindCards();bindAcademic();};
 bindCanvasDrag({model,onMove:applySemesterMove,onStart:()=>{clearTimeout(courseClickTimer);dismissStatistics();},onError:message=>{notice.set(message);document.querySelector('#notice').textContent=message;}});
 document.querySelectorAll('[data-move-course],[data-move-group]').forEach(button=>button.onclick=()=>{
  clearTimeout(courseClickTimer);dismissStatistics();
  openMoveDialog(model(),{courseId:button.dataset.moveCourse,groupId:button.dataset.moveGroup,from:button.dataset.moveFrom===undefined?undefined:Number(button.dataset.moveFrom),opener:button,onMove:request=>{
   applySemesterMove(request);
  }});
 });
 document.querySelectorAll('[data-open-course-graph]').forEach(button=>button.onclick=()=>{dismissStatistics();clearTimeout(courseClickTimer);openCourseGraph(model(),active(),button.dataset.openCourseGraph,{opener:button,onOpenCourse:id=>{navigate({tab:'canvas',courseId:id});revealLinkedCourse(id);}});});
 document.querySelectorAll('[data-course-link]').forEach(link=>link.onclick=event=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();event.stopPropagation();jumpToCourse(link.dataset.courseLink);});
 document.querySelectorAll('[data-focus]').forEach(button=>button.onclick=event=>{
  clearTimeout(courseClickTimer);
  const course=model().courses.find(c=>c.id===button.dataset.focus);
  // Keep the first click from opening an overlay over the second click's target.
  if(event.detail===0)openCourseDetails(course.id,Number(button.closest('[data-semester]')?.dataset.semester));
  else if(event.detail===1){focus.set(course.id);writeNavigation();drawConnections(layoutProgram(model(),active(),{showTransfer:true}));courseClickTimer=setTimeout(()=>openCourseDetails(course.id,Number(button.closest('[data-semester]')?.dataset.semester)),500);}
 });
 document.querySelectorAll('[data-card]').forEach(card=>card.ondblclick=event=>{
  if(event.target.closest('a,select,input,[data-select],[data-replace]'))return;
  event.preventDefault();clearTimeout(courseClickTimer);
  const p=active(),course=model().courses.find(c=>c.id===card.dataset.card);
  if(!course.core&&p.selected.includes(course.id)&&!course.semesters.some(s=>occurrenceStatus(p,course,s)==='finished'))openCoursePicker(course.groupId,p.optionalSlots[course.groupId].indexOf(course.id),Number(card.dataset.semester),card.querySelector('[data-focus]'));
  else openCourseDetails(course.id,Number(card.dataset.semester));
 });
 document.querySelectorAll('[data-select]').forEach(b=>b.onclick=()=>changeCourse(b.dataset.select,active().selected.includes(b.dataset.select)?'unselected':'selected'));
 document.querySelectorAll('[data-slot-group]').forEach(button=>button.onclick=()=>openCoursePicker(button.dataset.slotGroup,Number(button.dataset.slotIndex),Number(button.dataset.slotSemester),button));
 document.querySelectorAll('[data-replace]').forEach(button=>button.onclick=()=>{const c=model().courses.find(c=>c.id===button.dataset.replace);openCoursePicker(c.groupId,active().optionalSlots[c.groupId].indexOf(c.id),Number(button.closest('[data-semester]')?.dataset.semester||c.semesters[0]),button);});
 document.querySelectorAll('[data-course-status]').forEach(select=>select.onchange=()=>changeCourse(select.dataset.courseStatus,select.value,Number(select.dataset.statusSemester)));
}
function openCoursePicker(groupId,index,semester,opener){
 if(document.querySelector('#course-picker'))return;
 const m=model(),p=active(),group=m.groups.find(g=>g.id===groupId),oldId=p.optionalSlots[groupId][index];
 if(oldId&&Object.values(p.occurrenceStatuses[oldId]).includes('finished'))return;
 const dialog=document.createElement('dialog');dialog.id='course-picker';dialog.className='course-picker';dialog.setAttribute('aria-labelledby','course-picker-title');
 const candidates=m.courses.filter(c=>c.groupId===groupId&&!p.selected.includes(c.id));
 dialog.innerHTML=`<button class="close-course-picker" aria-label="Close course picker" autofocus>×</button><span class="program-tag">${oldId?'REPLACE OPTIONAL COURSE':'CHOOSE AN OPTIONAL COURSE'}</span><h2 id="course-picker-title">${esc(group.name)}</h2><p class="muted">Slot ${index+1} of ${p.optionalSlots[groupId].length} · ${semesterName(semester)} · ${group.limit}-credit group limit</p>${oldId?`<p class="picker-note">Replacing ${esc(m.courses.find(c=>c.id===oldId).name)}. ${semester===0?'The transferred course is Finished.':'The new course starts as Selected.'}</p>`:''}<div class="picker-choices">${candidates.map(c=>{
  let reason='';try{chooseOptional(m,p,groupId,index,c.id);}catch(error){reason=error.message;}
  return `<article class="picker-choice"><div><h3>${esc(c.name)}</h3><p>${esc(c.code)} · ${c.credits} credits</p>${reason?`<p class="picker-reason">${esc(reason)}</p>`:''}</div><button data-pick-course="${esc(c.id)}" ${reason?'disabled':''}>${reason?'Locked':'Select'}</button></article>`;
 }).join('')||'<p class="muted">All courses offered in this semester are already selected.</p>'}</div><p class="picker-error" role="status"></p>`;
 document.body.append(dialog);dialog.querySelector('.close-course-picker').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus();});
 dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();});
 dialog.querySelectorAll('[data-pick-course]').forEach(button=>button.onclick=()=>{
  try{const current=active(),next=chooseOptional(model(),current,groupId,index,button.dataset.pickCourse);
   const removed=current.selected.filter(id=>id!==oldId&&!next.selected.includes(id));
   if(removed.length&&!confirm(`This replacement also clears ${removed.map(id=>model().courses.find(c=>c.id===id).name).join(', ')} because their prerequisites are no longer selected. Continue?`))return;
   updatePlan(next);dialog.close();navigate({courseId:button.dataset.pickCourse});
  }catch(error){dialog.querySelector('.picker-error').textContent=error.message;}
 });
 dialog.querySelectorAll('.picker-choice').forEach(choice=>choice.ondblclick=event=>{if(event.target.closest('button'))return;const button=choice.querySelector('[data-pick-course]');if(!button.disabled)button.click();});
 dialog.showModal();
}
function refreshGpaNumbers(){
 const m=model(),p=active(),current=calculateGpa(m,p),predicted=calculateGpa(m,p,true);
 const texts={current:formatGpa(current.gpa),predicted:formatGpa(predicted.gpa),'current-coverage':`${current.courses} graded courses · ${current.credits} credits`,'predicted-coverage':`${predicted.courses} scored courses · ${predicted.credits} credits`,missing:`${predicted.missingCourses} included courses still need an actual or expected score.`};
 document.querySelectorAll('[data-gpa]').forEach(el=>{if(el.dataset.gpa==='coverage')el.innerHTML=`${predicted.courses}<small> / ${p.selected.length} courses</small>`;else el.textContent=texts[el.dataset.gpa]||'';});
 document.querySelectorAll('[data-score-display]').forEach(el=>{const score=p.scores[el.dataset.scoreDisplay],grade=scoreGrade(score,p.gradingBands);el.textContent=grade?`Score ${score} / 100 · ${grade.code}`:'Score not entered';});
 document.querySelectorAll('[data-forecast-grade]').forEach(el=>{const id=el.dataset.forecastGrade,actual=p.statuses[id]==='finished'&&Number.isInteger(p.scores[id]);const grade=scoreGrade(actual?p.scores[id]:p.expectedScores[id],p.gradingBands);el.textContent=grade?`${grade.code} · ${grade.points.toFixed(2)}`:'—';const hint=document.querySelector(`[data-actual-priority="${CSS.escape(id)}"]`);if(hint)hint.textContent=actual?'Actual used':'';});
 document.querySelector('#notice').textContent=notice();
}
function openRenameProgram(){
 if(document.querySelector('#rename-dialog'))return;
 document.querySelector('#program-actions')?.hidePopover();dismissStatistics();
 const program=active(),dialog=document.createElement('dialog');dialog.id='rename-dialog';dialog.className='rename-dialog';dialog.setAttribute('aria-labelledby','rename-title');dialog.setAttribute('aria-describedby','rename-description');
 dialog.innerHTML=`<button class="close-rename" type="button" aria-label="Close rename dialog">×</button><span class="program-tag">SAVED PROGRAM</span><h2 id="rename-title">Rename program</h2><p id="rename-description">Choose a name for this saved plan. The curriculum title stays unchanged.</p><form novalidate><label for="saved-program-name">Saved program name</label><input id="saved-program-name" name="programName" type="text" value="${esc(program.name)}" autocomplete="off" aria-describedby="rename-error" autofocus><p id="rename-error" class="rename-error" role="alert"></p><div class="rename-actions"><button type="button" data-cancel-rename>Cancel</button><button class="primary" type="submit">Save</button></div></form>`;
 document.body.append(dialog);
 const input=dialog.querySelector('input'),error=dialog.querySelector('#rename-error');
 const close=()=>dialog.close();dialog.querySelector('.close-rename').onclick=close;dialog.querySelector('[data-cancel-rename]').onclick=close;
 dialog.addEventListener('close',()=>{dialog.remove();document.querySelector('.program-actions-trigger')?.focus();});
 dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))close();});
 input.oninput=()=>{if(input.value.trim()){input.removeAttribute('aria-invalid');error.textContent='';}};
 dialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();const name=input.value.trim();
  if(!name){error.textContent='Enter a program name.';input.setAttribute('aria-invalid','true');input.focus();return;}
  programs.set(ps=>ps.map(p=>p.id===program.id?{...p,name}:p));persist();rememberCanvas();dialog.close();render();
 };
 dialog.showModal();input.select();
}
function openGradeSettings(){
 const opener=document.querySelector('#open-grade-settings');
 if(document.querySelector('#grade-dialog'))return;
 const dialog=document.createElement('dialog');dialog.id='grade-dialog';dialog.className='grade-dialog';dialog.setAttribute('aria-labelledby','grade-settings-title');
 dialog.innerHTML=`<button class="close-grade-settings" aria-label="Close grade settings" autofocus>×</button>${settings(model(),active())}`;
 document.body.append(dialog);
 dialog.querySelector('.close-grade-settings').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{dialog.remove();opener?.focus();});
 dialog.addEventListener('click',event=>{const rect=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))dialog.close();});
 dialog.showModal();bindAcademic();
}
function bindAcademic(){
 const open=document.querySelector('#open-grade-settings');if(open)open.onclick=openGradeSettings;
 document.querySelectorAll('[data-score-kind]').forEach(input=>input.oninput=()=>{
  try{if(input.validity.badInput)throw Error('Enter a whole-number score from 0 to 100.');const next=updateScore(model(),active(),input.dataset.scoreCourse,input.dataset.scoreKind,input.value);input.setCustomValidity('');input.removeAttribute('aria-invalid');updatePlan(next);
   document.querySelectorAll('[data-score-kind]').forEach(other=>{if(other!==input&&other.dataset.scoreKind===input.dataset.scoreKind&&other.dataset.scoreCourse===input.dataset.scoreCourse)other.value=input.value;});
   const feedback=document.querySelector('#gpa-feedback');if(feedback)feedback.textContent='';refreshGpaNumbers();
  }catch(error){input.setCustomValidity(error.message);input.setAttribute('aria-invalid','true');notice.set(error.message);const feedback=document.querySelector('#gpa-feedback');if(feedback)feedback.textContent=error.message;document.querySelector('#notice').textContent=error.message;}
 });
 document.querySelectorAll('[data-band-field]').forEach(input=>input.oninput=()=>{
  try{const bands=Array.from(document.querySelectorAll('[data-band]')).map((row,i)=>({...active().gradingBands[i],min:row.querySelector('[data-band-field="min"]').value===''?NaN:Number(row.querySelector('[data-band-field="min"]').value),points:row.querySelector('[data-band-field="points"]').value===''?NaN:Number(row.querySelector('[data-band-field="points"]').value)}));
   const gradingBands=validateBands(bands);updatePlan({gradingBands});document.querySelector('#grade-feedback').textContent='Grade bands saved for this program.';document.querySelectorAll('[data-band-max]').forEach((cell,i)=>cell.textContent=i?gradingBands[i-1].min-1:100);document.querySelectorAll('[data-band-field]').forEach(el=>el.removeAttribute('aria-invalid'));refreshGpaNumbers();
  }catch(error){input.setAttribute('aria-invalid','true');document.querySelector('#grade-feedback').textContent=error.message;}
 });
 const reset=document.querySelector('#reset-grades');if(reset)reset.onclick=()=>{updatePlan({gradingBands:validateBands(DEFAULT_GRADE_BANDS)});document.querySelector('#grade-dialog .program-settings').outerHTML=settings(model(),active());bindAcademic();refreshGpaNumbers();document.querySelector('#reset-grades').focus();};
}
function connectionChanged(){rememberCanvas();render();}
window.addEventListener('online',connectionChanged);window.addEventListener('offline',connectionChanged);
window.addEventListener('popstate',restoreNavigation);
if(migrationNeeded)persist();
restoreNavigation();
if('serviceWorker' in navigator&&import.meta.env.PROD)navigator.serviceWorker.register('/sw.js').catch(()=>{notice.set('Offline setup failed. Reload while connected to try again.');document.querySelector('#notice').textContent=notice();});
