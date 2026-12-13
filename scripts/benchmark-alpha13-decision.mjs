import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {optimizeDecision} from '../packages/cooperation-intelligence/adaptive-policy.ts';
import {decideInquiry} from '../packages/cooperation-intelligence/inquiry-policy.ts';
import {solveRound} from '../packages/cooperation-intelligence/round-core.ts';

const q=(id,answers,terms={})=>({id,actor:id,answers,cost:1,availableAt:0,...terms});
const lanes=[q('capacity',['none','small','full']),q('availability',['early','late'],{availableAt:2}),q('assignee',['no','yes'],{cost:2})];
const outcomes=[
 {rank:0,requirements:[{question:'capacity',accepts:['full']},{question:'availability',accepts:['early']}]},
 {rank:1,requirements:[{question:'capacity',accepts:['small','full']},{question:'assignee',accepts:['yes']}]},
 {rank:2,requirements:[]},
];
const worlds=lanes.reduce((rows,q)=>rows.flatMap(row=>q.answers.map(answer=>({...row,[q.id]:answer}))),[{}]);
const holds=(conditions,world)=>conditions.every(condition=>condition.accepts.includes(world[condition.question]));
const rank=world=>Math.min(...outcomes.filter(result=>holds(result.requirements,world)).map(result=>result.rank));
const methods={
 adaptive(input){return optimizeDecision(input);},
 questionnaire({questions}){return questions.length?{kind:'ask',question:questions[0]}:{kind:'stop'};},
 sequential({questions}){return questions.length?{kind:'ask',question:questions.at(-1)}:{kind:'stop'};},
 greedy({questions,outcomes}){const [question]=[...questions].sort((a,b)=>
  outcomes.filter(o=>o.requirements.some(r=>r.question===b.id)).length-
  outcomes.filter(o=>o.requirements.some(r=>r.question===a.id)).length);
  return question?{kind:'ask',question}:{kind:'stop'};},
 alpha12({questions,outcomes,turns,now,deadline}){
  const supported=questions.filter(question=>question.answers.length===2);
  const needed=outcomes.filter(result=>result.rank<2&&result.requirements.every(r=>supported.some(q=>q.id===r.question)));
  return decideInquiry({questions:supported,clauses:needed.map(row=>row.requirements.map(req=>req.question)),
   now,deadline,budget:turns,selectedWitness:false});
 },
};
let comparisons=[];
for(const turns of [1,2,3])for(const costLimit of [2,4])for(const [method,choose] of Object.entries(methods)){
 const slots=worlds.map(world=>{
  let candidates=outcomes,questions=lanes,now=0,spent=0,count=0;
  while(count<turns){
   const valid=questions.filter(q=>q.cost<=costLimit-spent);
   const next=choose({questions:valid,outcomes:candidates,turns:turns-count,costLimit:costLimit-spent,now,deadline:8});
   if(next.kind==='wait'){now=next.until;continue;}
   if(next.kind!=='ask')break;
   const selected=next.question;
   assert.ok(valid.some(q=>q.id===selected.id));
   now=Math.max(now,selected.availableAt);
   spent+=selected.cost;count++;
   questions=questions.filter(q=>q.id!==selected.id);
   candidates=candidates.flatMap(o=>{
    const requirement=o.requirements.find(r=>r.question===selected.id);
    if(!requirement)return [o];
    return requirement.accepts.includes(world[selected.id])?
     [{...o,requirements:o.requirements.filter(r=>r!==requirement)}]:[];
   });
  }
  const safeRank=Math.min(...candidates.filter(o=>!o.requirements.length).map(o=>o.rank));
  return {regret:safeRank-rank(world),spent,count};
 });
 comparisons.push({turns,costLimit,method,worlds:worlds.length,worstRegret:Math.max(...slots.map(row=>row.regret)),
  exact:slots.filter(row=>row.regret===0).length,worstCost:Math.max(...slots.map(row=>row.spent))});
}
const capacities=[12,20,30,50,100,200].map(size=>{
 const sources=Array.from({length:size},(_,i)=>({actor:`p-${i}`,capacity:1+i%5}));
 const round={kind:'resource',groupId:'g',roundId:'r',revision:0,now:0,deadline:10,target:size*2,sources};
 const questions=sources.map(({actor})=>q(actor,['confirm','partial','decline']));
 const amounts=new Map(sources.map(({actor})=>[actor,{confirm:3,partial:1,decline:0}]));
 const durations=[];
 for(let sample=0;sample<25;sample++){
  const before=performance.now();
  const result=solveRound(round);
  assert.equal(result.status,'feasible');
  assert.equal(result.assignments.reduce((total,row)=>total+row.amount,0),round.target);
  const policy=optimizeDecision({questions,capacity:{target:3,amounts},outcomes:[],now:0,deadline:10,turns:3,costLimit:3});
  assert.ok(policy.work<=16000);
  durations.push(performance.now()-before);
 }
 durations.sort((a,b)=>a-b);
 return {size,samples:durations.length,p95Ms:durations[Math.ceil(durations.length*.95)-1]};
});
console.log(JSON.stringify({scope:'合成有限域',comparisons,capacities},null,2));
