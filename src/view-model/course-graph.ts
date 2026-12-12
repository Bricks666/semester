import { derive, state } from '../model/reactivity.svelte.ts';
import { program, active } from '../model/workspace.ts';
import { courseGraph } from '../relations.ts';
import { layoutProgram } from '../layout.ts';
import { occurrenceStatus } from '../occurrences.ts';

const rootCourseId = state('');
export const graphData = derive(() => {
 const model=program(),plan=active(),rootId=rootCourseId();
 if(!model||!plan)return;
 const root=model.courses.find(c=>c.id===rootId);if(!root)return;
 const graph=courseGraph(model,rootId),groupIds=new Set(graph.courses.map(c=>c.groupId));
 // Catalog context uses the same geometry as the main canvas, without choice slots.
 const relevantSemesters=graph.courses.flatMap(c=>c.semesters);
 const graphModel={...model,semesters:Math.max(...relevantSemesters),courses:graph.courses,groups:model.groups.filter(g=>groupIds.has(g.id)).map(g=>({...g,core:true}))};
 const layout=layoutProgram(graphModel,plan);
 const firstSemester=Math.min(...relevantSemesters),offset=layout.semesters.find(row=>row.semester===firstSemester)?.y??0;
 layout.semesters=layout.semesters.filter(row=>row.semester>=firstSemester);
 for(const row of layout.semesters)row.y-=offset;
 for(const block of layout.blocks)block.y-=offset;
 for(const occurrence of layout.occurrences)occurrence.y-=offset;
 layout.height-=offset;
 const edges=[];
 for(const target of layout.occurrences)for(const clause of target.course.clauses)for(const id of clause.ids){
  const sources=layout.occurrences.filter(o=>o.course.id===id),source=sources.filter(o=>o.semester<target.semester).at(-1)||sources[0];if(!source)continue;
  const x1=source.x+source.width/2,y1=source.y+source.height,x2=target.x+target.width/2,y2=target.y,side=source.x+source.width+8,gutter=source.block.x+source.block.width+8,exit=source.block.y+source.block.height+8,entry=y2-12;
  edges.push({source:id,target:target.course.id,alternative:clause.any,rootEdge:id===rootId||target.course.id===rootId,
   d:`M${x1},${y1} L${x1},${y1+8} L${side},${y1+8} L${side},${exit} L${gutter},${exit} L${gutter},${entry} L${x2},${entry} L${x2},${y2}`});
 }
 const courses=layout.occurrences.map(o=>{
  const course=o.course,chosen=course.id===rootId;
  const status=plan.selected.includes(course.id)?occurrenceStatus(plan,course,o.semester):'unselected';
  const kind=chosen?'Chosen course':graph.ancestors.includes(course.id)&&graph.descendants.includes(course.id)?'Prerequisite / dependent':graph.ancestors.includes(course.id)?'Prerequisite':'Dependent';
  return {...o,chosen,status,kind};
 });
 const groups=layout.blocks.map(block=>({...block,group:model.groups.find(g=>g.id===block.group.id)??block.group}));
 return {...layout,root,graph,edges,courses,groups};
});
export function showGraph(id: string) { rootCourseId.set(id); return graphData(); }
