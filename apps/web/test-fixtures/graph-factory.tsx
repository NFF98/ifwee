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
const spec=kind==='progress'?specs.progress:kind==='ranking'?specs.ranking:specs.mixed;
const theme=q.get('theme')==='dark'?'dark':'light',fontScale=q.get('font')==='2'?2:1;
document.documentElement.style.fontSize=fontScale===2?'200%':'100%';
function Harness(){
 const [actor,setActor]=useState(a),[now,setNow]=useState(10),[mode,setMode]=useState<'inline'|'expanded'>('inline');
 const [state,setState]=useState(()=>createGraphInstance(spec,Object.fromEntries(spec.slots.map(s=>[s.id,100])),{id:i,groupId:g,deadline:100}));
 const [error,setError]=useState('');
 const [localRevision,setLocalRevision]=useState(0);
 const context=(member=actor)=>({actor:member,groupId:g,members:[a,b],now});
 const compiled=compileExperience(i,readGraphProjection(state,context()),{viewerId:actor,width:Math.floor(innerWidth),fontScale,mode});
 function action(raw:unknown,member=actor){
  try{
   const cmd=graphCommandFromAction({instanceId:i,operationId:crypto.randomUUID(),expectedRevision:state.revision},raw);
   const x=executeGraph(state,cmd,context(member));if(!x.ok){setError(x.code);return;}
   setState(x.state);setError('');if(member===actor)setLocalRevision(n=>n+1);
  }catch{setError('INVALID_INPUT');}
 }
 if(compiled.status!=='pass')return <p role="alert">{compiled.reason}</p>;
 return <main className="shell"><h1>工廠隔離驗證</h1><button onClick={()=>{setActor(actor===a?b:a);setError('');}}>切換測試成員</button><button onClick={()=>setMode(mode==='inline'?'expanded':'inline')}>切換摘要詳情</button><button onClick={()=>setNow(100)}>模擬截止</button><button onClick={()=>action({name:'append_own',context:{value:'2'}},actor===a?b:a)}>模擬另一成員更新</button><p role="status">版本 {state.revision}</p>{error&&<p role="alert">{error}</p>}
 <div className="graph-card" data-theme={theme}><SafeSurface key={actor+':'+localRevision+':'+now} profile="graph" wire={compiled.wire} visuals={compiled.visuals} disabled={false} onAction={raw=>action(raw)}/></div><p>聊天仍可使用</p></main>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
