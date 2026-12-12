import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProgram,normalizePlan,chooseOptional,transitionCourse,groupSlotCount} from '../src/domain.js';
const model=parseProgram(JSON.parse(readFileSync(new URL('../program-examine.json',import.meta.url))));
test('sample groups reserve one or four slots and migrate choices',()=>{
 const p=normalizePlan(model,{selected:['7450','5769']});
 assert.equal(p.optionalSlots['2895'].length,1);assert.equal(p.optionalSlots['2898'].length,4);
 assert.equal(p.optionalSlots['2895'][0],'7450');assert.equal(p.optionalSlots['2898'][0],'5769');
 assert.deepEqual(normalizePlan(model,p),p);
});
test('replacement is atomic and starts Selected without changing other statuses',()=>{
 let p=chooseOptional(model,normalizePlan(model),'2895',0,'7450');p=transitionCourse(model,p,'7450','ongoing');p=transitionCourse(model,p,'6103','ongoing');
 const next=chooseOptional(model,p,'2895',0,'9101');
 assert.equal(next.selected.includes('7450'),false);assert.equal(next.statuses['9101'],'selected');assert.equal(next.statuses['6103'],'ongoing');assert.equal(p.statuses['7450'],'ongoing');
});
test('finished choices and finished dependents cannot be replaced or cleared',()=>{
 let p=chooseOptional(model,normalizePlan(model),'2895',0,'7450');p=transitionCourse(model,p,'7450','finished');
 assert.throws(()=>chooseOptional(model,p,'2895',0,'9101'),/Finished/);assert.throws(()=>chooseOptional(model,p,'2895',0,null),/Finished/);assert.throws(()=>transitionCourse(model,p,'7450','unselected'),/Finished/);
 p=transitionCourse(model,p,'7450','selected');p=chooseOptional(model,p,'2896',0,'7485');p=transitionCourse(model,p,'7485','finished');
 assert.throws(()=>chooseOptional(model,p,'2895',0,'9101'),/finished course/);
});
test('optional dependents clear and slot assignments stay stable',()=>{
 let p=chooseOptional(model,normalizePlan(model),'2895',0,'7450');p=chooseOptional(model,p,'2896',0,'7485');p=transitionCourse(model,p,'7485','ongoing');
 p=chooseOptional(model,p,'2895',0,'9101');assert.equal(p.selected.includes('7485'),false);assert.equal(p.optionalSlots['2896'][0],null);
 p=chooseOptional(model,p,'2898',2,'5769');p=chooseOptional(model,p,'2898',0,'5783');p=chooseOptional(model,p,'2898',0,null);assert.equal(p.optionalSlots['2898'][2],'5769');assert.equal(p.optionalSlots['2898'][0],null);
});
test('picker rejects duplicates, wrong groups and unmet prerequisites',()=>{
 let p=normalizePlan(model);assert.throws(()=>chooseOptional(model,p,'2896',0,'7485'),/Select/);assert.throws(()=>chooseOptional(model,p,'2895',0,'6103'),/from this group/);
 p=chooseOptional(model,p,'2898',0,'5769');assert.throws(()=>chooseOptional(model,p,'2898',1,'5769'),/already selected/);
});
test('mixed credit slot capacity accounts for distinct affordable courses',()=>{
 assert.equal(groupSlotCount({courses:[{groupId:'g',credits:4},{groupId:'g',credits:6},{groupId:'g',credits:7}]},{id:'g',limit:10}),2);
});
test('failed replacements leave the original plan and academic records unchanged',()=>{
 let p=chooseOptional(model,normalizePlan(model),'2895',0,'7450');p={...p,expectedScores:{7450:95}};
 const snapshot=structuredClone(p);
 assert.throws(()=>chooseOptional(model,p,'2895',0,'7485'),/from this group/);assert.deepEqual(p,snapshot);
 const next=chooseOptional(model,p,'2895',0,'9101');assert.equal(next.expectedScores['7450'],95);
});
