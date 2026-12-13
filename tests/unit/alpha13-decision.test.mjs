import assert from 'node:assert/strict';
import test from 'node:test';
import {optimizeDecision} from '../../packages/cooperation-intelligence/adaptive-policy.ts';
import {minimalConflict,minimalRepairs} from '../../packages/cooperation-intelligence/gap.ts';
import {compileResourceIdea} from '../../packages/cooperation-intelligence/promise-semantics.ts';
import {solveRound} from '../../packages/cooperation-intelligence/round-core.ts';
import {solveComposition} from '../../packages/social-function-runtime/cooperation-composition.ts';

const q=(id, answers=['yes','no'], terms={})=>({id,actor:id,cost:1,availableAt:0,answers,...terms});
const need=(question,...accepts)=>({question,accepts});
const outcome=(rank,...requirements)=>({rank,requirements});
const model=(questions,outcomes,terms={})=>({questions,outcomes,now:0,deadline:10,turns:5,costLimit:6,...terms});

function oracle(input){
 const order=(a,b)=>a[0]-b[0]||a[1]-b[1];
 const bottom=Math.max(0,...input.outcomes.map(result=>result.rank))+1;
 const worlds=input.questions.reduce((previous,question)=>previous.flatMap(world=>
  question.answers.map(answer=>({...world,[question.id]:answer}))),[{}]);
 const holds=(result,world)=>result.requirements.every(req=>req.accepts.includes(world[req.question]));
 const ranks=input.outcomes.map(result=>({rank:result.rank,worlds:new Set(worlds.filter(world=>holds(result,world)))}));
 function tree(branch,time,remaining,turns,cost){
  const safe=Math.min(bottom,...ranks.filter(rank=>branch.every(world=>rank.worlds.has(world))).map(r=>r.rank));
  let best=[Math.max(...branch.map(world=>safe-Math.min(bottom,...ranks.filter(r=>r.worlds.has(world)).map(r=>r.rank)))),0];
  if(!turns||!best[0])return best;
  for(const question of remaining){
   if(question.cost>cost)continue;
   const start=Math.max(time,question.availableAt);
   const end=start+(question.duration??0);
   if(end>=Math.min(input.deadline,question.availableUntil??input.deadline))continue;
   const wait=start===time?0:(input.waitCost??0);
   if(question.cost+wait>cost)continue;
   const next=remaining.filter(candidate=>candidate!==question);
   const scores=question.answers.map(answer=>{
    const children=branch.filter(world=>world[question.id]===answer);
    const [regret,total]=tree(children,end,next,turns-1,cost-question.cost-wait);
    return [regret,total+question.cost+wait];
   });
   const worst=scores.sort(order).at(-1);
   if(order(worst,best)<0)best=worst;
  }
  return best;
 }
 return tree(worlds,input.now,input.questions,input.turns,input.costLimit);
}

test('三值與多輪決策和獨立全樹逐世界枚舉一致',()=>{
 const items=[q('driver',['free','paid','no']),q('time',['morning','noon','no'],{availableAt:2}),q('fund',['low','high'],{cost:2})];
 const options=[
  outcome(0,need('driver','free'),need('time','morning','noon')),
  outcome(1,need('driver','paid'),need('fund','high')),
  outcome(2,need('time','noon')),
  outcome(3),
 ];
 let verified=0;
 for(let mask=1;mask<16;mask++)for(let turns=1;turns<=3;turns++)for(let costLimit=1;costLimit<=5;costLimit++){
  const input=model(items,options.filter((_,index)=>mask&(1<<index)),{turns,costLimit});
  const got=optimizeDecision(input);
  assert.deepEqual([got.upper.regret,got.upper.cost],oracle(input),JSON.stringify(input));
  assert.deepEqual(got.lower,got.upper);
  assert.deepEqual(got.noResponse,{action:'stop',costLimit});
  verified++;
 }
 assert.equal(verified,225);
});

test('等待成本、時窗與超限保證',()=>{
 const input=model([q('tomorrow',['yes','no'],{availableAt:4,availableUntil:6,duration:1})],
  [outcome(0,need('tomorrow','yes'))],{waitCost:2});
 const waiting=optimizeDecision(input);
 assert.equal(waiting.kind,'wait');
 assert.equal(waiting.until,4);
 assert.deepEqual(waiting.upper,{regret:0,cost:3});
 assert.equal(optimizeDecision({...input,costLimit:2}).kind,'stop');
 const questions=Array.from({length:40},(_,id)=>q(String(id)));
 const partial=optimizeDecision(model(questions,questions.map(({id})=>outcome(0,need(id,'yes'))),{turns:40,costLimit:40,workLimit:2}));
 assert.equal(partial.work,2);
 assert.equal(partial.exact,false);
 assert.equal(partial.lower.regret,0);
 assert.equal(partial.upper.regret,1);
});

test('衝突必須逐項移除可解，未證明的修復不列入最小集合',()=>{
 const evaluate=items=>items.includes('time')&&items.includes('capacity')?'infeasible':'feasible';
 assert.deepEqual(minimalConflict(['time','capacity','preference'],evaluate),
  {status:'proved',checks:4,conflict:['time','capacity']});
 assert.equal(minimalConflict(['time','capacity'],items=>items.length===2?'infeasible':'unknown').status,'unknown');
 assert.deepEqual(minimalRepairs(['other','seat','time','vehicle'],items=>
  items.includes('vehicle')||items.includes('seat')&&items.includes('time')?'feasible':'infeasible',32).repairs,
  [['vehicle'],['seat','time']]);
 assert.deepEqual(minimalRepairs(['a','b'],items=>
  items.join('')==='a'?'unknown':items.length===2?'feasible':'infeasible',8).repairs,[]);
});

test('中文量詞與資源名稱以同一文法處理，歧義保留手動輸入',()=>{
 for(const [phrase,name,amount] of [
  ['需要6個座位','座位',6],['我們共同需要至少６份「工具」。','工具',6],['一共需要2本日文書','日文書',2],
 ]){
  const result=compileResourceIdea(phrase);
  assert.deepEqual(result.goal,{kind:'resource',name,amount});
  assert.equal(phrase.slice(...result.span),name);
 }
 for(const phrase of ['不需要6個座位','如果下雨需要6個座位','需要6個座位或者2張票'])
  assert.equal(compileResourceIdea(phrase).status,'unsupported');
});

test('不等額分攤與獨立整數枚舉一致，舊等額方案維持原規則',()=>{
 const members=['a','b','c'].map(id=>({id,roles:[]}));
 const base={kind:'activity',groupId:'g',roundId:'r',revision:0,now:0,deadline:1000,members};
 for(let a=0;a<=4;a++)for(let b=0;b<=4;b++)for(let c=0;c<=4;c++)for(let total=0;total<=12;total++){
  const config={totalCost:total,minParticipants:3,maxParticipants:3,costPolicy:'within_caps'};
  const conditions=Object.fromEntries([a,b,c].map((maxCost,index)=>[members[index].id,{intent:'conditional',maxCost}]));
  const result=solveRound({...base,config,conditions});
  let minimum=Infinity;
  for(let x=0;x<=a;x++)for(let y=0;y<=b;y++)for(let z=0;z<=c;z++){
   if(x+y+z===total)minimum=Math.min(minimum,Math.max(x,y,z));
  }
  if(minimum===Infinity)assert.equal(result.status,'bounded-infeasible');
  else {
   assert.equal(result.status,'feasible');
   const {costs}=result.solution;
   assert.equal(costs.a+costs.b+costs.c,total);
   assert.ok(costs.a<=a&&costs.b<=b&&costs.c<=c);
   assert.equal(Math.max(...Object.values(costs)),minimum);
  }
 }
});

test('實際交接同時滿足共同門檻與個人需求，數量守恆',()=>{
 const members=['owner','recipient','supplier'];
 const goal={kind:'composition',items:[{label:'座位',count:2,equivalentTo:null}],tasks:[]};
 const scope={groupId:'group',roundId:'round',revision:0,now:0,deadline:10_000};
 const offer=count=>({kind:'composition',needs:[],time:null,supplies:[{item:0,count,reserve:0,divisible:true,acceptEquivalent:false}]});
 const request={kind:'composition',needs:[{item:0,count:2,acceptReplacement:false}],time:null,supplies:[]};
 const solve=count=>solveComposition(goal,[['supplier',offer(count)],['recipient',request]],'owner',members,scope);
 assert.deepEqual(solve(2).plan.steps,[{kind:'transfer',from:'supplier',to:'recipient',item:'座位',amount:2}]);
 assert.equal(solve(1).status,'bounded-infeasible');
});
