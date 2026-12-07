// Test-only corpus: no raw NLP inference, no real approval, no external effects.
// Frozen source commit faf6bd7. Later fixes are versioned and disclosed; corpus never changes.
import {readFileSync} from 'node:fs';
import {reviewCandidate,loadApprovedRegistry,planProduction,prepareInstance,createApprovedInstance,compileExperience,graphCommandFromAction} from '../packages/batch-factory/card-factory.ts';
import {executeGraph,readGraphProjection} from '../packages/social-function-runtime/graph.ts';
import {parseSurface,resolveAction} from '../packages/a2ui-adapter/surface.ts';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const corrected=process.argv[2]==='--corrected';
const cases=read(corrected?'../fixtures/factory-holdout/requirements-corrected.json':'../fixtures/factory-holdout/requirements.json'),candidates=read(corrected?'../fixtures/factory-holdout/candidates-corrected.json':'../fixtures/factory-holdout/candidates.json');
assert.equal(cases.length,100);assert.equal(new Set(cases.map(c=>c.id)).size,100);
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),a=id(1),b=id(2),g=id(3),i=id(4);
const records=[],candidateRejections=[];
for(const raw of candidates){try{const review=await reviewCandidate(raw);records.push({candidate:review.candidate,approval:{hash:review.hash,reviewerId:a,approvedAt:1,scope:'global'}});}catch(e){candidateRejections.push({metricKey:raw.metricKey,reason:e.message});}}
const registry=await loadApprovedRegistry(records,{reviewers:[a],now:10});
const ctx=(actor=a,now=10)=>({actor,groupId:g,members:[a,b],groupApprovers:[a],now});
const rows=[];
for(const c of cases){
 try{
  const plan=planProduction(c.proposal,registry,[],ctx());
  assert.equal(plan.status,c.expected.status);
  if(plan.status!=='ready_for_review'){rows.push({id:c.id,status:plan.status,pass:true});continue;}
  const preview=await prepareInstance(plan,registry,ctx());
  let s=await createApprovedInstance(preview,{hash:preview.hash,actor:a,confirmed:true},{id:i,groupId:g,deadline:c.proposal.deadline},registry,ctx());
  let n=20,compiled=0;
  const wire=(actor,width=390,mode='expanded')=>{const result=compileExperience(i,readGraphProjection(s,ctx(actor)),{viewerId:actor,width,fontScale:1,mode});assert.equal(result.status,'pass',result.reason);compiled++;return parseSurface(result.wire,'graph');};
  const click=(actor,value,event)=>{
   const p=wire(actor),button=[...p.components.values()].find(x=>x.component==='Button');
   assert.equal(button.action.name,event);
   const command=graphCommandFromAction({instanceId:i,operationId:id(n++),expectedRevision:s.revision},resolveAction(button.action,{...p.model,'/graphDraft/value':String(value)}));
   const next=executeGraph(s,command,ctx(actor));assert.equal(next.ok,true);s=next.state;
  };
  click(a,0,'join');click(b,0,'join');click(a,c.expected.entries[0],'append_own');click(b,c.expected.entries[1],'append_own');
  const p=readGraphProjection(s,ctx()),other=readGraphProjection(s,ctx(b));assert.deepEqual(p.results,other.results);
  assert.deepEqual(new Set(p.results.map(x=>x.semantic)),new Set(c.proposal.required));
  for(const result of p.results){
   if(result.semantic==='total')assert.equal(result.value,c.expected.total);
   if(result.semantic==='progress')assert.deepEqual(result.value,c.expected.progress);
   if(result.semantic==='ranking'){
    assert.deepEqual(result.value.map(x=>x.rank),c.expected.ranking);
    assert.deepEqual(result.value.map(x=>x.value),[...c.expected.entries].sort((a,b)=>b-a));
   }
  }
  for(const width of [320,360,390,430])for(const mode of ['inline','expanded'])wire(a,width,mode);
  const expired=compileExperience(i,readGraphProjection(s,ctx(a,c.proposal.deadline)),{viewerId:a,width:320,fontScale:2,mode:'expanded'});
  assert.equal(expired.status,'pass');assert.equal([...parseSurface(expired.wire,'graph').components.values()].filter(x=>x.component==='Button').length,0);
  rows.push({id:c.id,status:plan.status,pass:true,surfaces:compiled+1,revision:s.revision});
 }catch(e){rows.push({id:c.id,pass:false,reason:e.message});}
}
const report={corrected,candidateRejections,source:'synthetic typed batch proposals; same-author, not natural-language/human acceptance',caseCount:cases.length,passed:rows.filter(x=>x.pass).length,ready:rows.filter(x=>x.pass&&x.status==='ready_for_review').length,clarify:rows.filter(x=>x.pass&&x.status==='clarify').length,needsBatch:rows.filter(x=>x.pass&&x.status==='needs_batch').length,surfaces:rows.reduce((n,r)=>n+(r.surfaces??0),0),rows};
console.log(JSON.stringify(report));if(report.passed!==100||candidateRejections.length)process.exitCode=1;
