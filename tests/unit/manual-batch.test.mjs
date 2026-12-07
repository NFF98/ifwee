import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewCandidate,loadApprovedRegistry,planProduction,prepareInstance,createApprovedInstance,compileExperience} from '../../packages/batch-factory/card-factory.ts';
import {executeGraph,readGraphProjection} from '../../packages/social-function-runtime/graph.ts';
const raw=JSON.parse(readFileSync(new URL('../../fixtures/factory-holdout/manual-batch.raw.json',import.meta.url),'utf8'));
test('manual model candidate, unseen graph label/slot, three actors and two outputs, no core changes',async()=>{
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const [a,b,c,g,i]=[1,2,3,4,5].map(id);
 const ctx=(actor=a)=>({actor,groupId:g,members:[a,b,c],now:10});
 const r=await reviewCandidate(raw);assert.equal(r.status,'needs_review');
 const lib=await loadApprovedRegistry([{candidate:r.candidate,approval:{hash:r.hash,reviewerId:a,approvedAt:1,scope:'global'}}],{reviewers:[a],now:10});
 const p=planProduction({schemaVersion:'0.2',metricKey:'reading_pages_weekend',unit:'count',required:['progress','ranking'],forbidden:['total'],slots:{page_goal:240},deadline:100,unresolved:[]},lib,[],ctx());
 assert.equal(p.status,'ready_for_review');
 const v=await prepareInstance(p,lib,ctx());
 let s=await createApprovedInstance(v,{hash:v.hash,actor:a,confirmed:true},{id:i,groupId:g,deadline:100},lib,ctx());
 let n=20;
 for(const [actor,value] of [[a,80],[b,100],[c,60]])for(const [event,payload] of [['join',{}],['append_own',{value}]]){
  const res=executeGraph(s,{instanceId:i,expectedRevision:s.revision,operationId:id(n++),event,payload},ctx(actor));assert.equal(res.ok,true);s=res.state;
 }
 const projection=readGraphProjection(s,ctx());
 assert.deepEqual(projection.results.map(x=>x.semantic),['progress','ranking']);
 assert.deepEqual(projection.results[0].value,{current:240,target:240,met:true});
 assert.deepEqual(projection.results[1].value.map(x=>[x.value,x.rank]),[[100,1],[80,2],[60,3]]);
 assert.deepEqual(projection.allowedActions,['append_own']);
 assert.equal(compileExperience(i,projection,{viewerId:a,width:390,fontScale:1,mode:'expanded'}).status,'pass');
});
