// Baseline probes: measure, do not train or silently update labels.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {deriveChatDraft} from '../../apps/web/src/chat-draft.ts';
import {detectIntent} from '../../apps/web/src/intent.ts';
import {searchReviewedCapabilities,intentFromCapability} from '../../apps/web/src/graph-discovery.ts';
import {evaluateLogic} from '../../packages/social-function-runtime/logic.ts';
import {chooseQuestion,compileExperience,reviewCandidate} from '../../packages/batch-factory/card-factory.ts';
import {createGraphInstance,readGraphProjection} from '../../packages/social-function-runtime/graph.ts';
import {parseSurface} from '../../packages/a2ui-adapter/surface.ts';
const corpus=JSON.parse(readFileSync(new URL('../../fixtures/robust-baseline/requirements.json',import.meta.url),'utf8'));
const spec=JSON.parse(readFileSync(new URL('../../fixtures/graph-v02/specs.json',import.meta.url),'utf8')).mixed;
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const p95=values=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
const cap=(metricKey,title,metricLabel,unit,results)=>({hash:(metricKey==='walk'?'a':'b').repeat(64),metricKey,title,metricLabel,unit,version:1,results:results.map(semantic=>({semantic,label:semantic})),slots:[],maxValue:100});
const caps=[cap('walk','朋友健走','步行距離','km',['progress','ranking']),cap('read','共讀頁數','讀書頁數','count',['total','ranking'])];
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const set=m=>['a','b','c','d'].filter((_,i)=>m&(1<<i));
test('B0 frozen requirements, independent bounded oracle and diagnostic report',async()=>{
 assert.equal(corpus.raw.length,42);assert.equal(corpus.catalogCases.length,16);
 const rows=corpus.raw.map(c=>{const t=performance.now();const actual=deriveChatDraft(c.text)?.kind??null;const ms=performance.now()-t;return {...c,actual,legacyIntent:detectIntent(c.text),pass:actual===c.expectedDraft,ms};});
 const catalog=corpus.catalogCases.map(c=>{const candidates=searchReviewedCapabilities(c.text,caps);const top=candidates[0];const inferred=top?intentFromCapability(top):null;return {...c,actualMetric:top?.metricKey??null,actualRequired:inferred?.required??[],metricCorrect:(top?.metricKey??null)===c.expectedMetric,semanticCorrect:(top?.metricKey??null)===c.expectedMetric&&same(inferred?.required??[],c.required),targetInTop5:c.expectedMetric!==null&&candidates.some(x=>x.metricKey===c.expectedMetric)};});
 const arithmetic=[];const times=[];
 // Independent exhaustive bitmask oracle: intersect, count, budget predicate, choose set. 16*16*4=1024.
 for(let a=0;a<16;a++)for(let b=0;b<16;b++)for(let budget=0;budget<4;budget++){
  const expected=set(a&b);const feasible=expected.length<=budget;const t=performance.now();
  try{const r=evaluateLogic({a:{kind:'set',value:set(a)},b:{kind:'set',value:set(b)},budget:{kind:'integer',value:budget}},[{id:'common',op:'intersect@1',args:['a','b']},{id:'count',op:'count@1',args:['common']},{id:'allowed',op:'lte@1',args:['count','budget']},{id:'result',op:'choose_set@1',args:['allowed','common']}],['count','allowed','result']);
   times.push(performance.now()-t);if(r.count.value!==expected.length||r.allowed.value!==feasible||!same(r.result.value,feasible?expected:[]))arithmetic.push({a,b,budget,expected,feasible,actual:r});
  }catch(e){times.push(performance.now()-t);arithmetic.push({a,b,budget,error:e.message});}
 }
 const invalid=[{id:'overflow',inputs:{a:{kind:'integer',value:Number.MAX_SAFE_INTEGER},b:{kind:'integer',value:1}},nodes:[{id:'out',op:'add@1',args:['a','b']}]},{id:'type',inputs:{a:{kind:'boolean',value:true},b:{kind:'integer',value:1}},nodes:[{id:'out',op:'add@1',args:['a','b']}]},{id:'forward',inputs:{a:{kind:'integer',value:1}},nodes:[{id:'out',op:'add@1',args:['a','missing']}]}].map(c=>{try{evaluateLogic(c.inputs,c.nodes,['out']);return {id:c.id,rejected:false};}catch{return {id:c.id,rejected:true};}});
 const h=['a','b','c','d'];const questions=[{id:'balanced',answers:[['a','b'],['c','d']],cost:1},{id:'singleton',answers:[['a'],['b','c','d']],cost:0},{id:'expensive',answers:[['a'],['b'],['c'],['d']],cost:9}];
 // Distinguish the existing one-step score from an optimal multistep decision tree.
 const oneStep=questions.map(q=>({id:q.id,loss:Math.max(...q.answers.map(a=>a.length))+q.cost})).sort((a,b)=>a.loss-b.loss||(a.id<b.id?-1:1));
 const chosen=chooseQuestion(h,questions);const costly=chooseQuestion(h,[questions[2]]);
 const a=id(1),b=id(2),g=id(3),i=id(4),ctx={actor:a,groupId:g,members:[a,b],now:10};
 const state=createGraphInstance(spec,{target:100},{id:i,groupId:g,deadline:100});
 const layouts=[];
 for(const width of [320,360,390,430])for(const fontScale of [1,2])for(const mode of ['inline','expanded'])for(const now of [10,100]){
  const p=readGraphProjection(state,{...ctx,now});const t=performance.now();
  const result=compileExperience(i,p,{viewerId:a,width,fontScale,mode});const ms=performance.now()-t;
  let buttons=null;let pass=false;
  if(result.status==='pass'){const parsed=parseSurface(result.wire,'graph');buttons=[...parsed.components.values()].filter(c=>c.component==='Button').length;pass=buttons===p.allowedActions.length&&result.plan.results.length===p.results.length;}
  layouts.push({width,fontScale,mode,now,ms,pass,buttons,expectedButtons:p.allowedActions.length,layout:result.plan?.layout??null,quality:result.report?.quality??null});
 }
 const safe=await reviewCandidate({metricKey:'walk_distance',spec});const bad=structuredClone(spec);bad.graph[0].op='eval';let unsafeRejected=false;try{await reviewCandidate({metricKey:'walk_distance',spec:bad});}catch{unsafeRejected=true;}
 const positives=rows.filter(x=>x.expectedDraft!==null),suggested=rows.filter(x=>x.actual!==null),tp=positives.filter(x=>x.pass).length;
 const report={baseline:'61bef88dcf2605edf4482ae303f7889d76a2b3ba',source:corpus.source,node:process.version,raw:{count:rows.length,correct:rows.filter(x=>x.pass).length,supported:positives.length,tp,suggested:suggested.length,precision:suggested.length?tp/suggested.length:null,recall:tp/positives.length,p95ms:p95(rows.map(x=>x.ms)),rows},catalog:{count:catalog.length,metricCorrect:catalog.filter(x=>x.metricCorrect).length,semanticCorrect:catalog.filter(x=>x.semanticCorrect).length,targetInTop5:catalog.filter(x=>x.targetInTop5).length,positive:catalog.filter(x=>x.expectedMetric!==null).length,rows:catalog},oracle:{cases:times.length,passed:times.length-arithmetic.length,p95ms:p95(times),failures:arithmetic,invalid},confirmation:{oneStep,chosen:chosen?.id??null,expensiveOnly:costly?.id??null,expensiveNet:costly?.net??null,globalOptimality:'NOT RUN'},layout:{cases:layouts.length,passed:layouts.filter(x=>x.pass).length,p95ms:p95(layouts.map(x=>x.ms)),rows:layouts,dom:'existing CI only',human:'NOT RUN'},factory:{validStatus:safe.status,unsafeRejected,mutationScore:'NOT RUN'},humanUAT:'NOT RUN',actualBatchAI:'NOT RUN'};
 console.log('ROBUST_BASELINE_JSON '+JSON.stringify(report));
 // Harness completeness only: baseline failures are observations, not false PASS assertions.
 assert.equal(times.length,1024);assert.equal(layouts.length,32);
});
