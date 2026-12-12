import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseProgram,normalizePlan,chooseOptional,transitionOccurrence,missingPrerequisites} from '../src/domain.ts';
import {moveSchedule,insertSemester,validateMove} from '../src/scheduling.ts';
import {layoutProgram} from '../src/layout.ts';
const book=(id,semesters,credit=5)=>({book:{id,altName:`Course ${id}`,credit},semesters});
const fixture=()=>({program:{nameEng:'Transfer test'},conditionsEng:{2:['[1]'],10:['[999]']},modules:[{id:1,credit:30,groups:[{id:1,nameEng:'Core',creditLimit:20,books:[book(1,[1]),book(2,[2]),book(3,[3]),book(4,[2,4])]},{id:2,nameEng:'Choices',creditLimit:10,books:[book(10,[3]),book(11,[3]),book(12,[3])]}]}]});
const setup=raw=>({raw,...normalizePlan(parseProgram(raw))});
const model=p=>parseProgram(p.raw,p);
const move=(p,request)=>({...p,...moveSchedule(p.raw,p,request)});

test('transfers bypass missing prerequisites and lock the moved occurrence as Finished',()=>{
 let p=setup(fixture());p=move(p,{courseId:'2',from:2,to:0});
 assert.deepEqual(model(p).courses.find(c=>c.id==='2').semesters,[0]);assert.equal(p.statuses['2'],'finished');
 assert.equal(missingPrerequisites(model(p),model(p).courses.find(c=>c.id==='2'),p.selected).length,0);
 assert.throws(()=>transitionOccurrence(model(p),p,'2',0,'selected'),/always Finished/);
 assert.throws(()=>validateMove(model(p),{courseId:'2',from:0,to:1}),/must finish before/);
 p=move(p,{courseId:'2',from:0,to:3});assert.equal(p.statuses['2'],'selected');
});
test('transferred prerequisite satisfies dependencies regardless of other occurrences',()=>{
 let p=setup(fixture());p=move(p,{courseId:'1',from:1,to:0});
 const m=model(p),dependent=m.courses.find(c=>c.id==='2');assert.equal(missingPrerequisites(m,dependent,p.selected).length,0);
 // A dependent already in Transfer credits does not constrain moves of its prerequisite.
 p=move(p,{courseId:'2',from:1,to:0});assert.doesNotThrow(()=>validateMove(model(p),{courseId:'1',from:0,to:2}));
});
test('repeated occurrences keep independent statuses, without duplicate degree credit',()=>{
 let p=setup(fixture());p={...p,...transitionOccurrence(model(p),p,'4',4,'ongoing')};p=move(p,{courseId:'4',from:2,to:0});
 assert.deepEqual(p.occurrenceStatuses['4'],{0:'finished',4:'ongoing'});assert.equal(p.statuses['4'],'ongoing');
 p={...p,...transitionOccurrence(model(p),p,'4',4,'finished')};assert.equal(p.statuses['4'],'finished');
 p=move(p,{courseId:'4',from:0,to:3});assert.deepEqual(p.occurrenceStatuses['4'],{3:'selected',4:'finished'});assert.equal(p.statuses['4'],'selected');
});
test('optional transfer moves a slot and preserves shared capacity across entrances',()=>{
 let p=setup(fixture());p={...p,...chooseOptional(model(p),p,'2',0,'11')};p=move(p,{courseId:'11',from:3,to:0});
 let m=model(p);assert.deepEqual(m.groups.find(g=>g.id==='2').slotSemesters,[[0],[3]]);assert.equal(p.statuses['11'],'finished');
 p={...p,...chooseOptional(m,p,'2',1,'12')};m=model(p);
 assert.deepEqual(p.optionalSlots['2'],['11','12']);assert.throws(()=>chooseOptional(m,p,'2',1,'11'),/already selected/);
 const layout=layoutProgram(m,p,{showTransfer:true});
 assert.equal(layout.occurrences.filter(o=>o.course.groupId==='2'&&o.semester===0).length,1);assert.equal(layout.occurrences.filter(o=>o.course.groupId==='2'&&o.semester===3).length,1);assert.equal(layout.emptySlots.filter(o=>o.block.group.id==='2').length,0);
 assert.throws(()=>chooseOptional(m,p,'2',0,null),/Finished/);
});
test('moving an empty optional group transfers its slots and selection waives prerequisites',()=>{
 let p=setup(fixture());p=move(p,{groupId:'2',from:3,to:0});
 assert.deepEqual(model(p).groups.find(g=>g.id==='2').slotSemesters,[[0],[0]]);
 p={...p,...chooseOptional(model(p),p,'2',0,'10')};assert.equal(p.statuses['10'],'finished');assert.equal(p.selected.includes('10'),true);
 const layout=layoutProgram(model(p),p,{showTransfer:true});assert.equal(layout.emptySlots.filter(o=>o.block.group.id==='2').length,1);
});
test('empty semesters collapse and statuses follow renumbered occurrences',()=>{
 const raw=fixture();raw.modules[0].groups[0].books=[book(1,[1]),book(3,[3])];raw.modules[0].groups[0].creditLimit=10;raw.modules[0].groups.splice(1);
 let p=setup(raw);p={...p,...transitionOccurrence(model(p),p,'3',3,'ongoing')};p=move(p,{courseId:'1',from:1,to:0});
 assert.equal(model(p).semesters,1);assert.deepEqual(model(p).courses.find(c=>c.id==='3').semesters,[1]);assert.equal(p.occurrenceStatuses['3'][1],'ongoing');
 p={...p,...insertSemester(p.raw,p,1)};assert.equal(model(p).semesters,2);assert.deepEqual(model(p).courses.find(c=>c.id==='3').semesters,[2]);assert.equal(p.occurrenceStatuses['3'][2],'ongoing');
 p=move(p,{courseId:'3',from:2,to:1});assert.equal(model(p).semesters,1);assert.equal(p.statuses['3'],'selected');
 p=move(p,{courseId:'3',from:1,to:0});assert.equal(model(p).semesters,0);
 p={...p,...insertSemester(p.raw,p,1)};assert.equal(model(p).semesters,1);p=move(p,{courseId:'3',from:0,to:1});assert.equal(p.statuses['3'],'selected');
 const restored=JSON.parse(JSON.stringify(p));assert.deepEqual(normalizePlan(model(restored),restored),normalizePlan(model(p),p));
});

test('an unselected optional course can transfer directly into an empty shared slot',()=>{
 let p=setup(fixture());p=move(p,{courseId:'10',from:3,to:0});
 assert.equal(p.statuses['10'],'finished');assert.deepEqual(p.optionalSlots['2'],['10',null]);
 assert.deepEqual(model(p).groups.find(g=>g.id==='2').slotSemesters,[[0],[3]]);
 p={...p,...chooseOptional(model(p),p,'2',1,'11')};
 assert.throws(()=>move(p,{courseId:'12',from:3,to:0}),/no empty slot/);
});
