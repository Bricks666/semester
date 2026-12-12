import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readNavigation,navigationUrl,resolveNavigation} from '../src/navigation.ts';
const raw=JSON.parse(readFileSync(new URL('../program-examine.json',import.meta.url)));
const programs=[{id:'first',raw},{id:'second',raw}];
test('restores URL program, tab and course ahead of saved program',()=>{
 assert.deepEqual(readNavigation('http://localhost/programs/second/canvas?course=6104',programs,'first'),{programId:'second',tab:'canvas',courseId:'6104',unavailable:false});
});
test('canonical URLs retain unrelated parameters and safely encode identifiers',()=>{
 assert.equal(navigationUrl('http://localhost/?extra=1#anchor',{programId:'a & b',tab:'canvas',courseId:'6103'}),'/programs/a%20%26%20b/canvas?extra=1&course=6103#anchor');
 assert.equal(navigationUrl('http://localhost/?program=first&tab=canvas&course=6104',{programId:'second',tab:'overview',courseId:''}),'/programs/second/overview');
});
test('invalid courses, tabs and unavailable programs resolve safely',()=>{
 assert.equal(readNavigation('http://localhost/programs/first/canvas?course=unknown',programs).courseId,'');
 assert.deepEqual(readNavigation('http://localhost/programs/deleted/canvas?course=6104',programs,'second'),{programId:'second',tab:'overview',courseId:'',unavailable:true});
 assert.equal(readNavigation('http://localhost/programs/first/invalid?course=6104',programs).tab,'overview');
 assert.equal(resolveNavigation({programId:'first',tab:'overview',courseId:'6104'},programs).courseId,'');
});
test('empty workspace and plain URL have valid defaults',()=>{
 assert.deepEqual(readNavigation('http://localhost/',[]),{programId:'',tab:'overview',courseId:'',unavailable:false});
 assert.equal(readNavigation('http://localhost/',programs,'second').programId,'second');
});

test('path parameters take precedence and old query links migrate',()=>{
 assert.equal(readNavigation('http://localhost/programs/second/canvas?program=first&tab=overview&course=6103',programs).programId,'second');
 const old=readNavigation('http://localhost/?program=second&tab=canvas&course=6103',programs);
 assert.equal(navigationUrl('http://localhost/?program=second&tab=canvas&course=6103',old),'/programs/second/canvas?course=6103');
 const encoded=[{id:'a / b',raw}];
 assert.equal(readNavigation('http://localhost/programs/a%20%2F%20b/canvas?course=6103',encoded).programId,'a / b');
 assert.equal(readNavigation('http://localhost/programs/first',programs).tab,'overview');
});
test('GPA Planner is a program tab and legacy Settings links redirect to it',()=>{
 for(const tab of ['gpa','settings']){
  assert.equal(readNavigation(`http://localhost/programs/first/${tab}?course=6103`,programs).tab,'gpa');
  assert.equal(navigationUrl('http://localhost/?course=6103',{programId:'first',tab,courseId:''}),`/programs/first/${tab}`);
 }
});
test('saved program URLs stay inside the deployment base', () => {
 const base = '/semester/';
 const link = 'https://example.com/semester/programs/second/canvas?course=6104';
 assert.equal(readNavigation(link, programs, 'first', base).programId, 'second');
 assert.equal(navigationUrl(link, {programId:'second',tab:'gpa'}, base), '/semester/programs/second/gpa');
 assert.equal(navigationUrl(link, {programId:'',tab:'overview'}, base), '/semester/');
});
