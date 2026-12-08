// Test-only actual group runtime → semantic compiler → existing SafeSurface.
import {useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SafeSurface} from '../src/SafeSurface';
import {TypedRuntimeChat} from '../src/TypedRuntimeChat';
import {readArchive,writeArchive,type FunctionNavigation} from '../src/function-navigation';
import type {typedApi} from '../src/runtime-api';
import {reviewTypedCandidate} from '../../../packages/batch-factory/typed-factory.ts';
import {createTypedGroupState,submitTypedGroupValue,readTypedGroup} from '../../../packages/social-function-runtime/typed-group.ts';
import {compileTypedResult} from '../../../packages/a2ui-adapter/typed-result.ts';
import '../src/style.css';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),g=id(3),reviewer=id(4);
const ctx=(actor=a)=>({actor,groupId:g,members:[a,b],now:10});
const policy={reviewers:[reviewer],now:10};
const port=(id:string)=>({id,kind:'set',unit:'option'});
const sig={functionKey:'common_choice',inputs:[port('a'),port('b')],outputs:[port('r')]};
const v=(value:string[])=>({kind:'set',value});
const f=(a:string[],b:string[],r:string[])=>({inputs:{a:v(a),b:v(b)},expected:{r:{...v(r),unit:'option'}}});
const reviewed=await reviewTypedCandidate({...sig,version:'0.1',graph:[{id:'r',op:'intersect@1',args:['a','b']}]},[f(['x'],['x'],['x']),f(['x'],['y'],[])]);
const registry=[{spec:reviewed.spec,approval:{hash:reviewed.hash,reviewerId:reviewer,approvedAt:1,scope:'global' as const}}];
const initial=await createTypedGroupState(sig,reviewed.hash,{a,b},100,ctx(),registry,policy);
const initialProjection=await readTypedGroup(initial,ctx(),registry,policy);
const labels={title:'週末共同選擇',inputs:{a:'首位成員條件',b:'第二位成員條件'},outputs:{r:'共同選項'},options:{option:{x:'滑雪',y:'聚餐',z:'電影'}},units:{}};
const q=new URLSearchParams(location.search);
if(q.get('font')==='2')document.documentElement.style.fontSize='200%';
function Harness(){
 const [state,setState]=useState(initial),[projection,setProjection]=useState(initialProjection),[busy,setBusy]=useState(false);
 async function submit(actor:string,portId:string,value:string[]){
  setBusy(true);
  try{const next=await submitTypedGroupValue(state,{portId,value:v(value),expectedRevision:state.revision,consentToGroupResult:true},ctx(actor),registry,policy);setState(next);setProjection(await readTypedGroup(next,ctx(),registry,policy,sig.outputs.map(port=>port.id)));}finally{setBusy(false);}
 }
 return <main className="shell"><h1>多人運算隔離驗證</h1><button disabled={busy||state.revision!==0} onClick={()=>void submit(a,'a',['x','y'])}>測試成員 A 提交</button><button disabled={busy||state.revision!==1} onClick={()=>void submit(b,'b',['y','z'])}>測試成員 B 提交</button><div className="graph-card" data-theme={q.get('theme')==='dark'?'dark':'light'}><SafeSurface profile="graph" wire={compileTypedResult('typed',projection,labels)} disabled={true} onAction={()=>{throw Error('READ_ONLY');}}/></div></main>;
}
let stored:typeof initial|null=null;
let storedId='';
function ChatHarness(){
 const [actor,setActor]=useState(a);
 const [view,setView]=useState<FunctionNavigation['view']>('create');
 const [archived,setArchived]=useState(()=>readArchive(a,g));
 const navigation:FunctionNavigation|undefined=q.has('navigation')?{view,archived,onOpen:()=>setView('detail'),onBack:()=>setView('list'),onCreated:()=>setView('detail'),onArchive:(id,hide)=>{const next=hide?[...archived,id]:archived.filter(x=>x!==id);if(writeArchive(actor,g,next))setArchived(next);}}:undefined;
 const api=useMemo<typeof typedApi>(()=>({
  async catalog(){return {canCreate:actor===a,members:[a,b],templates:actor===a?[{hash:reviewed.hash,ports:sig.inputs,labels}]:[],
   instances:stored?[{id:storedId,title:labels.title,revision:stored.revision}]:[]};},
  async create(input){stored=await createTypedGroupState(sig,input.hash,input.owners,input.deadline,ctx(actor),registry,policy);storedId=input.instanceId;return {instanceId:storedId,revision:0};},
  async get(instanceId){
   if(!stored)throw Error('NOT_FOUND');
   const projection=await readTypedGroup(stored,ctx(actor),registry,policy,['r']);
   return {id:instanceId,groupId:g,revision:projection.revision,title:labels.title,wire:compileTypedResult(instanceId,projection,labels),
    own:stored.ports.filter(p=>stored!.owners[p.id]===actor).map(p=>({...p,label:p.id==='a'?labels.inputs.a:labels.inputs.b,
     options:Object.entries(labels.options.option).map(([id,label])=>({id,label})),unitLabel:null,value:stored!.values[p.id]??null,shared:stored!.sharing[p.id]===true}))};
  },
  async command(_,command){
   if(!stored)throw Error('NOT_FOUND');
   const {operationId:_operationId,...input}=command;
   stored=await submitTypedGroupValue(stored,input,ctx(actor),registry,policy);
   return {revision:stored.revision,replayed:false};
  },
 }),[actor]);
 return <main className="shell"><button onClick={()=>setActor(a)}>切換成員 A</button><button onClick={()=>setActor(b)}>切換成員 B</button>
  {navigation&&<nav aria-label="測試頁面"><button onClick={()=>setView('list')}>共享功能清單</button><button onClick={()=>setView('create')}>新增功能頁</button><button onClick={()=>setView('archive')}>已封存清單</button></nav>}
  <TypedRuntimeChat navigation={navigation} key={actor} groupId={g} userId={actor} online signal={0} api={api}/></main>;
}
createRoot(document.getElementById('root')!).render(q.has('chat')?<ChatHarness/>:<Harness/>);
