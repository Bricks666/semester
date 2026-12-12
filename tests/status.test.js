import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProgram,normalizePlan,transitionCourse,statusCredits,credits,blockers} from '../src/domain.js';
const raw=JSON.parse(readFileSync(new URL('../program-examine.json',import.meta.url))),model=parseProgram(raw);
test('core is determined by all credits being required, not numeric type',()=>{
 assert.equal(model.courses.find(c=>c.id==='6103').core,true);
 assert.equal(model.courses.find(c=>c.id==='7450').core,false);
 const plan=normalizePlan(model);assert.equal(plan.selected.length,35);assert.equal(credits(model,plan.selected),183);
 assert.equal(plan.selected.includes('7450'),false);assert.equal(plan.statuses['6104'],'selected');
});
test('legacy selections migrate without losing optional choices or study status',()=>{
 const plan=normalizePlan(model,{selected:['7450','6103','unknown'],statuses:{7450:'ongoing',6103:'finished',6104:'invalid',unknown:'finished'}});
 assert.equal(plan.selected.length,36);assert.equal(plan.statuses['7450'],'ongoing');assert.equal(plan.statuses['6103'],'finished');assert.equal(plan.statuses['6104'],'selected');assert.equal('unknown' in plan.statuses,false);
 assert.deepEqual(normalizePlan(model,plan),plan);
});
test('core cannot be removed but can move through all study statuses',()=>{
 let plan=normalizePlan(model);assert.throws(()=>transitionCourse(model,plan,'6103','unselected'),/always included/);
 plan=transitionCourse(model,plan,'6103','ongoing');assert.equal(statusCredits(model,plan,'ongoing'),5);
 plan=transitionCourse(model,plan,'6103','finished');assert.equal(statusCredits(model,plan,'finished'),5);assert.equal(statusCredits(model,plan,'ongoing'),0);
 plan=transitionCourse(model,plan,'6103','selected');assert.equal(plan.statuses['6103'],'selected');assert.equal(credits(model,plan.selected),183);
});
test('optional courses enforce credit limits and preserve unrelated statuses',()=>{
 let plan=transitionCourse(model,normalizePlan(model),'6103','finished');
 plan=transitionCourse(model,plan,'7450','selected');assert.ok(blockers(model,model.courses.find(c=>c.id==='9101'),plan.selected).length);
 assert.throws(()=>transitionCourse(model,plan,'9101','selected'),/limit/);
 plan=transitionCourse(model,plan,'7450','finished');assert.equal(statusCredits(model,plan,'finished'),10);
 assert.throws(()=>transitionCourse(model,plan,'7450','unselected'),/Finished/);plan=transitionCourse(model,plan,'7450','selected');plan=transitionCourse(model,plan,'7450','unselected');assert.equal(plan.selected.includes('7450'),false);assert.equal(plan.statuses['6103'],'finished');assert.equal('7450' in plan.statuses,false);
});
test('optional prerequisite selection unlocks, and removal cascades only optional dependents',()=>{
 let plan=normalizePlan(model);assert.throws(()=>transitionCourse(model,plan,'7485','selected'),/Select/);
 plan=transitionCourse(model,plan,'7450','selected');plan=transitionCourse(model,plan,'7485','ongoing');
 plan=transitionCourse(model,plan,'7450','unselected');assert.equal(plan.selected.includes('7485'),false);assert.equal(plan.selected.length,35);
});
test('status totals count repeated courses once and reject unknown transitions',()=>{
 const plan=transitionCourse(model,normalizePlan(model),'10780','finished');assert.equal(statusCredits(model,plan,'finished'),5);
 assert.throws(()=>transitionCourse(model,plan,'6103','invalid'));assert.throws(()=>transitionCourse(model,plan,'unknown','finished'));
});
test('optional removal cannot invalidate an included core prerequisite',()=>{
 const core={id:'core',name:'Required capstone',credits:5,core:true,semesters:[2],groupId:'core-group',moduleId:'m',clauses:[{ids:['optional'],any:false,text:'[optional]'}]};
 const optional={id:'optional',name:'Preparation',credits:5,core:false,semesters:[1],groupId:'optional-group',moduleId:'m',clauses:[]};
 const m={courses:[core,optional],groups:[{id:'core-group',limit:5},{id:'optional-group',limit:5}],modules:[{id:'m',limit:10}]};
 const plan=normalizePlan(m,{selected:['optional']});
 assert.throws(()=>transitionCourse(m,plan,'optional','unselected'),/required by the core course/);
 assert.equal(plan.selected.includes('optional'),true);
});
