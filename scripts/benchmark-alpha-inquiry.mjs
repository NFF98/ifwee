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

function observedResult(method,clauses,world,replies=world){
 if(method==='full-information')return {count:0,solved:clauses.some(clause=>clause.every(id=>world[id]))};
 const known=new Map();
 const asked=new Set();
 while(asked.size<questions.length){
  const viable=clauses.filter(clause=>!clause.some(id=>known.get(id)===false));
  const residual=viable.map(clause=>clause.filter(id=>!known.has(id)));
  const available=questions.filter(question=>!asked.has(question.id));
  if(method!=='questionnaire'&&(!residual.length||residual.some(clause=>!clause.length)))break;
  let id=available[0].id;
  if(method==='pr35'){
   const input=Object.fromEntries(available.map(q=>[q.id,'unknown']));
   const reachable=residual.filter(term=>term.every(id=>Object.hasOwn(input,id)));
   const decision=selectQuestion(reachable,input);
   if(decision.status!=='ask')break;
   id=decision.fact;
  }
  if(method==='alpha12'){
   const reachable=residual.filter(term=>term.every(id=>!asked.has(id)));
   const decision=decideInquiry({clauses:reachable,questions:available,now:0,deadline:60,budget:available.length,selectedWitness:false});
   if(decision.kind!=='ask')break;
   id=decision.question.id;
  }
  asked.add(id);
  if(typeof replies[id]==='boolean')known.set(id,replies[id]);
 }
 const solved=clauses.some(clause=>clause.every(id=>known.get(id)===true));
 const undecided=!solved&&clauses.some(clause=>clause.every(id=>known.get(id)!==false));
 return {count:asked.size,solved,undecided};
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
const responsive = {worlds:models.length*2**questions.length,feasible,rows:methods.map(method=>{
 const {counts,solved,abstained}=rows[method];
 return {method,solved,abstained,median:quantile(counts,.5),p95:quantile(counts,.95),maximum:Math.max(...counts)};
})};

// 額外凍結的供需配置，將未回答與真實資源狀態交叉枚舉。
// 0：參與者補供給，1：另一人提供時段，2：替代來源，3：資源移轉，4：合併資源。
const complementary=[
 [['0','1'],['1','2','4']],
 [['0','1','3'],['2','3'],['0','4']],
 [['0','1','2'],['2','3','4'],['1','4']],
];
const nonresponse=[0,1,5,18,31];
const scenarios=nonresponse.map(mask=>{
 const stats=Object.fromEntries(methods.map(method=>[method,{operations:[],witnesses:0,unknown:0}]));
 let possible=0, reachable=0, worlds=0;
 for(const clauses of complementary)for(let bits=0;bits<32;bits++){
  worlds++;
  const world=questions.map((_,i)=>Boolean(bits&(1<<i)));
  const replies=world.map((answer,index)=>mask&(1<<index)?undefined:answer);
  // 獨立的完全資訊比較逐一驗證合取，每個未回覆值維持未定。
  const target=clauses.some(term=>term.every(id=>world[id]));
  const observable=clauses.some(term=>term.every(id=>replies[id]===true));
  possible+=Number(target);
  reachable+=Number(observable);
  for(const method of methods){
   const result=observedResult(method,clauses,world,replies);
   assert.ok(!result.solved||(method==='full-information'?target:observable));
   stats[method].operations.push(result.count);
   stats[method].witnesses+=Number(result.solved);
   stats[method].unknown+=Number(Boolean(result.undecided));
  }
 }
 return {nonresponders:questions.filter((_,index)=>mask&(1<<index)).length, worlds, possible, reachable,
  methods:methods.map(method=>({method,witnesses:stats[method].witnesses,unknown:stats[method].unknown,
   medianOperations:quantile(stats[method].operations,.5),p95Operations:quantile(stats[method].operations,.95)}))};
});
console.log(JSON.stringify({...responsive,nonresponse:scenarios},null,2));
