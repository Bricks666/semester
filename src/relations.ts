import type { Program } from './model/types.ts';
export function dependentCourses(model: Pick<Program,"courses">,id: string){
 return model.courses.filter(course=>course.clauses.some(clause=>clause.ids.includes(id)));
}

export function courseGraph(model: Pick<Program,"courses">,id: string){
 const byId=new Map(model.courses.map(c=>[c.id,c]));
 if(!byId.has(id))return {courses:[],ancestors:[],descendants:[],missing:[]};
 const children=new Map<string,string[]>(model.courses.map(c=>[c.id,[]]));
 for(const course of model.courses)for(const clause of course.clauses)for(const parent of clause.ids){children.get(parent)?.push(course.id);}
 const walk=(next: (id: string)=>string[])=>{
  const seen=new Set([id]),queue=[id];
  for(let i=0;i<queue.length;i++)for(const nextId of next(queue[i]))if(byId.has(nextId)&&!seen.has(nextId)){seen.add(nextId);queue.push(nextId);}
  seen.delete(id);return seen;
 };
 const ancestors=walk(current=>byId.get(current)?.clauses.flatMap(clause=>clause.ids)??[]);
 const descendants=walk(current=>children.get(current)||[]);
 const included=new Set([id,...ancestors,...descendants]);
 const courses=model.courses.filter(c=>included.has(c.id));
 const missing=[...new Set(courses.flatMap(c=>c.clauses.flatMap(clause=>clause.ids)).filter(ref=>!byId.has(ref)))];
 return {courses,ancestors:[...ancestors],descendants:[...descendants],missing};
}
