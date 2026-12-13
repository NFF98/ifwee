import assert from 'node:assert/strict';
import {optimizeDecision} from '../packages/cooperation-intelligence/adaptive-policy.ts';
import {decideInquiry} from '../packages/cooperation-intelligence/inquiry-policy.ts';

const picks=['確定','拒絕'];
const order=(a,b)=>a[0]-b[0]||a[1]-b[1];
const median=rows=>[...rows].sort((a,b)=>a-b)[Math.floor(rows.length/2)];
const satisfies=(record,facts)=>record.fields.every(field=>facts.get(field)==='確定');
const metric=()=>({worlds:0,oracleRankMatches:0,questions:[],cost:[],regret:[]});
const methods=['adaptive','questionnaire','greedy','alpha12','oracle'];
const totals=Object.fromEntries(methods.map(method=>[method,metric()]));
let verified=0;
const inputCount=24;

for(let seed=0;seed<inputCount;seed++){
 const labels=['搬運','工具','時段','記錄','備品'];
 const rotate=seed%labels.length;
 const ids=[...labels.slice(rotate),...labels.slice(0,rotate)];
 const questions=ids.map((id,index)=>({id,actor:id,answers:picks,cost:1,availableAt:0,tieOrder:index}));
 const candidates=[{rank:0,fields:[ids[seed%3],ids[(seed+1)%3]]},{rank:1,fields:[ids[(seed+2)%3]]},{rank:2,fields:[]}];
 if(seed%2===0)candidates.splice(1,0,{rank:0,fields:[ids[0],ids[2]]});
 const worlds=Array.from({length:1<<ids.length},(_,mask)=>new Map(ids.map((id,index)=>[id,picks[(mask>>index)&1]])));
 const rated=worlds.map(facts=>({facts,rank:Math.min(...candidates.filter(record=>satisfies(record,facts)).map(record=>record.rank))}));
 const turns=seed%3===0?2:ids.length;
 const needed=items=>[...items].filter(q=>candidates.some(record=>record.rank<2&&record.fields.includes(q.id)));
 const possible=(records,answers)=>records.filter(record=>record.fields.every(field=>answers.get(field)!=='拒絕'));
 const certain=answers=>Math.min(...candidates.filter(record=>satisfies(record,answers)).map(record=>record.rank));
 function oracle(remaining,branch,answers,capacity){
  const loss=certain(answers)-Math.min(...branch.map(row=>row.rank));
  let best={choice:null,score:[loss,0]};
  if(!capacity||!loss)return best;
  for(const question of remaining){
   const next=remaining.filter(row=>row!==question);
   const children=picks.map(answer=>{
    const subset=branch.filter(row=>row.facts.get(question.id)===answer);
    const result=oracle(next,subset,new Map([...answers,[question.id,answer]]),capacity-1);
    return [result.score[0],1+result.score[1]];
   });
   const score=children.sort(order).at(-1);
   if(order(score,best.score)<0)best={choice:question,score};
  }
  return best;
 }
 function adaptive(remaining,answers,left){
  const outcomes=possible(candidates,answers).map(record=>({rank:record.rank,requirements:record.fields
   .filter(field=>!answers.has(field)).map(question=>({question,accepts:['確定']}))}));
  return optimizeDecision({questions:remaining,outcomes,now:0,deadline:1,turns:left,costLimit:left});
 }
 const initial=adaptive(questions,new Map(),turns);
 assert.equal(initial.exact,true);
 const optimum=oracle(questions,rated,new Map(),turns);
 assert.deepEqual([initial.upper.regret,initial.upper.cost],optimum.score);
 verified++;
 for(const world of rated){
  for(const method of methods){
   let remaining=questions;
   let answers=new Map();
   let branch=rated;
   for(let count=0;count<turns;count++){
    const left=turns-count;
    let question;
    if(method==='oracle')question=oracle(remaining,branch,answers,left).choice;
    if(method==='adaptive'){
     const result=adaptive(remaining,answers,left);
     question=result.kind==='ask'?result.question:null;
    }
    if(method==='questionnaire')question=remaining[0];
    if(method==='greedy'){
     const gain=q=>possible(candidates,new Map([...answers,[q.id,'確定']])).reduce((best,record)=>
      record.fields.every(field=>field===q.id||answers.get(field)==='確定')?Math.min(best,record.rank):best,certain(answers));
     question=needed(remaining).sort((a,b)=>gain(a)-gain(b)||a.tieOrder-b.tieOrder)[0];
    }
    if(method==='alpha12'){
     const clauses=possible(candidates,answers).filter(record=>record.rank<2)
      .map(record=>record.fields.filter(field=>!answers.has(field)));
     const result=decideInquiry({questions:remaining,clauses,now:0,deadline:1,budget:left,selectedWitness:false});
     question=result.kind==='ask'?result.question:null;
    }
    if(!question)break;
    const answer=world.facts.get(question.id);
    answers.set(question.id,answer);
    branch=branch.filter(row=>row.facts.get(question.id)===answer);
    remaining=remaining.filter(row=>row.id!==question.id);
   }
   const regret=certain(answers)-world.rank;
   const summary=totals[method];
   summary.worlds++;
   summary.oracleRankMatches+=Number(regret===0);
   summary.questions.push(answers.size);
   summary.cost.push(answers.size);
   summary.regret.push(regret);
  }
 }
}
const rows=Object.entries(totals).map(([method,summary])=>({method,worlds:summary.worlds,oracleRankMatches:summary.oracleRankMatches,
 medianQuestions:median(summary.questions),worstCost:Math.max(...summary.cost),worstRegret:Math.max(...summary.regret)}));
console.log(JSON.stringify({scope:'工程設計的有限情境，非真人行為',orderings:verified,questionsPerScenario:5,rows},null,2));
