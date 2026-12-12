import {occurrenceStatus,semesterName} from './occurrences.js';
import {courseGraph} from './relations.js';
import {layoutProgram} from './layout.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function openCourseGraph(model,plan,rootId,{opener,onOpenCourse}={}){
 if(document.querySelector('#course-graph-dialog'))return;
 const root=model.courses.find(c=>c.id===rootId);if(!root)return;
 const graph=courseGraph(model,rootId),groupIds=new Set(graph.courses.map(c=>c.groupId));
 // Catalog context uses the same geometry as the main canvas, without choice slots.
 const relevantSemesters=graph.courses.flatMap(c=>c.semesters);
 const graphModel={...model,semesters:Math.max(...relevantSemesters),courses:graph.courses,groups:model.groups.filter(g=>groupIds.has(g.id)).map(g=>({...g,core:true}))};
 const layout=layoutProgram(graphModel,plan);
 const firstSemester=Math.min(...relevantSemesters),offset=layout.semesters.find(row=>row.semester===firstSemester).y;
 layout.semesters=layout.semesters.filter(row=>row.semester>=firstSemester);
 for(const row of layout.semesters)row.y-=offset;
 for(const block of layout.blocks)block.y-=offset;
 for(const occurrence of layout.occurrences)occurrence.y-=offset;
 layout.height-=offset;
 const dialog=document.createElement('dialog');dialog.id='course-graph-dialog';dialog.className='course-graph-dialog';dialog.setAttribute('aria-labelledby','course-graph-title');
 dialog.innerHTML=`<header class="course-graph-header"><div><span class="program-tag">FULL COURSE GRAPH</span><h2 id="course-graph-title">${esc(root.name)}</h2><p>${graph.ancestors.length} prerequisites · ${graph.descendants.length} dependent courses</p></div><button class="close-course-graph" aria-label="Close course graph" autofocus>×</button></header><div class="course-graph-toolbar"><div class="graph-status-legend"><span><i class="legend-dot state-selected"></i>Selected</span><span><i class="legend-dot state-ongoing"></i>Ongoing</span><span><i class="legend-dot state-finished"></i>Finished</span><span><i class="legend-dot available"></i>Unselected</span></div><div class="graph-zoom-controls" role="group" aria-label="Course graph controls"><button data-graph-zoom="out" aria-label="Zoom out course graph">−</button><output class="graph-zoom-level" aria-label="Course graph zoom"></output><button data-graph-zoom="in" aria-label="Zoom in course graph">＋</button><button data-graph-fit>Fit graph</button><button data-graph-center>Center course</button></div></div><div class="course-graph-scroll" tabindex="0" aria-label="Full prerequisite and dependent course graph"><div class="course-graph-world"><div class="course-graph-surface"></div></div></div><footer class="course-graph-footer"><span>Includes indirect relationships. Unselected optional courses are shown for context.</span>${graph.missing.length?`<span class="graph-missing">Unavailable references: ${graph.missing.map(id=>`#${esc(id)}`).join(', ')}</span>`:'<span>Click a course to open its details on the canvas.</span>'}</footer>`;
 const surface=dialog.querySelector('.course-graph-surface');surface.style.width=`${layout.width}px`;surface.style.height=`${layout.height}px`;
 surface.innerHTML=`<svg class="graph-connections" width="${layout.width}" height="${layout.height}" aria-hidden="true"><defs><marker id="graph-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7" fill="currentColor"/></marker></defs></svg>`+
 layout.semesters.map(row=>`<div class="graph-semester-row" data-graph-semester="${row.semester}" style="top:${row.y}px;width:${layout.width}px;height:${row.height}px"><div class="graph-semester-label"><span>${row.semester===0?'RECOGNIZED STUDY':`YEAR ${Math.ceil(row.semester/2)}`}</span><h3>${semesterName(row.semester)}</h3></div></div>`).join('')+
 layout.blocks.map(block=>{const g=model.groups.find(g=>g.id===block.group.id);return `<section class="graph-group ${g.exclusive?'graph-choice-group':''}" aria-label="${esc(g.name)}" style="left:${block.x}px;top:${block.y}px;width:${block.width}px;height:${block.height}px"><h3>${esc(g.name)}</h3></section>`;}).join('')+
 layout.occurrences.map(o=>{const c=o.course,status=plan.selected.includes(c.id)?occurrenceStatus(plan,c,o.semester):'unselected',kind=c.id===rootId?'Chosen course':graph.ancestors.includes(c.id)&&graph.descendants.includes(c.id)?'Prerequisite / dependent':graph.ancestors.includes(c.id)?'Prerequisite':'Dependent';return `<button class="graph-course status-${status} ${c.id===rootId?'graph-root':''}" data-graph-course="${esc(c.id)}" aria-label="Open details for ${esc(c.name)}" style="left:${o.x}px;top:${o.y}px;width:${o.width}px;height:${o.height}px"><span class="graph-course-kind">${kind}</span><span class="graph-course-code">${esc(c.code)}</span><strong>${esc(c.name)}</strong><span class="graph-course-meta"><span>${c.credits} credits</span><span>${status[0].toUpperCase()+status.slice(1)}</span></span></button>`;}).join('');
 const svg=surface.querySelector('svg');
 for(const target of layout.occurrences)for(const clause of target.course.clauses)for(const id of clause.ids){
  const sources=layout.occurrences.filter(o=>o.course.id===id),source=sources.filter(o=>o.semester<target.semester).at(-1)||sources[0];if(!source)continue;
  const x1=source.x+source.width/2,y1=source.y+source.height,x2=target.x+target.width/2,y2=target.y,side=source.x+source.width+8,gutter=source.block.x+source.block.width+8,exit=source.block.y+source.block.height+8,entry=y2-12;
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',`M${x1},${y1} L${x1},${y1+8} L${side},${y1+8} L${side},${exit} L${gutter},${exit} L${gutter},${entry} L${x2},${entry} L${x2},${y2}`);path.setAttribute('marker-end','url(#graph-arrow)');if(clause.any)path.setAttribute('stroke-dasharray','5 4');if(id===rootId||target.course.id===rootId)path.classList.add('graph-root-edge');path.dataset.graphSource=id;path.dataset.graphTarget=target.course.id;svg.append(path);
 }
 document.body.append(dialog);
 const viewport=dialog.querySelector('.course-graph-scroll'),world=dialog.querySelector('.course-graph-world');let zoom=1;
 const setZoom=(value,keepCenter=true)=>{
  const x=(viewport.scrollLeft+viewport.clientWidth/2)/zoom,y=(viewport.scrollTop+viewport.clientHeight/2)/zoom;
  zoom=Math.min(1.6,Math.max(.15,value));surface.style.transform=`scale(${zoom})`;world.style.width=`${layout.width*zoom}px`;world.style.height=`${layout.height*zoom}px`;
  dialog.querySelector('.graph-zoom-level').textContent=`${Math.round(zoom*100)}%`;
  dialog.querySelector('[data-graph-zoom="in"]').disabled=zoom>=1.6;dialog.querySelector('[data-graph-zoom="out"]').disabled=zoom<=.15;
  if(keepCenter){viewport.scrollLeft=x*zoom-viewport.clientWidth/2;viewport.scrollTop=y*zoom-viewport.clientHeight/2;}
 };
 const center=()=>{const o=layout.occurrences.find(o=>o.course.id===rootId);viewport.scrollLeft=(o.x+o.width/2)*zoom-viewport.clientWidth/2;viewport.scrollTop=(o.y+o.height/2)*zoom-viewport.clientHeight/2;};
 dialog.querySelector('.close-course-graph').onclick=()=>dialog.close();
 dialog.querySelector('[data-graph-zoom="in"]').onclick=()=>setZoom(zoom+.15);dialog.querySelector('[data-graph-zoom="out"]').onclick=()=>setZoom(zoom-.15);
 dialog.querySelector('[data-graph-fit]').onclick=()=>{setZoom(Math.min((viewport.clientWidth-32)/layout.width,(viewport.clientHeight-32)/layout.height),false);viewport.scrollLeft=0;viewport.scrollTop=0;};
 dialog.querySelector('[data-graph-center]').onclick=center;
 dialog.querySelectorAll('[data-graph-course]').forEach(button=>button.onclick=()=>{const id=button.dataset.graphCourse;dialog.close();onOpenCourse?.(id);});
 dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});});
 dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();});
 dialog.showModal();setZoom(Math.min(1,(viewport.clientWidth-32)/layout.width),false);center();
}
