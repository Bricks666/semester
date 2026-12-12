import type { GradeBand, Plan, Program, ScoreKind } from './model/types.ts';
export const DEFAULT_GRADE_BANDS = [
 {code:'A',label:'Excellent',min:91,points:4},
 {code:'B',label:'Very good',min:81,points:3.25},
 {code:'C',label:'Good',min:71,points:2.5},
 {code:'D',label:'Satisfactory',min:61,points:1.75},
 {code:'E',label:'Enough',min:51,points:1},
 {code:'FX',label:'Did not pass',min:41,points:0},
 {code:'F',label:'Failed',min:0,points:0},
];
export const isScore = (value: unknown): value is number => typeof value==='number' && Number.isInteger(value) && value>=0 && value<=100;
export function validateBands(bands: GradeBand[]){
 if(!Array.isArray(bands)||bands.length!==7)throw Error('Define all seven grade bands.');
 bands.forEach((band,i)=>{
  if(band.code!==DEFAULT_GRADE_BANDS[i].code)throw Error('Grade bands must remain ordered A, B, C, D, E, FX, F.');
  if(!isScore(band.min))throw Error('Grade cutoffs must be whole numbers from 0 to 100.');
  if(!Number.isFinite(band.points)||band.points<0||band.points>4)throw Error('Grade points must be between 0 and 4.');
  if(i&&band.min>=bands[i-1].min)throw Error('Grade cutoffs must decrease from A through F.');
 });
 if(bands.at(-1)?.min!==0)throw Error('The F band must begin at 0 so every score is covered.');
 return bands.map((band,i)=>({...DEFAULT_GRADE_BANDS[i],min:band.min,points:band.points}));
}
export function normalizeAcademic(model: Program, record: Partial<Plan> = {}){
 const clean=(values?: Record<string,number>)=>Object.fromEntries(model.courses.flatMap(c=>{const value=values?.[c.id];return isScore(value)?[[c.id,value]]:[];}));
 let gradingBands;try{gradingBands=validateBands(record.gradingBands??DEFAULT_GRADE_BANDS);}catch{gradingBands=validateBands(DEFAULT_GRADE_BANDS);}
 return {scores:clean(record.scores),expectedScores:clean(record.expectedScores),gradingBands};
}
export function scoreGrade(score: unknown,bands: GradeBand[]=DEFAULT_GRADE_BANDS){return isScore(score)?bands.find(b=>score>=b.min):null;}
export function calculateGpa(model: Program,plan: Plan,predicted=false){
 let qualityPoints=0,credits=0,courses=0,missingCourses=0,missingCredits=0;
 for(const course of model.courses){
  if(!plan.selected.includes(course.id))continue;
  const finished=plan.statuses[course.id]==='finished';
  if(!predicted&&!finished)continue;
  const actual=finished?plan.scores?.[course.id]:undefined;
  const score=isScore(actual)?actual:predicted?plan.expectedScores?.[course.id]:undefined;
  const grade=scoreGrade(score,plan.gradingBands);
  if(!grade){missingCourses++;missingCredits+=course.credits;continue;}
  qualityPoints+=grade.points*course.credits;credits+=course.credits;courses++;
 }
 return {gpa:credits>0?qualityPoints/credits:null,qualityPoints,credits,courses,missingCourses,missingCredits};
}
export function updateScore<T extends Plan>(model: Program,record: T,id: string,kind: ScoreKind,value: string | number | null){
 const course=model.courses.find(c=>c.id===id);
 if(!course||!['scores','expectedScores'].includes(kind))throw Error('Unknown course or score field.');
 if(kind==='scores'&&(!record.selected.includes(id)||record.statuses[id]!=='finished'))throw Error('Actual scores can only be entered for included Finished courses.');
 const empty=value===''||value===null;
 const score=empty?undefined:Number(value);
 if(!empty&&!isScore(score))throw Error('Enter a whole-number score from 0 to 100.');
 const values={...record[kind]};if(score===undefined)delete values[id];else values[id]=score;
 return {...record,[kind]:values};
}
export const formatGpa = (value: number | null) => value===null?'—':value.toFixed(2);
