import assert from 'node:assert/strict';
import test from 'node:test';
import {minimalConflict,minimalRepairs} from '../../packages/cooperation-intelligence/gap.ts';
import {solve} from '../../packages/cooperation-intelligence/planner.ts';
import {buildCooperationCandidates,CandidateDependencies} from '../../packages/cooperation-intelligence/capabilities.ts';
import {reservationStarts,verifiedReservationOperator} from '../../packages/cooperation-intelligence/reservation-operator.ts';
import {reservationOracle,synthesizeReservationOperator} from '../../packages/batch-factory/operator-cegis.ts';
import {applyCompositionAnswer,planCompositionInquiry} from '../../packages/social-function-runtime/composition-inquiry.ts';
import {solveComposition} from '../../packages/social-function-runtime/cooperation-composition.ts';

const canonical=rows=>[...new Set(rows.map(row=>JSON.stringify(row)))].sort();
function forwardFrontier(model,objectives){
 const answers=[];
 function visit(stock,used,values){
  if(model.goal.every((amount,i)=>stock[i]>=amount)){answers.push(values);return;}
  if(used.length===model.depth)return;
  for(const action of model.actions){
   if(used.includes(action.id)||!action.needs.every((amount,i)=>stock[i]>=amount)||
     !action.spend.every((amount,i)=>stock[i]>=amount))continue;
   visit(stock.map((amount,i)=>amount-action.spend[i]+action.produce[i]),[...used,action.id],
    values.map((value,i)=>{
     const next=objectives[i].contributions.get(action.id)??0;
     return objectives[i].combine==='sum'?value+next:Math.max(value,next);
    }));
  }
 }
 visit(model.initial,[],objectives.map(()=>0));
 return canonical(answers.filter(point=>!answers.some(other=>{
  const comparison=other.map((value,i)=>value-point[i]);
  return Math.min(...comparison)<0&&Math.max(...comparison)<=0;
 })));
}

test('Pareto 前緣逐一比對 4096 個正向窮舉問題',()=>{
 const move=(id,from,to,amount=1)=>({id,needs:[0,0,0],spend:[0,1,2].map(i=>i===from?amount:0),
  produce:[0,1,2].map(i=>i===to?amount:0),requires:[],repairCost:0});
 const actions=[move('direct',0,2),move('process',0,1),move('finish',1,2),move('return',1,0),move('bulk',0,2,2)];
 let checked=0,strictlyMore=0;
 for(let seed=0;seed<4096;seed++){
  const model={initial:[1+seed%3,(seed>>3)%3,0],goal:[0,0,1+(seed>>5)%3],depth:3,facts:{},singleUse:true,
   actions:actions.filter((_,i)=>i===0||Boolean(seed&(1<<i+6)))};
  const objectives=[
   {name:'burden',combine:'sum',contributions:new Map([['direct',1+(seed>>2)%6],['process',2],['finish',1],['bulk',4]])},
   {name:'time',combine:'max',contributions:new Map([['direct',2],['process',4],['finish',6],['bulk',3]])},
   {name:'count',combine:'sum',contributions:new Map(actions.map(action=>[action.id,1]))},
  ];
  const expected=forwardFrontier(model,objectives);
  const result=solve(model,12_000,objectives);
  assert.equal(result.frontier.complete,true,String(seed));
  assert.deepEqual(canonical(result.plans.map(plan=>plan.objectives)),expected,String(seed));
  if(expected.length>canonical(solve(model).plans.map(plan=>objectives.map((obj,i)=>plan.steps.reduce((value,id)=>{
   const next=obj.contributions.get(id)??0;
   return i===1?Math.max(value,next):value+next;
  },0)))).length)strictlyMore++;
  checked++;
 }
 assert.equal(checked,4096);
 assert.ok(strictlyMore>0);
});

test('Pareto 截斷保留已驗證方案並標示前緣未窮盡',()=>{
 const actions=Array.from({length:6},(_,i)=>({id:String(i),needs:[0],spend:[0],produce:[1],requires:[],repairCost:i}));
 const model={initial:[0],goal:[1],depth:2,facts:{},actions,singleUse:true};
 const costs=i=>new Map(actions.map((a,index)=>[a.id,i(index)]));
 const result=solve(model,4,[{name:'a',combine:'sum',contributions:costs(i=>i)},{name:'b',combine:'max',contributions:costs(i=>6-i)}]);
 assert.equal(result.status,'feasible');
 assert.equal(result.frontier.complete,false);
 assert.equal(result.plans.length,3);
});

test('全部三條件單調模型的 MUS 與 MCS 和集合窮舉一致',()=>{
 const labels=[0,1,2];
 const subsets=Array.from({length:8},(_,mask)=>labels.filter(label=>Boolean(mask&(1<<label))));
 const subset=(a,b)=>a.every(item=>b.includes(item));
 for(let family=0;family<256;family++){
  const patterns=subsets.filter((_,i)=>Boolean(family&(1<<i)));
  const trueOnes=subsets.filter(tried=>patterns.some(pattern=>subset(pattern,tried)));
  const minimal=trueOnes.filter(tried=>!trueOnes.some(other=>other.length<tried.length&&subset(other,tried)));
  const matches=tried=>patterns.some(pattern=>subset(pattern,tried));
  const conflict=minimalConflict(labels,tried=>matches(tried)?'infeasible':'feasible');
  if(minimal.length){
   assert.equal(conflict.status,'proved');
   assert.ok(canonical(minimal).includes(JSON.stringify(conflict.conflict)),String(family));
  }else assert.equal(conflict.status,'feasible');
  const repair=minimalRepairs(labels,tried=>matches(tried)?'feasible':'infeasible',8);
  assert.equal(repair.complete,true);
  assert.deepEqual(canonical(repair.repairs),canonical(minimal),String(family));
 }
});

const group=['owner','porter','coordinator'];
const supply=(id,owner,type,amount)=>({id,owner,type,unit:'piece',amount,reserve:0,divisible:true,willingness:'yes',repairCost:0});
const need=(id,owner,type,amount)=>({id,owner,type,unit:'piece',amount});
test('交換標籤要求同類型且獲授權的回路，涵蓋兩方與三方',()=>{
 const graph={members:group,depth:5,availability:[],reservations:[],recipes:[],
  supplies:[supply('kit','owner','kit',1),supply('press','porter','press',1),supply('card','coordinator','card',1)],
  needs:[need('get-kit','porter','kit',1),need('get-press','coordinator','press',1),need('get-card','owner','card',1)]};
 const assertTags=(request,count)=>{
  const result=buildCooperationCandidates(request);
  assert.equal(result.status,'ready');
  assert.equal(Object.values(result.candidates).filter(tags=>tags.includes('SWAP')).length,count);
 };
 assertTags(graph,3);
 assertTags({...graph,canTransfer:(s,n)=>s.id!=='card'||n.id!=='get-card'},0);
 assertTags({...graph,needs:[...graph.needs.slice(0,1),need('get-press','owner','press',1)]},2);
 assertTags({...graph,supplies:[...graph.supplies.slice(0,2),{...graph.supplies[2],unit:'box'}]},0);
});

test('逐項變更供應、收回同意及排程，快取與完整重建逐步一致',()=>{
 const dependencies=new CandidateDependencies();
 const initial={members:group,depth:6,recipes:[],supplies:[supply('kits','porter','kit',3),supply('passes','coordinator','pass',1)],
  needs:[need('needed-kit','owner','kit',2),need('needed-pass','owner','pass',1)],reservationOperator:verifiedReservationOperator,
  availability:[{owner:'porter',windows:[[20,25]],skills:['setup'],willingness:'yes'}],
  reservations:[{id:'stage',kind:'task',owner:'owner',skill:'setup',window:[21,25],duration:2}]};
 const base=buildCooperationCandidates(initial,dependencies);
 assert.equal(base.status,'ready');
 for(let revision=0;revision<192;revision++){
  const changed={...initial,supplies:[{...initial.supplies[0],reserve:revision%3,willingness:revision%7?'yes':'no'},initial.supplies[1]],
   availability:[{...initial.availability[0],windows:[[20+revision%4,25]]}],
   canTransfer:(s,n)=>s.id!=='kits'||n.id!=='needed-kit'||revision%11!==0};
  const cached=buildCooperationCandidates(changed,dependencies);
  assert.deepEqual(cached,buildCooperationCandidates(changed),String(revision));
  if(!revision)assert.equal(cached.model.offers.some(offer=>offer.kind==='transfer'&&offer.legs.some(leg=>leg.from==='kits')),false);
 }
 assert.ok(dependencies.reused>=192);
 assert.ok(dependencies.rebuilt>3);
});

test('CEGIS 尋找反例，檢查 2700 個未參與合成的排程邊界',()=>{
 const training=[
  {window:[0,4],duration:2,calendars:[[[0,4]]]},
  {window:[0,10],duration:2,calendars:[[[0,2],[8,10]],[[0,10]]]},
  {window:[0,4],duration:2,calendars:[[[1,3]],[[1,3]]]},
 ];
 const heldOut=[];
 for(let offset=15;offset<45;offset++)for(let size=4;size<10;size++)for(let delta=0;delta<5;delta++)for(let duration=1;duration<=3;duration++){
  heldOut.push({window:[offset,offset+size],duration,calendars:[[[offset,offset+2],[offset+3,offset+8]],
   [[offset+delta,offset+delta+3]],[[offset,offset+size]]]});
 }
 assert.equal(heldOut.length,2700);
 const result=synthesizeReservationOperator(training,heldOut,3000);
 assert.equal(result.status,'needs-review');
 assert.deepEqual(result.rule,verifiedReservationOperator);
 assert.equal(result.counterexamples.length,7);
 for(const row of heldOut)assert.deepEqual([...reservationStarts(result.rule,row.window,row.duration,row.calendars)],reservationOracle(row));
 assert.equal(synthesizeReservationOperator(training,heldOut,3).status,'unknown');
 assert.equal(synthesizeReservationOperator([training[0]],heldOut,3000).status,'held-out-failed');
});

const scope={groupId:'local',roundId:'plan',revision:0,now:60_000,deadline:1_200_000};
const empty={kind:'composition',supplies:[],needs:[],time:null};
const policy={maxQuestions:4,questionCost:1,minRemainingMinutes:0};
test('主動喬必須跨兩人取得互補資源與時段，等待和拒絕分支皆無預設承諾',()=>{
 const goal={kind:'composition',items:[{label:'戶外急救箱',count:1,equivalentTo:null}],
  tasks:[{label:'溪岸點交',start:6,end:8,duration:2}]};
 const delayed=scope.now+1000;
 const porter={...empty,inquiry:{kind:'resource',item:0,count:2}};
 const coordinator={...empty,inquiry:{kind:'task',task:0,start:6,end:8,notBefore:delayed}};
 const inputs=[['porter',porter],['coordinator',coordinator]];
 assert.equal(solveComposition(goal,inputs,'owner',group,scope).status,'bounded-infeasible');
 const first=planCompositionInquiry(goal,inputs,'owner',group,scope,policy,0,new Set());
 assert.equal(first.kind,'ask');
 assert.equal(first.question.actor,'porter');
 assert.deepEqual(first.upper,{regret:0,cost:2});
 for(const amount of [1,2]){
  const provision=applyCompositionAnswer(porter,amount);
  assert.equal(solveComposition(goal,[['porter',provision],['coordinator',coordinator]],'owner',group,scope).status,'bounded-infeasible');
  const pair=[['porter',provision],['coordinator',coordinator]];
  const next=planCompositionInquiry(goal,pair,'owner',group,scope,policy,1,new Set());
  assert.equal(next.kind,'wait');
  assert.equal(next.until,delayed);
  const asking=planCompositionInquiry(goal,pair,'owner',group,{...scope,now:delayed},policy,1,new Set());
  assert.equal(asking.kind,'ask');
  assert.equal(asking.question.actor,'coordinator');
  const final=solveComposition(goal,[['porter',provision],['coordinator',applyCompositionAnswer(coordinator,true)]],'owner',group,scope);
  assert.equal(final.status,'feasible');
  assert.equal(final.plan.steps.length,2);
 }
 const lateInputs=[['porter',{...porter,inquiry:{...porter.inquiry,notBefore:6*60_000+1}}],
  ['coordinator',{...coordinator,inquiry:{...coordinator.inquiry,notBefore:scope.now}}]];
 assert.equal(planCompositionInquiry(goal,lateInputs,'owner',group,scope,policy,0,new Set()).kind,'stop');
 assert.equal(planCompositionInquiry(goal,inputs,'owner',group,scope,policy,0,new Set(['porter'])).kind,'stop');
 assert.equal(planCompositionInquiry(goal,inputs,'owner',group,scope,{...policy,maxQuestions:1},0,new Set()).kind,'stop');
 assert.equal(planCompositionInquiry(goal,inputs,'owner',group,{...scope,now:9*60_000},policy,0,new Set()).kind,'stop');
});
