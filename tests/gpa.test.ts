import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProgram,normalizePlan,transitionCourse} from '../src/domain.ts';
import {DEFAULT_GRADE_BANDS,validateBands,scoreGrade,calculateGpa,updateScore} from '../src/gpa.ts';
const model=parseProgram(JSON.parse(readFileSync(new URL('../program-examine.json',import.meta.url))));
test('default grade boundaries and points match the supplied scale',()=>{
 for(const [score,code,points] of [[100,'A',4],[91,'A',4],[90,'B',3.25],[81,'B',3.25],[80,'C',2.5],[71,'C',2.5],[70,'D',1.75],[61,'D',1.75],[60,'E',1],[51,'E',1],[50,'FX',0],[41,'FX',0],[40,'F',0],[0,'F',0]]){assert.equal(scoreGrade(score).code,code);assert.equal(scoreGrade(score).points,points);}
 for(const score of [-1,101,90.5,'90',null])assert.equal(scoreGrade(score),null);
});
test('GPA is credit weighted, missing scores excluded and failure zero retained',()=>{
 let p=normalizePlan(model);p=transitionCourse(model,p,'6103','finished');p=transitionCourse(model,p,'10349','finished');
 assert.equal(calculateGpa(model,p).gpa,null);
 p=updateScore(model,p,'6103','scores',95);p=updateScore(model,p,'10349','scores',85);
 assert.equal(calculateGpa(model,p).gpa,(5*4+4*3.25)/9);
 p=updateScore(model,p,'10349','scores',0);assert.equal(calculateGpa(model,p).gpa,20/9);
});
test('prediction prefers finished actuals and excludes unselected options',()=>{
 let p=normalizePlan(model);p=transitionCourse(model,p,'6103','finished');
 p=updateScore(model,p,'6103','scores',95);p=updateScore(model,p,'6103','expectedScores',51);
 p=updateScore(model,p,'10349','expectedScores',85);p=updateScore(model,p,'7450','expectedScores',100);
 assert.equal(calculateGpa(model,p,true).gpa,33/9);assert.equal(calculateGpa(model,p,true).courses,2);
 assert.equal(calculateGpa(model,p).credits,5);
});
test('records retain scores across status changes and repeated courses count once',()=>{
 let p=transitionCourse(model,normalizePlan(model),'10780','finished');p=updateScore(model,p,'10780','scores',91);
 assert.equal(calculateGpa(model,p).credits,5);p=transitionCourse(model,p,'10780','ongoing');assert.equal(p.scores['10780'],91);assert.equal(calculateGpa(model,p).gpa,null);
 p=transitionCourse(model,p,'10780','finished');assert.equal(calculateGpa(model,p).gpa,4);
 p=updateScore(model,p,'10780','scores','');assert.equal(calculateGpa(model,p).gpa,null);
});
test('invalid input never overwrites saved scores; settings validate coverage',()=>{
 const p=normalizePlan(model);assert.throws(()=>updateScore(model,p,'6103','scores',90));
 assert.throws(()=>updateScore(model,p,'6103','expectedScores',101));
 const bands=structuredClone(DEFAULT_GRADE_BANDS);bands[1].min=91;assert.throws(()=>validateBands(bands));
 bands[1].min=81;bands[6].min=1;assert.throws(()=>validateBands(bands));
 bands[6].min=0;bands[0].points=4.1;assert.throws(()=>validateBands(bands));
 assert.notEqual(normalizePlan(model).gradingBands,normalizePlan(model).gradingBands);
});
test('custom grade bands recalculate actual and predicted GPA without altering scores',()=>{
 let p=transitionCourse(model,normalizePlan(model),'6103','finished');p=updateScore(model,p,'6103','scores',90);
 assert.equal(calculateGpa(model,p).gpa,3.25);
 const bands=structuredClone(p.gradingBands);bands[0].min=90;p={...p,gradingBands:validateBands(bands)};
 assert.equal(calculateGpa(model,p).gpa,4);assert.equal(calculateGpa(model,p,true).gpa,4);assert.equal(p.scores['6103'],90);
});
