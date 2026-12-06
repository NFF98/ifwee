import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateGraphSpec,createGraphInstance,executeGraph,readGraphProjection} from '../../packages/social-function-runtime/graph.ts';
const specs=JSON.parse(readFileSync(new URL('../../fixtures/graph-v02/specs.json',import.meta.url),'utf8'));
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',g='00000000-0000-4000-8000-000000000003',i='00000000-0000-4000-8000-000000000004',other='00000000-0000-4000-8000-000000000005';
const ctx=(actor=a,extra={})=>({actor,groupId:g,members:[a,b],now:10,revoked:false,...extra});
const op=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const cmd=(state,n,event,payload={})=>({instanceId:i,operationId:op(n),expectedRevision:state.revision,event,payload});
const make=(spec=specs.mixed,slots={target:100})=>createGraphInstance(spec,slots,{id:i,groupId:g,deadline:100});
const run=(s,n,event,payload,c=ctx())=>{const x=executeGraph(s,cmd(s,n,event,payload),c);assert.equal(x.ok,true,JSON.stringify(x));return x.state;};
const joined=s=>run(run(s,1,'join',{},ctx(a)),2,'join',{},ctx(b));
const result=(s,c=ctx())=>readGraphProjection(s,c).results;
test('same interpreter executes three graph structures, no family key branching',()=>{
 for(const [name,spec] of Object.entries(specs)){
  let s=joined(make(spec,name==='ranking'?{}:{target:100}));
  s=run(s,3,'append_own',{value:60},ctx(a));s=run(s,4,'append_own',{value:45},ctx(b));
  const p=result(s);assert.equal(p.length,spec.results.length);
  if(name!=='ranking')assert.deepEqual(p.find(x=>x.id==='progress').value,{current:105,target:100,met:true});
  if(name!=='progress')assert.deepEqual(p.find(x=>x.id==='ranking').value,[{memberId:a,value:60,rank:1},{memberId:b,value:45,rank:2}]);
  if(name==='mixed')assert.equal(p.find(x=>x.id==='distance').value,105);
 }
});
test('new spec composition and parameter reuse without interpreter changes',()=>{
 const s=structuredClone(specs.mixed);s.templateKey='unseen_combination';s.results.reverse();
 let x=joined(make(s,{target:200}));x=run(x,3,'append_own',{value:105});
 assert.equal(result(x).find(v=>v.id==='progress').value.met,false);
 assert.equal(result(x)[0].id,'distance');
});
test('ties, zero, stable ordering and current actor task',()=>{
 let s=joined(make());assert.equal(readGraphProjection(s,ctx()).allowedActions.includes('append_own'),true);
 s=run(s,3,'append_own',{value:0});assert.deepEqual(result(s).find(v=>v.id==='ranking').value.map(x=>x.rank),[1,1]);
});
test('membership, join, deadline, revocation and payload cannot spoof actor',()=>{
 const s=make();assert.deepEqual(readGraphProjection(s,ctx()).allowedActions,['join']);
 for(const [c,command,code] of [
 [ctx(other),cmd(s,1,'join'),'FORBIDDEN'],[ctx(a,{groupId:other}),cmd(s,1,'join'),'FORBIDDEN'],
 [ctx(a,{now:100}),cmd(s,1,'join'),'EXPIRED'],[ctx(a,{revoked:true}),cmd(s,1,'join'),'REVOKED'],
 [ctx(),cmd(s,1,'append_own',{value:1}),'FORBIDDEN'],[ctx(),cmd(s,1,'join',{actor:b}),'INVALID_INPUT'],
 [ctx(),{...cmd(s,1,'join'),actor:b},'INVALID_INPUT']]){
  const x=executeGraph(s,command,c);assert.equal(x.ok,false);assert.equal(x.code,code);assert.equal(s.revision,0);
 }
 assert.throws(()=>readGraphProjection(s,ctx(other)),/FORBIDDEN/);
});
test('replay same operation, conflicting payload and CAS rejection, no mutation',()=>{
 let s=joined(make());const command=cmd(s,3,'append_own',{value:7});const x=executeGraph(s,command,ctx());assert.equal(x.ok,true);assert.equal(s.entries.length,0);
 const again=executeGraph(x.state,command,ctx());assert.equal(again.ok,true);assert.equal(again.replayed,true);assert.equal(again.state.entries.length,1);
 assert.equal(executeGraph(x.state,{...command,payload:{value:8}},ctx()).code,'OPERATION_CONFLICT');
 assert.equal(executeGraph(x.state,{...command,operationId:op(4)},ctx()).code,'REVISION_CONFLICT');
});
test('validator rejects unknown ops, wrong type, forward/cyclic reference, duplicate ids, unit mismatch, unknown properties and invalid range',()=>{
 const mutations=[
 s=>s.graph[0].op='eval',s=>s.graph[2].from='order',s=>s.graph[2].from='members',
 s=>s.graph[1].id='total',s=>s.slots[0].unit='yen',s=>s.slots[0].min=100001,
 s=>s.results[0].from='members',s=>s.results[1].id='progress',s=>s.ui='<script>',
 s=>s.interaction.event='pay',s=>s.graph.push({...s.graph[0],id:'dead'})];
 for(const change of mutations){const t=structuredClone(specs.mixed);change(t);assert.throws(()=>validateGraphSpec(t));}
 assert.throws(()=>make(specs.mixed,{target:0}));assert.throws(()=>make(specs.mixed,{target:100,evil:1}));
});
test('entry limits, integer bounds, removed member not projected',()=>{
 let s=joined(make());
 for(const value of [-1,1.5,1001,NaN])assert.equal(executeGraph(s,cmd(s,3,'append_own',{value}),ctx()).code,'INVALID_INPUT');
 s=run(s,3,'append_own',{value:4},ctx(b));
 assert.equal(result(s,ctx(a,{members:[a]})).find(x=>x.id==='distance').value,0);
 // trusted state near cap (not a public input)
 s={...s,entries:Array.from({length:1000},()=>({actor:a,value:1}))};
 assert.equal(executeGraph(s,cmd(s,4,'append_own',{value:1}),ctx()).code,'LIMIT_EXCEEDED');
});
