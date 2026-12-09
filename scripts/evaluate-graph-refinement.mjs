import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {searchReviewedCapabilities} from '../apps/web/src/graph-discovery.ts';
import {assessGraphRequest,retrieveCapabilityTopics} from '../apps/web/src/graph-refinement.ts';
import {compileExperience,planProduction,proposeGraphCustomization,reviewCandidate} from '../packages/batch-factory/card-factory.ts';
import {createGraphInstance,executeGraph,readGraphProjection} from '../packages/social-function-runtime/graph.ts';

const corpusFile=readFileSync(new URL('../fixtures/robust-refinement/holdout.json',import.meta.url));
const corpus=JSON.parse(corpusFile);
const frozen=JSON.parse(readFileSync(new URL('../fixtures/robust-baseline/requirements.json',import.meta.url)));
const graph=JSON.parse(readFileSync(new URL('../fixtures/graph-v02/specs.json',import.meta.url))).mixed;
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const ctx={actor:id(1),groupId:id(3),members:[id(1),id(2)],now:10};
const sorted=values=>[...values].sort().join(',');
const success=status=>status==='direct'||status==='custom';
const p95=values=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1]??null;
assert.equal(corpus.rows.length,108);
assert.equal(new Set(corpus.rows.map(row=>row.text)).size,108);

const library=[];
for(const [metricKey,title,label,unit,results] of corpus.catalog){
 const source=structuredClone(graph);
 const nodes={total:['total'],ranking:['members','order'],progress:['total','goal']};
 const selected=new Set(results.flatMap(output=>nodes[output]));
 const spec={...source,templateKey:metricKey,title,metric:{label,unit,maxValue:100},results:source.results.filter(item=>results.includes(item.semantic)),graph:source.graph.filter(node=>selected.has(node.id)),slots:results.includes('progress')?[{id:'target',unit,min:1,max:40}]:[]};
 const {candidate,hash}=await reviewCandidate({metricKey,spec});
 library.push({candidate,approval:{hash,reviewerId:ctx.actor,approvedAt:1,scope:'global'}});
}
const caps=library.map(({candidate:{metricKey,spec},approval})=>({hash:approval.hash,metricKey,title:spec.title,metricLabel:spec.metric.label,unit:spec.metric.unit,version:spec.version,results:spec.results,slots:spec.slots,maxValue:spec.metric.maxValue}));
const expectedValue={total:11,ranking:[{memberId:id(2),value:7,rank:1},{memberId:id(1),value:4,rank:2}],progress:{current:11,target:10,met:true}};
function observed(spec,wanted){
 const slots=Object.fromEntries(spec.slots.map(slot=>[slot.id,10]));
 let state=createGraphInstance(spec,slots,{id:id(4),groupId:ctx.groupId,deadline:100});
 const steps=[['join',4,1],['join',7,2],['append_own',4,1],['append_own',7,2]];
 for(const [event,value,actor] of steps){
  const result=executeGraph(state,{instanceId:state.id,operationId:id(20+state.revision),expectedRevision:state.revision,event,payload:event==='join'?{}:{value}},{...ctx,actor:id(actor)});
  assert.equal(result.ok,true);
  state=result.state;
 }
 const projection=readGraphProjection(state,ctx);
 const semantics=sorted(projection.results.map(result=>result.semantic));
 const behaviorOK=projection.results.every(result=>isDeep(result.value,expectedValue[result.semantic]));
 const views=[{width:320,fontScale:2},{width:430,fontScale:1}];
 const layouts=views.filter(view=>{
  const rendered=compileExperience(id(4),projection,{viewerId:ctx.actor,...view,mode:'inline'});
  return rendered.status==='pass'&&sorted(rendered.plan.results.map(result=>result.semantic))===semantics&&rendered.plan.actions.length===1;
 }).length;
 return {behaviorOK,expectedOutputs:semantics===sorted(wanted),layouts,layoutCount:views.length};
}
function isDeep(a,b){
 try{assert.deepEqual(a,b);return true;}catch{return false;}
}

async function run(mode){
 const rows=[];
 for(const row of corpus.rows){
  const start=performance.now();
  let topics,status,outputs=[],spec=null,retrievalMs;
  if(mode==='baseline'){
   const related=searchReviewedCapabilities(row.text,caps);
   retrievalMs=performance.now()-start;
   topics=related.map(item=>item.metricKey);
   status=related.length?'direct':'none';
   outputs=related[0]?.results.map(result=>result.semantic)??[];
   spec=library.find(item=>item.approval.hash===related[0]?.hash)?.candidate.spec??null;
  }else{
   const assessment=assessGraphRequest(row.text,caps);
   retrievalMs=performance.now()-start;
   topics=assessment.topics.map(item=>item.capability.metricKey);
   status=assessment.status;
   outputs=assessment.required;
   if(assessment.intent&&status==='direct'){
    const plan=planProduction(assessment.intent,library,[],ctx);
    if(plan.status==='needs_batch')status='batch';
    spec=library.find(item=>item.approval.hash===plan.hash)?.candidate.spec??null;
   }else if(assessment.intent&&status==='check_custom'){
    const proposal=await proposeGraphCustomization(assessment.intent,library);
    status=proposal?'custom':'batch';
    spec=proposal?.candidate.spec??null;
   }
  }
  const decisionMs=performance.now()-start;
  const behavior=spec?observed(spec,row.outputs):null;
  const topicOK=row.topic===null||topics[0]===row.topic;
  const semanticOK=topicOK&&sorted(outputs)===sorted(row.outputs);
  const pass=status===row.expected&&(!success(status)||semanticOK&&behavior?.behaviorOK&&behavior?.expectedOutputs);
  rows.push({...row,topics,status,outputs,pass,major:success(status)&&!pass,decisionMs,retrievalMs,behavior});
 }
 const supported=rows.filter(row=>success(row.expected)),direct=rows.filter(row=>row.status==='direct');
 const custom=rows.filter(row=>row.expected==='custom'),related=rows.filter(row=>row.topic!==null);
 const accuracy={correct:rows.filter(row=>row.pass).length,total:rows.length,
  supportedCorrect:supported.filter(row=>row.pass).length,supported:supported.length,
  directCorrect:direct.filter(row=>row.pass).length,direct:direct.length,
  customCorrect:custom.filter(row=>row.pass).length,custom:custom.length,
  topicsFound:related.filter(row=>row.topics.includes(row.topic)).length,related:related.length,
  major:rows.filter(row=>row.major).length};
 return {accuracy,ms:{assessmentP95:p95(rows.map(row=>row.retrievalMs)),decisionP95:p95(rows.map(row=>row.decisionMs))},
  layout:{passed:rows.reduce((n,row)=>n+(row.behavior?.layouts??0),0),total:rows.reduce((n,row)=>n+(row.behavior?.layoutCount??0),0)},rows};
}
const old=await run('baseline');
const candidate=await run('candidate');
const walk=(metricKey,title,metricLabel,unit,results)=>({hash:metricKey,metricKey,title,metricLabel,unit,version:1,results:results.map(semantic=>({semantic,label:semantic})),slots:[],maxValue:100});
const oldCaps=[
 walk('walk','朋友健走','步行距離','km',['progress','ranking']),
 walk('read','共讀頁數','讀書頁數','count',['total','ranking']),
];
const positives=frozen.catalogCases.filter(row=>row.expectedMetric!==null);
const oldTopics=positives.map(row=>({id:row.id,expected:row.expectedMetric,before:searchReviewedCapabilities(row.text,oldCaps).map(item=>item.metricKey),after:retrieveCapabilityTopics(row.text,oldCaps).map(item=>item.capability.metricKey)}));
console.log(JSON.stringify({source:corpus.source,fixtureSha256:createHash('sha256').update(corpusFile).digest('hex'),node:process.version,
 frozen:{positive:oldTopics.length,baseline:oldTopics.filter(row=>row.before.includes(row.expected)).length,candidate:oldTopics.filter(row=>row.after.includes(row.expected)).length,rows:oldTopics},
 old,candidate}));
if(process.argv.includes('--gate')){
 const m=candidate.accuracy;
 assert.ok(m.supportedCorrect/m.supported>=.90,'SUPPORTED_ACCURACY');
 assert.ok(m.directCorrect/m.direct>=.95,'DIRECT_PRECISION');
 assert.equal(m.major,0,'MAJOR_ERRORS');
 assert.equal(candidate.layout.passed,candidate.layout.total,'LAYOUT_REGRESSION');
}
