// 隔離瀏覽器測試入口；不在 production build，沒有登入、網路或共享資料庫。
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SafeSurface} from '../src/SafeSurface';
import {adaptSurface,commandFromAction} from '../../../packages/a2ui-adapter/adapter.ts';
import {createInstance,execute,readProjection,readMyCondition} from '../../../packages/social-function-runtime/runtime.ts';
import a from '../../../fixtures/templates/conditional-activity.json';
import b from '../../../fixtures/templates/sport-challenge.json';
import '../src/style.css';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const groupId=id(10),ownerId=id(1),other=id(2),instanceId=id(11);
const template=new URLSearchParams(location.search).get('kind')==='b'?b:a;
const context=(actor:string)=>({actor,groupId,members:[{id:ownerId,roles:['organizer']},{id:other,roles:[]}],now:1});
function Harness(){
 const [actor,setActor]=useState(ownerId);
 const [state,setState]=useState(()=>createInstance(template,{id:instanceId,groupId,ownerId,deadline:1000}));
 const [bad,setBad]=useState(false);
 const [error,setError]=useState('');
 const projection=readProjection(state,context(actor));
 const wire=adaptSurface(instanceId,template,projection,readMyCondition(state,context(actor)),{viewerId:actor,canConfigure:actor===ownerId});
 if(bad)Object.assign(wire[0]!.createSurface!,{catalogId:'https://evil.invalid'});
 return <main className="shell"><h1>隔離瀏覽器測試</h1><button onClick={()=>{setActor(actor===ownerId?other:ownerId);setError('');}}>切換測試成員</button><button onClick={()=>setBad(!bad)}>測試不支援介面</button><p>目前：{actor===ownerId?'主辦者':'另一成員'}</p><p role="status">版本 {state.revision}</p>{error&&<p role="alert">{error}</p>}<div className="function-card"><SafeSurface key={actor+':'+state.revision+':'+bad} wire={wire} disabled={false} onAction={action=>{try{const c=commandFromAction(template,{instanceId,expectedRevision:state.revision,operationId:crypto.randomUUID()},action);const x=execute(state,context(actor),c);if(x.result.ok){setState(x.state);setError('');}else setError(x.result.code);}catch{setError('INVALID_INPUT');}}}/></div><p>聊天仍可使用</p></main>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
