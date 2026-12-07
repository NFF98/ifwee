import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewCandidate,loadApprovedRegistry,planProduction,prepareInstance,createApprovedInstance,compileExperience,graphCommandFromAction,chooseQuestion} from '../../packages/batch-factory/card-factory.ts';
import {executeGraph,readGraphProjection} from '../../packages/social-function-runtime/graph.ts';
import {parseSurface,resolveAction} from '../../packages/a2ui-adapter/surface.ts';
const specs=JSON.parse(readFileSync(new URL('../../fixtures/graph-v02/specs.json',import.meta.url),'utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),g=id(3),i=id(4),other=id(5);
const ctx=(actor=a,extra={})=>({actor,groupId:g,members:[a,b],groupApprovers:[a],now:10,...extra});
const draft=(extra={})=>({schemaVersion:'0.2',metricKey:'walk_distance',unit:'km',required:['progress','ranking','total'],forbidden:[],slots:{target:100},deadline:100,unresolved:[],...extra});
const envelope=(spec=specs.mixed,metricKey='walk_distance')=>({metricKey,spec});
const approved=async(spec=specs.mixed,metricKey='walk_distance')=>{const review=await reviewCandidate(envelope(spec,metricKey));return {candidate:review.candidate,approval:{hash:review.hash,reviewerId:a,approvedAt:1,scope:'global'}}};
const registry=async(...records)=>loadApprovedRegistry(records,{reviewers:[a],now:10});
test('independent graph execution review never publishes and rejects unsafe, malformed candidates',async()=>{
 const r=await reviewCandidate(envelope());assert.equal(r.status,'needs_review');assert.match(r.hash,/^[a-f0-9]{64}$/);assert.ok(r.checks.length>=5);
 const t=structuredClone(specs.mixed);t.title='https://evil.invalid';await assert.rejects(()=>reviewCandidate(envelope(t)));
 const bad=structuredClone(specs.mixed);bad.graph[0].op='eval';await assert.rejects(()=>reviewCandidate(envelope(bad)));
});
test('immutable approvals, reviewer allowlist, altered spec and revoked approvals',async()=>{
 const rec=await approved();assert.equal((await registry(rec)).length,1);
 const changed=structuredClone(rec);changed.candidate.spec.title='tampered';
 await assert.rejects(()=>registry(changed));await assert.rejects(()=>registry({...rec,approval:{...rec.approval,reviewerId:b}}));
 await assert.rejects(()=>registry({...rec,approval:{...rec.approval,revoked:true}}));
});
test('RRF only ranks exact typed capability matches; no lexical override or unsupported rule',async()=>{
 const rec=await approved(),wrong=await approved(specs.mixed,'cycle_distance'),rank=await approved(specs.ranking);
 const lib=await registry(rec,wrong,rank);const p=planProduction(draft(),lib,[],ctx());assert.equal(p.status,'ready_for_review');assert.equal(p.hash,rec.approval.hash);
 assert.equal(planProduction(draft({forbidden:['ranking']}),lib,[],ctx()).status,'clarify');
 assert.equal(planProduction(draft({metricKey:'unknown_metric'}),lib,[],ctx()).status,'needs_batch');
 assert.equal(planProduction(draft({unit:'yen'}),lib,[],ctx()).status,'needs_batch');
 assert.equal(planProduction(draft({unresolved:['計算基準']}),lib,[],ctx()).status,'clarify');
});
test('scope and freshness guarded CBR prefill, date never reused, invalid explicit value cannot be replaced',async()=>{
 const rec=await approved(),lib=await registry(rec);
 const mem={hash:rec.approval.hash,slotId:'target',value:150,scope:'group',groupId:g,approvedBy:a,consented:true,expiresAt:80};
 const d=draft({slots:{},deadline:null});
 const p=planProduction(d,lib,[mem],ctx());assert.equal(p.status,'clarify');assert.deepEqual(p.values,{target:150});assert.deepEqual(p.questions.map(q=>q.id),['deadline']);
 for(const m of [{...mem,groupId:other},{...mem,expiresAt:9},{...mem,consented:false},{...mem,approvedBy:other},{...mem,value:0}]){
  const x=planProduction(d,lib,[m],ctx());assert.equal(x.values.target,undefined);assert.ok(x.questions.some(q=>q.id==='target'));
 }
 assert.equal(planProduction(draft({slots:{target:0}}),lib,[mem],ctx()).status,'clarify');
});
test('finite minimax question selection and conflict handling',async()=>{
 const q=chooseQuestion(['a','b','c','d'],[{id:'balanced',answers:[['a','b'],['c','d']],cost:1},{id:'weak',answers:[['a'],['b','c','d']],cost:1}]);assert.equal(q.id,'balanced');
 assert.equal(chooseQuestion(['a','b'],[{id:'invalid',answers:[['a'],['a']],cost:0}]),null);
 const rec=await approved(),lib=await registry(rec);
 const m={hash:rec.approval.hash,slotId:'target',value:100,scope:'group',groupId:g,approvedBy:a,consented:true,expiresAt:80};
 const p=planProduction(draft({slots:{}}),lib,[m,{...m,value:200}],ctx());assert.equal(p.status,'clarify');assert.ok(p.questions.some(q=>q.id==='target'));
});
test('review binding, no automatic commitment; real graph execution -> plan -> A2UI -> guarded action',async()=>{
 const rec=await approved(),lib=await registry(rec);
 const plan=planProduction(draft(),lib,[],ctx());assert.equal(plan.status,'ready_for_review');
 const preview=await prepareInstance(plan,lib,ctx());assert.equal(preview.status,'needs_instance_review');
 const meta={id:i,groupId:g,deadline:100};
 await assert.rejects(()=>createApprovedInstance(preview,{hash:'bad',actor:a,confirmed:true},meta,lib,ctx()));
 await assert.rejects(()=>createApprovedInstance(preview,{hash:preview.hash,actor:b,confirmed:true},meta,lib,ctx()));
 let s=await createApprovedInstance(preview,{hash:preview.hash,actor:a,confirmed:true},meta,lib,ctx());
 assert.equal(s.participants.length,0);
 const show=(actor=a,width=390,mode='expanded')=>compileExperience(i,readGraphProjection(s,ctx(actor)),{viewerId:actor,width,fontScale:1,mode});
 const click=(actor,expectedEvent,value,n)=>{
  const v=show(actor);assert.equal(v.status,'pass');const parsed=parseSurface(v.wire,'graph');
  const button=[...parsed.components.values()].find(x=>x.component==='Button');assert.ok(button);assert.equal(button.action.name,expectedEvent);
  const action=resolveAction(button.action,{...parsed.model,'/graphDraft/value':String(value??'')});
  const command=graphCommandFromAction({instanceId:i,expectedRevision:s.revision,operationId:id(n)},action);
  const x=executeGraph(s,command,ctx(actor));assert.equal(x.ok,true);s=x.state;
 };
 click(a,'join',null,20);click(b,'join',null,21);click(a,'append_own',60,22);click(b,'append_own',45,23);
 const v=show();assert.equal(v.status,'pass');assert.ok(v.report.candidates.length>=2);assert.ok(v.report.hardGates.every(x=>x.pass));
 assert.ok(v.plan.results.some(x=>x.semantic==='progress'));
 assert.deepEqual(readGraphProjection(s,ctx()).results.find(x=>x.semantic==='progress').value,{current:105,target:100,met:true});
 const p=readGraphProjection(s,ctx(a,{now:100}));const done=compileExperience(i,p,{viewerId:a,width:320,fontScale:2,mode:'expanded'});
 assert.equal(done.status,'pass');assert.equal([...parseSurface(done.wire,'graph').components.values()].filter(x=>x.component==='Button').length,0);
 assert.throws(()=>graphCommandFromAction({instanceId:i,operationId:id(24),expectedRevision:s.revision},{name:'append_own',context:{value:'3',actor:b}}));
});
test('factory rejects incompatible semantic projection, never hides mandatory result for aesthetic score',async()=>{
 const s=await (async()=>{const rec=await approved(),lib=await registry(rec);const p=await prepareInstance(planProduction(draft(),lib,[],ctx()),lib,ctx());return createApprovedInstance(p,{hash:p.hash,actor:a,confirmed:true},{id:i,groupId:g,deadline:100},lib,ctx())})();
 const p=readGraphProjection(s,ctx());const bad=structuredClone(p);bad.results[0].value={current:5,target:0,met:true};
 assert.equal(compileExperience(i,bad,{viewerId:a,width:390,fontScale:1,mode:'expanded'}).status,'reject');
 const v=compileExperience(i,p,{viewerId:a,width:320,fontScale:2,mode:'inline'});assert.equal(v.status,'pass');assert.equal(v.plan.results.length,p.results.length);
 assert.throws(()=>parseSurface(v.wire)); // legacy profile must reject graph events
});
