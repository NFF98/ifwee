import {performance} from 'node:perf_hooks';
import {hostname,platform,arch,cpus} from 'node:os';
import assert from 'node:assert/strict';
import {solveRound} from '../packages/cooperation-intelligence/round-core.ts';
import {buildCooperationCandidates} from '../packages/cooperation-intelligence/capabilities.ts';

const repetitions=150;
const dimensions=[12,20,30,50,100,200];
const base={groupId:'capacity',roundId:'run',revision:0,now:700*60000,deadline:1000*60000};
const rows=[];

function measure(size,family,run,verify){
 for(let trial=0;trial<20;trial++)verify(run());
 const elapsed=[];
 const heapStart=process.memoryUsage().heapUsed;
 let heapHigh=heapStart;
 let outcome;
 for(let trial=0;trial<repetitions;trial++){
  const start=performance.now();
  const result=run();
  elapsed.push(performance.now()-start);
  heapHigh=Math.max(heapHigh,process.memoryUsage().heapUsed);
  verify(result);
  outcome=result;
 }
 elapsed.sort((a,b)=>a-b);
 const round=n=>Number(n.toFixed(4));
 rows.push({size,family,runs:repetitions,p50Ms:round(elapsed[Math.ceil(repetitions*.50)-1]),
  p95Ms:round(elapsed[Math.ceil(repetitions*.95)-1]),maxMs:round(elapsed.at(-1)),
  heapGrowthHighBytes:heapHigh-heapStart,status:outcome.status,work:outcome.work??null});
}

for(const size of dimensions){
 const members=Array.from({length:size},(_,i)=>`m-${String(i).padStart(3,'0')}`);
 const participants=members.map(id=>({id,roles:[]}));
 const fixed={...base,kind:'activity',config:{totalCost:151*size+7,minParticipants:size,maxParticipants:size},
  members:participants,conditions:Object.fromEntries(members.map(id=>[id,{intent:'accept'}]))};
 measure(size,'fixed_cost',()=>solveRound(fixed),result=>{
  assert.equal(result.status,'feasible');
  assert.equal(result.solution.ids.length,size);
  const amounts=Object.values(result.solution.costs);
  assert.equal(amounts.reduce((sum,cost)=>sum+cost,0),fixed.config.totalCost);
  assert.equal(amounts.filter(amount=>amount===152).length,7);
 });
 const date={...base,kind:'meeting',people:members,window:[900,980],duration:30,
  windows:Object.fromEntries(members.map((id,i)=>[id,[915+i%5,980-i%4]]))};
 measure(size,'common_time',()=>solveRound(date),result=>{
  assert.equal(result.status,'feasible');
  assert.equal(result.participants.length,size);
  assert.equal(result.start,919);
  assert.equal(result.end,949);
 });
 const constrained={...fixed,workLimit:256,config:{totalCost:151*size+7,minParticipants:4,maxParticipants:6},
  conditions:Object.fromEntries(members.map(id=>[id,{intent:'conditional',maxCost:0}]))};
 measure(size,'constrained_cost_budget',()=>solveRound(constrained),result=>{
  assert.equal(result.status,'unknown');
  assert.equal(result.work,256);
 });
 const family={
  members,depth:7,
  supplies:[{id:'car-a',owner:members[0],type:'seats',unit:'seat',amount:4,reserve:1,repairCost:0,divisible:true,willingness:'yes'},
   {id:'car-b',owner:members[1],type:'seats',unit:'seat',amount:3,reserve:0,repairCost:0,divisible:true,willingness:'yes'}],
  needs:[{id:'shared',owner:members[2],type:'seats',unit:'seat',amount:6}],
  availability:[{owner:members[0],windows:[[914,925]],skills:['setup'],willingness:'yes'},
   {owner:members[1],windows:[[918,925]],skills:[],willingness:'yes'}],
  reservations:[{id:'meet',kind:'meeting',owner:members[0],people:members.slice(0,2),window:[920,923],duration:3},
   {id:'setup',kind:'task',owner:members[1],skill:'setup',window:[914,916],duration:2}],recipes:[],
 };
 measure(size,'shared_resource_time_delegation',()=>{
  const built=buildCooperationCandidates(family);
  if(built.status!=='ready')return built;
  return solveRound({...base,kind:'multi-step',model:{...built.model,members},reviewed:built.reviewed,memberLimit:200});
 },result=>{
  assert.equal(result.status,'feasible');
  if(result.status==='feasible')assert.equal(result.plans[0].steps.length,4);
 });
 measure(size,'over_budget_candidate_count',()=>{
  return buildCooperationCandidates({...family,needs:[{id:'large',owner:members[2],type:'seats',unit:'seat',amount:70}],
   supplies:family.supplies.map(supply=>({...supply,amount:70}))});
 },result=>assert.equal(result.status,'unknown'));
}
console.log(JSON.stringify({node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,
 machine:hostname()==='localhost'?'local':'workstation',rows},null,2));
