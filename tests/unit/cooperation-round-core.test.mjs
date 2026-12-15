import test from 'node:test';
import assert from 'node:assert/strict';
import {solveRound, verifyActivityWitness} from '../../packages/cooperation-intelligence/round-core.ts';

const scope = {groupId:'group',roundId:'round',revision:1,now:100,deadline:200};
const activity = (count, config, conditions) => {
 const members = Array.from({length:count}, (_, i) => ({id:`member-${String(i).padStart(3, '0')}`, roles:i === 0 ? ['driver'] : []}));
 return {
  ...scope,kind:'activity',members,config,
  conditions:Object.fromEntries(members.map((m,i) => [m.id,conditions(i,m)])),
 };
};

function exhaustive(round) {
 const {members,conditions,config} = round;
 const solutions = [];
 for (let mask=1; mask < 2**members.length; mask++) {
  const chosen=members.filter((_,i) => mask & 2**i);
  const n=chosen.length;
  if (n<config.minParticipants || n>config.maxParticipants) continue;
  const ids=chosen.map(m=>m.id).sort();
  const costs=Object.fromEntries(ids.map((id,i)=>[id,Math.trunc(config.totalCost/n)+(i<config.totalCost%n?1:0)]));
  const valid=chosen.every(({id})=>{
   const c=conditions[id];
   return c && c.intent!=='decline' && costs[id]<=(c.maxCost??Infinity) && n>=(c.minParticipants??0)
    && (!c.requiredMemberId||ids.includes(c.requiredMemberId))
    && (!c.requiredRole||chosen.some(m=>m.roles.includes(c.requiredRole)));
  });
  if(valid)solutions.push({ids,costs});
 }
 solutions.sort((a,b)=>b.ids.length-a.ids.length||JSON.stringify(a.ids).localeCompare(JSON.stringify(b.ids)));
 return solutions[0]??null;
}

test('舊分攤的參與資格、互相依賴、角色、成本及排序符合獨立枚舉',()=>{
 for(let seed=0;seed<120;seed++){
  const round=activity(7,{totalCost:seed*3,minParticipants:2,maxParticipants:2+seed%6},i=>{
   const value=(seed*7+i*13)%29;
   if(value%9===0)return undefined;
   if(value%7===0)return {intent:'decline'};
   if(value%4===0)return {intent:'accept'};
   return {intent:'conditional',maxCost:value*5,minParticipants:value%6+1,
    ...(value%3===0?{requiredRole:'driver'}:{}),
    ...(value%2===0?{requiredMemberId:`member-00${(i+1)%7}`}:{})};
  });
  const actual=solveRound(round);
  assert.deepEqual(actual.solution,exhaustive(round),`seed ${seed}`);
  if(actual.solution){
   assert.equal(verifyActivityWitness(round,actual.solution),true);
   const forged=structuredClone(actual.solution);
   forged.costs[forged.ids[0]]+=1;
   assert.equal(verifyActivityWitness(round,forged),false);
  }
 }
});

test('簡單分攤支援至 200 人，拒絕將預算中斷當成無解',()=>{
 for(const n of [12,20,30,50,100,200]){
  const round=activity(n,{totalCost:n*15+1,minParticipants:n,maxParticipants:n},()=>({intent:'accept'}));
  const answer=solveRound(round);
  assert.equal(answer.status,'feasible');
  assert.equal(answer.work,1);
  assert.equal(answer.solution.ids.length,n);
  assert.equal(Object.values(answer.solution.costs).reduce((a,b)=>a+b,0),n*15+1);
 }
 const constrained=activity(30,{totalCost:100,minParticipants:4,maxParticipants:15},()=>({intent:'conditional',maxCost:0}));
 // All caps are zero, but every permitted equal share is positive.
 // Exact propagation proves infeasibility without using search budget.
 assert.deepEqual(solveRound({...constrained,workLimit:20}),{status:'bounded-infeasible',solution:null,complete:true,work:0});
 // A genuinely interrupted search must remain unknown, even when a solution exists.
 const interrupted=activity(30,{totalCost:100,minParticipants:4,maxParticipants:15},()=>({intent:'accept'}));
 assert.deepEqual(solveRound({...interrupted,workLimit:1}),{status:'unknown',solution:null,complete:false,work:1});
 assert.equal(solveRound(interrupted).status,'feasible');
 assert.equal(solveRound({...constrained,now:scope.deadline}).status,'invalid-input');
});

test('共同時段守住全員條件，200 人仍能求交集',()=>{
 for(const n of [12,20,30,50,100,200]){
  const people=Array.from({length:n},(_,i)=>'member-'+i);
  const windows=Object.fromEntries(people.map((id,i)=>[id,[920+i%5,985-i%7]]));
  const round={kind:'meeting',...scope,now:900*60000,deadline:1000*60000,people,windows,window:[915,990],duration:30};
  const actual=solveRound(round);
  assert.equal(actual.status,'feasible');
  assert.equal(actual.participants.length,n);
  assert.equal(actual.start,924);
  assert.equal(actual.end,954);
  assert.deepEqual(solveRound({...round,windows:{...windows,[people[0]]:null}}),{status:'bounded-infeasible'});
  assert.deepEqual(solveRound({...round,windows:{...windows,[people[0]]:[900,924]}}),{status:'bounded-infeasible'});
  assert.deepEqual(solveRound({...round,windows:{...windows,[people[0]]:undefined}}),{status:'conditional'});
 }
});
