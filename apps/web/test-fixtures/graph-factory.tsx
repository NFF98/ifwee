// Only Vite test entry; no production auth, no actual group or publication.
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SafeSurface} from '../src/SafeSurface';
import {compileExperience,graphCommandFromAction} from '../../../packages/batch-factory/card-factory.ts';
import {createGraphInstance,executeGraph,readGraphProjection} from '../../../packages/social-function-runtime/graph.ts';
import specs from '../../../fixtures/graph-v02/specs.json';
import '../src/style.css';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),g=id(3),i=id(4);
const q=new URLSearchParams(location.search),kind=q.get('kind');
const stress=q.get('stress')==='1';
const spec=structuredClone(kind==='progress'?specs.progress:kind==='ranking'?specs.ranking:specs.mixed);
const members=stress?Array.from({length:12},(_,n)=>id(n+20)):[a,b];
const first=stress?members[11]!:a,second=stress?members[0]!:b;
if(stress){spec.title='朋友共同累計挑戰與個人紀錄的完整成果回顧';spec.metric.label='每次自己確認的活動紀錄數值';spec.metric.maxValue=100000000;}
function initial(){
 let s=createGraphInstance(spec,Object.fromEntries(spec.slots.map(x=>[x.id,100])),{id:i,groupId:g,deadline:100});
 if(stress){let n=200;for(const actor of members)for(const [event,payload] of [['join',{}],['append_own',{value:actor===first?1:10000000}]] as const){
  const result=executeGraph(s,{instanceId:i,operationId:id(n++),expectedRevision:s.revision,event,payload},{actor,groupId:g,members,now:1});if(!result.ok)throw Error(result.code);s=result.state;
 }}return s;
}
const theme=q.get('theme')==='dark'?'dark':'light',fontScale=q.get('font')==='2'?2:1;
document.documentElement.style.fontSize=fontScale===2?'200%':'100%';
function Harness(){
 const [actor,setActor]=useState(first),[now,setNow]=useState(10),[mode,setMode]=useState<'inline'|'expanded'>('inline');
 const [state,setState]=useState(initial);
 const [error,setError]=useState('');
 const [localRevision,setLocalRevision]=useState(0);
 const context=(member=actor)=>({actor:member,groupId:g,members,now});
 const compiled=compileExperience(i,readGraphProjection(state,context()),{viewerId:actor,width:Math.floor(innerWidth),fontScale,mode});
 function action(raw:unknown,member=actor){
  try{
   const cmd=graphCommandFromAction({instanceId:i,operationId:crypto.randomUUID(),expectedRevision:state.revision},raw);
   const x=executeGraph(state,cmd,context(member));if(!x.ok){setError(x.code);return;}
   setState(x.state);setError('');if(member===actor)setLocalRevision(n=>n+1);
  }catch{setError('INVALID_INPUT');}
 }
 if(compiled.status!=='pass')return <p role="alert">{compiled.reason}</p>;
 return <main className="shell"><h1>工廠隔離驗證</h1><button onClick={()=>{setActor(actor===first?second:first);setError('');}}>切換測試成員</button><button onClick={()=>setMode(mode==='inline'?'expanded':'inline')}>切換摘要詳情</button><button onClick={()=>setNow(100)}>模擬截止</button><button onClick={()=>action({name:'append_own',context:{value:'2'}},actor===a?b:a)}>模擬另一成員更新</button><p role="status">版本 {state.revision}</p>{error&&<p role="alert">{error}</p>}
 <div className="graph-card" data-theme={theme}><SafeSurface key={actor+':'+localRevision+':'+now} profile="graph" wire={compiled.wire} visuals={compiled.visuals} disabled={false} onAction={raw=>action(raw)}/></div><p>聊天仍可使用</p></main>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
