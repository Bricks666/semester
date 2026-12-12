import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planningStatistics,weeklyHours} from '../src/planning-statistics.js';
const course=(id,credits,semesters)=>({id,credits,semesters});
const model={semesters:4,groups:[],courses:[course('a',30,[1]),course('b',15,[2]),course('c',30,[4]),course('t',60,[0])]};
const plan={selected:['a','b','c','t'],statuses:{a:'finished',b:'ongoing',c:'selected',t:'finished'},optionalSlots:{}};
test('30 credits equal 20 weekly in-class hours',()=>{assert.equal(weeklyHours(30),20);assert.equal(weeklyHours(15),10);assert.equal(weeklyHours(0),0);});
test('remaining time spans unfinished semesters and intermediate empty semesters',()=>{
 const s=planningStatistics(model,plan);assert.equal(s.remainingSemesters,3);assert.equal(s.remainingYears,1.5);assert.equal(s.firstSemester,2);assert.equal(s.lastSemester,4);assert.equal(s.averageWeeklyHours,10);assert.equal(s.remainingCredits,45);assert.equal(s.semesters[0].hours,20);
});
test('transfer credits contribute neither remaining time nor weekly hours',()=>{
 const s=planningStatistics({semesters:0,groups:[],courses:[course('t',60,[0])]},plan);assert.equal(s.remainingSemesters,0);assert.equal(s.averageWeeklyHours,0);assert.equal(s.semesters.length,0);
});
test('open optional slots reserve completion time but do not invent course credits',()=>{
 const m={semesters:4,courses:[course('a',30,[1])],groups:[{id:'g',slotSemesters:[[4],[0]]}]},p={selected:['a'],statuses:{a:'finished'},optionalSlots:{g:[null,null]}};
 const s=planningStatistics(m,p);assert.equal(s.remainingSemesters,1);assert.equal(s.firstSemester,4);assert.equal(s.openSlots,1);assert.equal(s.averageWeeklyHours,0);assert.equal(s.semesters[3].openSlots,1);
});
test('repeated courses use occurrence statuses and count each attendance workload',()=>{
 const m={semesters:3,groups:[],courses:[course('r',30,[1,3])]},p={selected:['r'],statuses:{r:'selected'},occurrenceStatuses:{r:{1:'finished',3:'ongoing'}}};
 const s=planningStatistics(m,p);assert.equal(s.remainingSemesters,1);assert.equal(s.remainingCredits,30);assert.equal(s.averageWeeklyHours,20);assert.equal(s.semesters[0].counts.finished,1);assert.equal(s.semesters[2].counts.ongoing,1);
});
test('completed plans show zero remaining semesters and zero hours',()=>{
 const s=planningStatistics(model,{...plan,statuses:{a:'finished',b:'finished',c:'finished',t:'finished'}});assert.equal(s.remainingSemesters,0);assert.equal(s.remainingYears,0);assert.equal(s.averageWeeklyHours,0);assert.equal(s.firstSemester,null);
});
test('unselected catalog courses do not inflate estimates',()=>{
 const s=planningStatistics({...model,courses:[...model.courses,course('unused',100,[4])]},plan);assert.equal(s.remainingCredits,45);assert.equal(s.semesters[3].credits,30);
});
