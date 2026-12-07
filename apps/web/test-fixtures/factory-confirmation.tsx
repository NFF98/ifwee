// Isolated browser verification of real factory transitions; synthetic reviewer/context, no production publication.
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ProductionQuestionView} from '../src/ProductionQuestionView';
import {SafeSurface} from '../src/SafeSurface';
import {beginProduction,answerProduction,previewProduction,reviewCandidate,loadApprovedRegistry,createApprovedInstance,compileExperience,graphCommandFromAction,type ProductionSession} from '../../../packages/batch-factory/card-factory.ts';
import {readGraphProjection,executeGraph,type GraphInstance} from '../../../packages/social-function-runtime/graph.ts';
import specs from '../../../fixtures/graph-v02/specs.json';
import '../src/style.css';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),g=id(3),i=id(4),ctx={actor:a,groupId:g,members:[a,b],now:Date.UTC(2026,0,1)};
async function main(){
 const records=await Promise.all([100,500].map(async maxValue=>{
  const spec=structuredClone(specs.mixed);spec.metric.maxValue=maxValue;spec.version=maxValue;spec.title='共同健走目標';
  const review=await reviewCandidate({metricKey:'walk_distance',spec});
  return {candidate:review.candidate,approval:{hash:review.hash,reviewerId:a,approvedAt:1,scope:'global' as const}};
 }));
 const lib=await loadApprovedRegistry(records,{reviewers:[a],now:ctx.now});
 const initial=await beginProduction({schemaVersion:'0.2',metricKey:'walk_distance',unit:'km',required:['progress','ranking','total'],forbidden:[],slots:{},deadline:null,unresolved:[]},lib,[],ctx);
 function Harness(){
  const [session,setSession]=useState<ProductionSession>(initial),[preview,setPreview]=useState<Awaited<ReturnType<typeof previewProduction>>|null>(null),[state,setState]=useState<GraphInstance|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function answer(value:string|number){
   if(!session.question||busy)return;
   setBusy(true);try{
    const next=await answerProduction(session,{revision:session.revision,challengeHash:session.hash,questionId:session.question.id,value},lib,[],ctx);
    setSession(next);if(next.status==='ready_for_review')setPreview(await previewProduction(next,lib,[],ctx));setError('');
   }catch(e){setError(e instanceof Error?e.message:'INVALID_INPUT');}finally{setBusy(false);}
  }
  async function create(){
   if(!preview||busy)return;
   setBusy(true);try{const current=await previewProduction(session,lib,[],ctx);if(current.hash!==preview.hash)throw Error('STALE_PREVIEW');
    setState(await createApprovedInstance(current,{hash:preview.hash,actor:a,confirmed:true},{id:i,groupId:g,deadline:current.deadline},lib,ctx));setError('');
   }catch(e){setError(e instanceof Error?e.message:'INVALID_INPUT');}finally{setBusy(false);}
  }
  const card=state?compileExperience(i,readGraphProjection(state,ctx),{viewerId:a,width:Math.floor(innerWidth),fontScale:1,mode:'expanded'}):null;
  return <main className="shell"><h1>工廠確認驗證</h1>{error&&<p role="alert">{error}</p>}
  {!state&&session.question&&<ProductionQuestionView key={session.hash} question={session.question} disabled={busy} onAnswer={value=>void answer(value)}/>}
  {!state&&preview&&<section className="production-question" aria-label="本次功能預覽"><h2>{preview.summary.title}</h2><p>本次目標 {preview.values.target} km</p><p>單筆上限 {preview.summary.metric.maxValue} km</p><p>截止 {new Date(preview.deadline).toLocaleString('zh-TW')}</p><p>本次資料：{preview.sources.target==='memory'?'沿用已批准偏好':'本次明確提供'}</p><p>建立功能不代表任何人已加入。</p><button disabled={busy} onClick={()=>void create()}>確認建立功能</button></section>}
  {state&&card?.status==='pass'&&<div className="graph-card"><SafeSurface profile="graph" key={state.revision} wire={card.wire} visuals={card.visuals} disabled={false} onAction={raw=>{try{const cmd=graphCommandFromAction({instanceId:i,operationId:crypto.randomUUID(),expectedRevision:state.revision},raw),next=executeGraph(state,cmd,ctx);if(next.ok)setState(next.state);else setError(next.code);}catch{setError('INVALID_INPUT');}}}/></div>}</main>;
 }
 createRoot(document.getElementById('root')!).render(<Harness/>);
}
void main().catch(e=>{createRoot(document.getElementById('root')!).render(<p role="alert">{String(e)}</p>);});
