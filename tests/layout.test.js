import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProgram,normalizePlan} from '../src/domain.js';
import {layoutProgram} from '../src/layout.js';
const model=parseProgram(JSON.parse(readFileSync(new URL('../program-examine.json',import.meta.url))));
const layout=layoutProgram(model);
test('sample uses compact semester-local group blocks',()=>{
 assert.ok(layout.width<4000,`Expected compact canvas, got ${layout.width}px`);
 assert.equal(layout.occurrences.length,36);assert.equal(layout.emptySlots.length,11);
 for(const row of layout.semesters){const xs=row.blocks.map(b=>b.x);assert.equal(new Set(xs).size,xs.length);}
});
test('courses wrap after five cards and stay inside their group',()=>{
 for(const block of layout.blocks){
  const cards=layout.occurrences.filter(o=>o.block===block),rows=new Map();
  for(const c of cards){
   if(!rows.has(c.y))rows.set(c.y,[]);rows.get(c.y).push(c);
   assert.ok(c.x>=block.x);assert.ok(c.x+c.width<=block.x+block.width);
   assert.ok(c.y>block.y);assert.ok(c.y+c.height<=block.y+block.height);
  }
  for(const row of rows.values()){
   assert.ok(row.length<=5);row.sort((a,b)=>a.x-b.x);
   for(let i=1;i<row.length;i++)assert.ok(row[i].x>=row[i-1].x+row[i-1].width);
  }
 }
});
test('thirteen courses form rows of five, five and three and grow the semester',()=>{
 const courses=Array.from({length:13},(_,i)=>({id:String(i),groupId:'g',semesters:[1]}));
 const result=layoutProgram({semesters:2,groups:[{id:'g'}],courses});
 const cards=result.occurrences;
 assert.equal(cards[0].y,cards[4].y);assert.ok(cards[5].y>cards[4].y);
 assert.equal(cards[5].x,cards[0].x);assert.equal(cards[5].y,cards[9].y);
 assert.ok(cards[10].y>cards[9].y);assert.equal(cards[10].x,cards[0].x);assert.equal(cards[10].y,cards[12].y);
 assert.ok(cards[12].y+cards[12].height<result.semesters[1].y);
});
test('repeated courses stay aligned and semester boundaries contain blocks',()=>{
 const python=layout.occurrences.filter(o=>o.course.id==='10780');assert.equal(python.length,2);assert.equal(python[0].x,python[1].x);
 for(const row of layout.semesters)for(const b of row.blocks){assert.ok(b.y>=row.y);assert.ok(b.y+b.height<=row.y+row.height);}
 for(let i=1;i<layout.semesters.length;i++)assert.equal(layout.semesters[i].y,layout.semesters[i-1].y+layout.semesters[i-1].height);
});
test('empty semesters retain boundaries without phantom groups',()=>{
 const result=layoutProgram({semesters:3,groups:[{id:'g'}],courses:[{id:'c',groupId:'g',semesters:[1,3]}]});
 assert.equal(result.semesters[1].blocks.length,0);assert.ok(result.semesters[1].height>0);assert.equal(result.occurrences[0].x,result.occurrences[1].x);
});
test('chosen optional courses occupy persistent slots with aligned repeated appearances',()=>{
 const m=structuredClone(model);m.courses.find(c=>c.id==='5769').semesters=[7,8];m.groups.find(g=>g.id==='2898').slotSemesters[2]=[7,8];
 const p={selected:['5769'],statuses:{5769:'selected'},optionalSlots:{'2898':[null,null,'5769',null]}};
 // Normalize legacy/partial records before laying out their optional slots.
 const result=layoutProgram(m,normalizePlan(m,p));
 const repeats=result.occurrences.filter(o=>o.course.id==='5769');assert.equal(repeats.length,2);assert.equal(repeats[0].x,repeats[1].x);assert.equal(repeats[0].slotIndex,2);
 assert.equal(result.occurrences.some(o=>o.course.id==='5783'),false);
});
