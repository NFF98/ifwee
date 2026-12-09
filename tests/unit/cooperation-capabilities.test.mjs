import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCooperationCandidates,capabilityRegistry} from '../../packages/cooperation-intelligence/capabilities.ts';
import {solveRound} from '../../packages/cooperation-intelligence/round-core.ts';

const members=['a','b','c','d','e','f'];
const supply=(id,owner,amount,extra={})=>({id,owner,amount,reserve:0,divisible:true,willingness:'yes',repairCost:0,type:'seats',unit:'seat',...extra});
const need=(id,owner,amount,extra={})=>({id,owner,amount,type:'seats',unit:'seat',...extra});
const available=(owner,windows,skills=[])=>({owner,windows,skills,willingness:'yes'});
const task=(id,owner,skill,window)=>({id,owner,kind:'task',skill,window,duration:2});
const base={members,depth:12,supplies:[],needs:[],availability:[],reservations:[],recipes:[]};
const run=(patch)=>{
 const built=buildCooperationCandidates({...base,...patch});
 assert.equal(built.status,'ready');
 const result=solveRound({kind:'multi-step',roundId:'r',groupId:'g',revision:0,now:1,deadline:2,
  reviewed:built.reviewed,model:{...built.model,members}});
 return {built,result};
};
const tags=({built,result})=>new Set(result.plans[0].steps.flatMap(id=>built.candidates[id]));
const expectStatus=(patch,status)=>assert.equal(run(patch).result.status,status);

test('C01／C03／C04：共享資格、可拆分與合併保留守恆',()=>{
 const pair=[supply('car-a','a',3),supply('car-b','b',3)];
 const team={supplies:pair,needs:[need('seats-total','c',6)]};
 assert.deepEqual(tags(run(team)),new Set(['SHARE','SPLIT','MERGE']));
 expectStatus({...team,supplies:[pair[0],{...pair[1],willingness:'no'}]},'bounded-infeasible');
 expectStatus({...team,supplies:[pair[0],{...pair[1],willingness:'unknown'}]},'conditional');
 const distribution={supplies:[supply('stock','a',6)],needs:[need('small','b',2),need('large','c',4)]};
 assert.ok(tags(run(distribution)).has('SPLIT'));
 expectStatus({...distribution,supplies:[supply('stock','a',5)]},'bounded-infeasible');
 expectStatus({...distribution,supplies:[supply('stock','a',6,{divisible:false})]},'bounded-infeasible');
 const pool={supplies:[supply('a-stock','a',4),supply('b-stock','b',6)],needs:[need('pool','c',10)]};
 assert.ok(tags(run(pool)).has('MERGE'));
 expectStatus({...pool,supplies:[pool.supplies[0],{...pool.supplies[1],unit:'kg'}]},'bounded-infeasible');
});

test('C02：由供需產生三方交換，沒有任何成員代為同意',()=>{
 const supplies=[
  supply('camera','a',1,{type:'camera',unit:'piece',divisible:false}),
  supply('jacket','b',1,{type:'jacket',unit:'piece',divisible:false}),
  supply('tablet','c',1,{type:'tablet',unit:'piece',divisible:false}),
 ];
 const needs=supplies.map((s,i)=>need('target-'+i,members[(i+1)%3],1,{type:s.type,unit:s.unit}));
 const result=run({supplies,needs});
 assert.ok(tags(result).has('SWAP'));
 assert.deepEqual(result.result.plans[0].participants,['a','b','c']);
 expectStatus({supplies:[supplies[0],supplies[1],{...supplies[2],willingness:'no'}],needs},'bounded-infeasible');
});

test('C05：替代依審核配方及明示代價',()=>{
 const supplies=[supply('spare','a',1,{type:'spare',unit:'item',repairCost:7})];
 const needs=[need('target','b',1,{type:'original',unit:'item'})];
 const recipes=[{id:'reviewed-spare',inputs:[{type:'spare',unit:'item',amount:1}],outputs:[{type:'original',unit:'item',amount:1}]}];
 const result=run({supplies,needs,recipes});
 assert.ok(tags(result).has('SUBSTITUTE'));
 assert.equal(result.result.plans[0].repairCost,7);
 expectStatus({supplies,needs},'bounded-infeasible');
 expectStatus({supplies:[{...supplies[0],reserve:1}],needs,recipes},'bounded-infeasible');
});

test('C06／C07：共同改期不重疊，改期與分工依有效時段、技能與本人意願',()=>{
 const availability=[available('a',[[10,16]],['record']),available('b',[[10,12],[14,16]])];
 const joint={id:'meeting',owner:'a',kind:'meeting',people:['a','b'],window:[10,16],duration:2};
 const work=task('record','b','record',[10,12]);
 const result=run({availability,reservations:[joint,work]});
 assert.deepEqual(tags(result),new Set(['DELEGATE','RESCHEDULE']));
 const steps=result.result.plans[0].steps.map(id=>result.built.model.offers.find(o=>o.id===id));
 assert.ok(steps.find(step=>step.result==='meeting').slots.every(slot=>slot.start===14));
 expectStatus({availability:[availability[0],available('b',[[10,12]])],reservations:[joint,work]},'bounded-infeasible');
 expectStatus({availability:[available('a',[[10,16]],['other']),availability[1]],reservations:[joint,work]},'bounded-infeasible');
 expectStatus({availability:[{...availability[0],willingness:'no'},availability[1]],reservations:[work]},'bounded-infeasible');
});

test('C08：同一模型可組合共享、改期及分工，缺任一關鍵資源便不成立',()=>{
 const data={
  supplies:[supply('seats-a','a',2)],needs:[need('seats-goal','b',2)],
  availability:[available('a',[[1,7]],['setup']),available('b',[[3,5]])],
  reservations:[{id:'meeting',owner:'b',kind:'meeting',people:['a','b'],window:[3,5],duration:2},task('setup','b','setup',[1,3])],
 };
 const result=run(data);
 const types=tags(result);
 for(const capability of ['SHARE','RESCHEDULE','DELEGATE'])assert.ok(types.has(capability));
 assert.ok(result.result.plans[0].steps.length>=3);
 expectStatus({...data,depth:1},'bounded-infeasible');
 expectStatus({...data,supplies:[]},'bounded-infeasible');
 assert.equal(Object.keys(capabilityRegistry).length,7);
 assert.equal(buildCooperationCandidates({...base,supplies:[supply('bulk-a','a',1000),supply('bulk-b','b',1000)],
  needs:[need('large','c',1000)]}).status,'unknown');
});
