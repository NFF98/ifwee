import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewCandidate,loadApprovedRegistry,beginProduction,answerProduction,previewProduction,createApprovedInstance,compileExperience} from '../../packages/batch-factory/card-factory.ts';
import {readGraphProjection,createGraphInstance,executeGraph} from '../../packages/social-function-runtime/graph.ts';
import {parseSurface} from '../../packages/a2ui-adapter/surface.ts';
const spec=JSON.parse(readFileSync(new URL('../../fixtures/graph-v02/specs.json',import.meta.url),'utf8')).mixed;
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),a=id(1),b=id(2),g=id(3),i=id(4);
const ctx=(extra={})=>({actor:a,groupId:g,members:[a,b],groupApprovers:[a],now:10,...extra});
const draft=(extra={})=>({schemaVersion:'0.2',metricKey:'walk_distance',unit:'km',required:['progress','ranking','total'],forbidden:[],slots:{},deadline:null,unresolved:[],...extra});
async function lib(limits=[1000]){
 const records=[];
 for(const maxValue of limits){const s=structuredClone(spec);s.metric.maxValue=maxValue;s.title='健走共同挑戰';s.version=maxValue;
 const r=await reviewCandidate({metricKey:'walk_distance',spec:s});
 records.push({candidate:r.candidate,approval:{hash:r.hash,reviewerId:a,scope:'global',approvedAt:1}});}
 return loadApprovedRegistry(records,{reviewers:[a],now:10});
}
const response=(s,value)=>({revision:s.revision,challengeHash:s.hash,questionId:s.question.id,value});
test('real clarification round trip: rule witness, target, deadline, instance approval',async()=>{
 const library=await lib([100,500]);let s=await beginProduction(draft(),library,[],ctx());
 assert.equal(s.status,'clarify');assert.equal(s.question.kind,'rule');assert.equal(s.question.options.length,2);
 assert.ok(s.question.label.includes('101'));assert.ok(s.question.options.some(x=>x.label.includes('接受')));
 s=await answerProduction(s,response(s,'accept'),library,[],ctx());
 assert.equal(s.question.kind,'slot');
 s=await answerProduction(s,response(s,240),library,[],ctx());
 assert.equal(s.question.kind,'deadline');
 s=await answerProduction(s,response(s,100),library,[],ctx());
 assert.equal(s.status,'ready_for_review');assert.equal(s.question,null);
 const p=await previewProduction(s,library,[],ctx());assert.equal(p.values.target,240);assert.equal(p.summary.metric.maxValue,500);assert.equal(p.sources.target,'explicit');
 const x=await createApprovedInstance(p,{hash:p.hash,actor:a,confirmed:true},{id:i,groupId:g,deadline:100},library,ctx());assert.equal(x.participants.length,0);
 const altered=structuredClone(p);altered.summary.title='不一樣的規則';
 await assert.rejects(()=>createApprovedInstance(altered,{hash:p.hash,actor:a,confirmed:true},{id:i,groupId:g,deadline:100},library,ctx()));
});
test('stale challenge, forged choices, changed memory and cross actor fail closed',async()=>{
 const library=await lib([100,500]);const s=await beginProduction(draft(),library,[],ctx());
 await assert.rejects(()=>answerProduction(s,response(s,'fabricated'),library,[],ctx()));
 await assert.rejects(()=>answerProduction(s,response(s,'accept'),library,[],ctx({actor:b})));
 const next=await answerProduction(s,response(s,'accept'),library,[],ctx());
 await assert.rejects(()=>answerProduction(next,response(s,'accept'),library,[],ctx()));
 await assert.rejects(()=>answerProduction(s,response(s,'accept'),library.slice(0,1),[],ctx()));
 const one=await lib();const memory={hash:one[0].approval.hash,slotId:'target',scope:'group',groupId:g,value:100,consented:true,approvedBy:a,expiresAt:30};
 const d=await beginProduction(draft(),one,[memory],ctx());assert.equal(d.question.kind,'deadline');
 await assert.rejects(()=>answerProduction(d,response(d,100),one,[memory],ctx({now:31})));
 const ready=await beginProduction(draft({deadline:100}),one,[memory],ctx());
 const p=await previewProduction(ready,one,[memory],ctx());assert.equal(p.sources.target,'memory');
 await assert.rejects(()=>previewProduction(ready,one,[{...memory,revoked:true}],ctx()));
});
test('30 paired cases: memory reduces mandatory questions but cannot accept a deadline or commitment',async()=>{
 const library=await lib();let totalFirst=0,totalRepeat=0;
 for(let j=0;j<30;j++){
 const mem={hash:library[0].approval.hash,slotId:'target',scope:'group',groupId:g,value:100+j,consented:true,approvedBy:a,expiresAt:100};
 let first=await beginProduction(draft(),library,[],ctx()),repeat=await beginProduction(draft(),library,[mem],ctx());
 while(first.question){totalFirst++;first=await answerProduction(first,response(first,first.question.kind==='slot'?100+j:80),library,[],ctx());}
 while(repeat.question){totalRepeat++;assert.equal(repeat.question.kind,'deadline');repeat=await answerProduction(repeat,response(repeat,80),library,[mem],ctx());}
 assert.equal(first.status,'ready_for_review');assert.equal(repeat.status,'ready_for_review');
 assert.deepEqual(first.plan.values,repeat.plan.values);
 }
 assert.equal(totalFirst,60);assert.equal(totalRepeat,30);
});
test('semantic layout distinguishes inline detail, native progress visual, stable member IDs, no hidden actions',()=>{
 const members=Array.from({length:12},(_,n)=>id(n+1)),context={actor:members[11],groupId:g,members,now:1};
 let s=createGraphInstance(spec,{target:10},{id:i,groupId:g,deadline:100});
 let n=100;
 for(const actor of members){for(const [event,payload] of [['join',{}],['append_own',{value:actor===members[11]?1:20}]]){
 const res=executeGraph(s,{instanceId:i,operationId:id(n++),expectedRevision:s.revision,event,payload},{...context,actor});assert.equal(res.ok,true);s=res.state;
 }}
 const p=readGraphProjection(s,context),view={viewerId:context.actor,width:390,fontScale:1,mode:'inline'};
 const inline=compileExperience(i,p,view),expanded=compileExperience(i,p,{...view,mode:'expanded'});
 assert.equal(inline.status,'pass');assert.equal(expanded.status,'pass');
 assert.equal(inline.visuals.find(v=>v.kind==='progress').max,10);assert.equal(inline.visuals.find(v=>v.kind==='progress').value,221);
 const parsed=parseSurface(inline.wire,'graph');
 assert.ok([...parsed.components.keys()].some(k=>k.endsWith('-overflow')));
 assert.ok(![...parseSurface(expanded.wire,'graph').components.keys()].some(k=>k.endsWith('-overflow')));
 const own=[...parsed.components.values()].find(x=>x.component==='Text'&&x.text.includes('你 ·'));assert.ok(own);
 const after=executeGraph(s,{instanceId:i,operationId:id(n++),expectedRevision:s.revision,event:'append_own',payload:{value:30}},context);
 assert.equal(after.ok,true);
 const q=compileExperience(i,readGraphProjection(after.state,context),view);
 assert.equal(q.status,'pass');assert.ok(parseSurface(q.wire,'graph').components.has(own.id));assert.equal(q.plan.layout,inline.plan.layout);
 assert.ok(q.report.candidates.every(x=>x.metrics&&x.score>=0&&x.score<=100));
});
test('unresolved semantic questions cannot be dismissed as a numeric answer',async()=>{
 const library=await lib();const s=await beginProduction(draft({unresolved:['計分基準']}),library,[],ctx());
 assert.equal(s.question.kind,'semantic');
 await assert.rejects(()=>answerProduction(s,response(s,1),library,[],ctx()));
});
