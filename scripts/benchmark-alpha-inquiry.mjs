import assert from 'node:assert/strict';
import {decideInquiry} from '../packages/cooperation-intelligence/inquiry-policy.ts';
import {selectQuestion} from '../packages/cooperation-intelligence/questions.ts';

const questions=Array.from({length:5},(_,index)=>({id:String(index),actor:'actor-'+index,cost:1,availableAt:0}));
const models=[
 [['0'],['1'],['2'],['3'],['4']],
 [['0','4']],
 [['0','1'],['2','3','4']],
 [['0','1'],['0','2'],['1','2'],['2','3','4']],
 [['0','1','2','3','4']],
 [['4']],
];
const methods=['questionnaire','in-order','pr35','alpha12','full-information'];
const rows=Object.fromEntries(methods.map(method=>[method,{counts:[],solved:0,abstained:0}]));
let feasible=0;

function observedResult(method,clauses,world){
 if(method==='full-information')return {count:0,solved:clauses.some(clause=>clause.every(id=>world[id]))};
 const known=new Map();
 while(known.size<questions.length){
  const viable=clauses.filter(clause=>!clause.some(id=>known.get(id)===false));
  const residual=viable.map(clause=>clause.filter(id=>!known.has(id)));
  const available=questions.filter(question=>!known.has(question.id));
  if(method!=='questionnaire'&&(!residual.length||residual.some(clause=>!clause.length)))break;
  let id=available[0].id;
  if(method==='pr35'){
   const input=Object.fromEntries(questions.map(q=>[q.id,known.has(q.id)?known.get(q.id)?'yes':'no':'unknown']));
   const decision=selectQuestion(clauses,input);
   if(decision.status!=='ask')break;
   id=decision.fact;
  }
  if(method==='alpha12'){
   const decision=decideInquiry({clauses:residual,questions:available,now:0,deadline:60,budget:available.length,selectedWitness:false});
   if(decision.kind!=='ask')break;
   id=decision.question.id;
  }
  known.set(id,world[id]);
 }
 const solved=clauses.some(clause=>clause.every(id=>known.get(id)===true));
 const undecided=!solved&&clauses.some(clause=>clause.every(id=>known.get(id)!==false));
 return {count:known.size,solved,undecided};
}

for(const clauses of models)for(let mask=0;mask<2**questions.length;mask++){
 const world=questions.map((_,i)=>Boolean(mask & (1<<i)));
 const truth=observedResult('full-information',clauses,world).solved;
 feasible+=Number(truth);
 for(const method of methods){
  const observed=observedResult(method,clauses,world);
  assert.ok(!observed.solved||truth);
  rows[method].counts.push(observed.count);
  rows[method].solved+=Number(observed.solved);
  rows[method].abstained+=Number(Boolean(observed.undecided));
 }
}
function quantile(values,fraction){
 const sorted=[...values].sort((a,b)=>a-b);
 return sorted[Math.ceil(fraction*sorted.length)-1];
}
console.log(JSON.stringify({worlds:models.length*2**questions.length,feasible,rows:methods.map(method=>{
 const {counts,solved,abstained}=rows[method];
 return {method,solved,abstained,median:quantile(counts,.5),p95:quantile(counts,.95),maximum:Math.max(...counts)};
})},null,2));
