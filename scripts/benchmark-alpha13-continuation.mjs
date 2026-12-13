import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {solveRound} from '../packages/cooperation-intelligence/round-core.ts';
import {CandidateDependencies} from '../packages/cooperation-intelligence/capabilities.ts';
import {verifiedReservationOperator} from '../packages/cooperation-intelligence/reservation-operator.ts';
import {planCompositionInquiry} from '../packages/social-function-runtime/composition-inquiry.ts';
import {solveComposition} from '../packages/social-function-runtime/cooperation-composition.ts';

const ids=[12,20,30,50,100,200];
const scope={groupId:'合成容量',roundId:'輪次',revision:0,now:600_000,deadline:5_400_000};
const empty={kind:'composition',time:null,supplies:[],needs:[]};
const sorted=values=>values.sort((a,b)=>a-b);
const percentile=(values,q)=>sorted([...values])[Math.ceil(q*values.length)-1];
const give=(item,count,reserve=0)=>({item,count,reserve,divisible:true,acceptEquivalent:false});
function lowerWilson(passed,total){
 const p=passed/total,z=1.96;
 return (p+z*z/(2*total)-z*Math.sqrt((p*(1-p)+z*z/(4*total))/total))/(1+z*z/total);
}
function measure(rows,family,execute,verify){
 const t=performance.now();
 const result=execute();
 const ms=performance.now()-t;
 let ok=true;
 let error;
 try{verify(result);}catch(failure){ok=false;error=failure.message;}
 rows.push({family,ms,ok,status:result.status??result.kind,...(error?{error}:{})});
}

const bands=ids.map(size=>{
 const members=Array.from({length:size},(_,i)=>'member-'+i);
 const roster=members.map(id=>({id,roles:[]}));
 const rows=[];
 const cache=new CandidateDependencies();
 let confirmedTransfers=0;
 for(let i=0;i<40;i++){
  const weight=1+(i%8);
  const providers=members.map((actor,index)=>({actor,capacity:1+(index+i)%9}));
  const target=providers.reduce((sum,row)=>sum+row.capacity,0)-(i%5);
  const timeWindows=members.map((actor,index)=>[actor,[30+(index+i)%4,58-(index+i)%5]]);
  const duration=22+(i%5);
  const meetingStart=Math.max(...timeWindows.map(([,window])=>window[0]));
  const meetingEnd=Math.min(...timeWindows.map(([,window])=>window[1]));
  const rotation=1+i%(size-4);
  const team=members.slice(rotation,rotation+3);
  const goal={kind:'composition',tradeoffs:true,items:[{label:'共用材料',count:weight,equivalentTo:null}],
   tasks:[{label:'調整場地',start:37,end:39,duration:2}]};
  const approvedScope={...scope,revision:i,dependencies:cache,reservationOperator:verifiedReservationOperator};
  const leads=[[team[0],{...empty,supplies:[give(0,weight+1,1)]}],[team[1],{...empty,supplies:[give(0,weight,i%2)]}],
   [team[2],{...empty,time:{start:35+i%3,end:39,skills:[0]}}]];
  measure(rows,'資源分配',()=>solveRound({...scope,kind:'resource',target,sources:providers}),result=>{
   assert.equal(result.status,'feasible');
   assert.equal(result.assignments.reduce((sum,current)=>sum+current.amount,0),target);
   for(const {actor,amount} of result.assignments)assert.ok(amount<=providers.find(row=>row.actor===actor).capacity);
  });
  measure(rows,'共通時段',()=>solveRound({...scope,kind:'meeting',people:members,window:[30,60],windows:Object.fromEntries(timeWindows),duration}),result=>{
   assert.equal(result.status,meetingEnd-meetingStart>=duration?'feasible':'bounded-infeasible');
   if(result.status==='feasible'){
    assert.equal(result.start,meetingStart);
    assert.equal(result.end,result.start+duration);
    assert.equal(result.participants.length,size);
   }
  });
  const totalCost=123*size+(i%size);
  measure(rows,'整數分攤',()=>solveRound({...scope,kind:'activity',
   members:roster,conditions:Object.fromEntries(members.map(id=>[id,{intent:'accept'}])),
   config:{totalCost,minParticipants:size,maxParticipants:size}}),result=>{
   assert.equal(result.status,'feasible');
   const amounts=Object.values(result.solution.costs);
   assert.equal(amounts.length,size);
   assert.equal(amounts.reduce((sum,amount)=>sum+amount,0),totalCost);
   assert.ok(Math.max(...amounts)-Math.min(...amounts)<=1);
  });
  measure(rows,'組合分配與增量',()=>solveComposition(goal,leads,members[0],members,approvedScope),result=>{
   assert.equal(result.status,'feasible');
   const cold=solveComposition(goal,leads,members[0],members,{...approvedScope,dependencies:undefined});
   assert.deepEqual(result,cold);
   assert.equal(result.frontierComplete,true);
   for(const {steps} of [result.plan,...result.alternatives??[]]){
    const transfers=steps.filter(step=>step.kind==='transfer');
    assert.equal(transfers.reduce((sum,step)=>sum+step.amount,0),weight);
    assert.equal(steps.filter(step=>step.kind==='delegate'&&step.actor===team[2]&&step.start===37&&step.end===39).length,1);
    confirmedTransfers++;
   }
  });
  const decisionInputs=[[team[0],{...empty,inquiry:{kind:'resource',item:0,count:weight}}],
   [team[2],{...empty,inquiry:{kind:'task',task:0,start:37,end:39,notBefore:scope.now+i+1}}]];
  measure(rows,'多輪探詢',()=>planCompositionInquiry(goal,decisionInputs,members[0],members,approvedScope,
   {maxQuestions:4,questionCost:1,minRemainingMinutes:0},0,new Set()),result=>{
   assert.equal(result.kind,'ask');
   assert.equal(result.question.actor,team[0]);
   assert.deepEqual(result.upper,{regret:0,cost:2});
  });
 }
 const families=[...new Set(rows.map(row=>row.family))].map(family=>{
  const samples=rows.filter(row=>row.family===family);
  return {family,total:samples.length,pass:samples.filter(row=>row.ok).length,p50Ms:percentile(samples.map(row=>row.ms),.5),
   p95Ms:percentile(samples.map(row=>row.ms),.95),failures:samples.filter(row=>!row.ok)};
 });
 const passed=rows.filter(row=>row.ok).length;
 return {size,total:rows.length,passed,lower95:lowerWilson(passed,rows.length),confirmedTransfers,families,
  wholeBandP95Ms:percentile(rows.map(row=>row.ms),.95),cache:{reused:cache.reused,rebuilt:cache.rebuilt}};
});
console.log(JSON.stringify({scope:'合成工程負載，組合分層每案三位有共享條件的成員',node:process.version,bands},null,2));
if(bands.some(band=>band.passed!==band.total))process.exitCode=1;
