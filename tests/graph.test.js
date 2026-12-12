import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProgram} from '../src/domain.js';
import {courseGraph} from '../src/relations.js';
const model=parseProgram(JSON.parse(readFileSync(new URL('../program-examine.json',import.meta.url))));
test('full graph traverses indirect prerequisites and dependents',()=>{
 const graph=courseGraph(model,'6104');assert.ok(graph.ancestors.includes('6103'));assert.ok(graph.descendants.includes('6105'));assert.ok(graph.descendants.includes('10782'));assert.ok(graph.courses.some(c=>c.id==='6104'));assert.equal(new Set(graph.courses.map(c=>c.id)).size,graph.courses.length);
 assert.equal(graph.courses.some(c=>c.id==='9101'),false);
});
test('OR clauses retain both alternatives and missing references are explicit',()=>{
 const graph=courseGraph(model,'10776');assert.ok(graph.ancestors.includes('10783'));assert.ok(graph.missing.includes('10873'));assert.equal(graph.courses.some(c=>c.id==='10873'),false);
});
test('cycles terminate, the root is not counted as its own ancestor and siblings are excluded',()=>{
 const c=(id,ids)=>({id,clauses:[{ids}]});
 const m={courses:[c('a',['b']),c('b',['a']),c('child',['a']),c('sibling',['b']),c('other',[])]};
 const graph=courseGraph(m,'a');assert.equal(graph.ancestors.includes('a'),false);assert.equal(graph.descendants.includes('a'),false);assert.equal(graph.courses.length,4);
 const noCycle={courses:[c('parent',[]),c('root',['parent']),c('sibling',['parent'])]};assert.equal(courseGraph(noCycle,'root').courses.some(c=>c.id==='sibling'),false);
});
test('isolated and missing courses produce bounded graph results',()=>{
 const graph=courseGraph(model,'9101');assert.ok(graph.courses.length>=1);
 assert.deepEqual(courseGraph(model,'missing'),{courses:[],ancestors:[],descendants:[],missing:[]});
 const m={courses:[{id:'alone',clauses:[]}]};assert.equal(courseGraph(m,'alone').courses.length,1);
});
