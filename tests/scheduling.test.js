import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseProgram,normalizePlan} from '../src/domain.js';
import {validateMove,moveProgram} from '../src/scheduling.js';
const raw=JSON.parse(fs.readFileSync('program-examine.json','utf8'));
const model=parseProgram(raw);
const course=(id,semesters,parents=[],groupId='g')=>({id,name:id,semesters,groupId,clauses:parents.length?[{ids:parents,text:'',any:false}]:[]});
const chain={semesters:8,courses:[course('a',[1]),course('b',[3],['a']),course('c',[5],['b'])]};
test('course must stay strictly after prerequisites and before dependents',()=>{
 assert.throws(()=>validateMove(chain,{courseId:'b',from:3,to:1}),/a must finish before b/);
 assert.throws(()=>validateMove(chain,{courseId:'b',from:3,to:5}),/b must finish before c/);
 assert.equal(validateMove(chain,{courseId:'b',from:3,to:4}).find(c=>c.id==='b').semesters[0],4);
 assert.deepEqual(chain.courses[1].semesters,[3]);
});
test('block moves are atomic and include unselected catalog choices',()=>{
 const m={semesters:8,courses:[course('a',[1]),course('b',[3],['a'],'choices'),course('c',[3],['a'],'choices'),course('d',[5],['c'])]};
 assert.deepEqual(validateMove(m,{groupId:'choices',from:3,to:4}).filter(c=>c.groupId==='choices').map(c=>c.semesters),[[4],[4]]);
 assert.throws(()=>validateMove(m,{groupId:'choices',from:3,to:5}),/c must finish before d/);
 assert.deepEqual(m.courses[1].semesters,[3]);
});
test('only one occurrence moves and duplicate occurrences are rejected',()=>{
 const m={semesters:8,courses:[course('a',[2,4])]};
 assert.deepEqual(validateMove(m,{courseId:'a',from:4,to:5})[0].semesters,[2,5]);
 assert.throws(()=>validateMove(m,{courseId:'a',from:4,to:2}),/already at/);
});
test('unknown references, invalid sources and out-of-range destinations are blocked',()=>{
 const m={semesters:8,courses:[course('b',[3],['missing'])]};
 assert.throws(()=>validateMove(m,{courseId:'b',from:3,to:4}),/unavailable prerequisite/);
 assert.throws(()=>validateMove(chain,{courseId:'unknown',from:3,to:4}),/No courses/);
 for(const to of [-1,9,2.5,3])assert.throws(()=>validateMove(chain,{courseId:'b',from:3,to}));
});
test('moving a prerequisite checks its final occurrence against dependents',()=>{
 const m={semesters:8,courses:[course('a',[1,2]),course('b',[4],['a'])]};
 assert.throws(()=>validateMove(m,{courseId:'a',from:2,to:5}),/a must finish before b/);
 assert.deepEqual(validateMove(m,{courseId:'a',from:2,to:3})[0].semesters,[1,3]);
});
test('moves persist through raw export/reimport without changing academic records',()=>{
 const plan=normalizePlan(model),snapshot=JSON.stringify(raw);
 const moved=moveProgram(raw,{groupId:'2898',from:8,to:6});
 const parsed=parseProgram(JSON.parse(JSON.stringify(moved)));
 assert.equal(parsed.semesters,8);assert.deepEqual(parsed.courses.find(c=>c.id==='5769').semesters,[6]);
 assert.deepEqual(normalizePlan(parsed,plan),plan);assert.equal(JSON.stringify(raw),snapshot);
 assert.deepEqual(parseProgram(moveProgram(moved,{groupId:'2898',from:6,to:8})).courses,model.courses);
});
test('unrelated imported scheduling conflicts do not prevent valid moves',()=>{
 assert.doesNotThrow(()=>validateMove(model,{courseId:'10799',from:1,to:2}));
});
