// Test-only actual group runtime → semantic compiler → existing SafeSurface.
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SafeSurface} from '../src/SafeSurface';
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
const labels={title:'週末共同選擇',outputs:{r:'共同選項'},options:{option:{x:'滑雪',y:'聚餐',z:'電影'}},units:{}};
const q=new URLSearchParams(location.search);
if(q.get('font')==='2')document.documentElement.style.fontSize='200%';
function Harness(){
 const [state,setState]=useState(initial),[projection,setProjection]=useState(initialProjection),[busy,setBusy]=useState(false);
 async function submit(actor:string,portId:string,value:string[]){
  setBusy(true);
  try{const next=await submitTypedGroupValue(state,{portId,value:v(value),expectedRevision:state.revision,consentToGroupResult:true},ctx(actor),registry,policy);setState(next);setProjection(await readTypedGroup(next,ctx(),registry,policy));}finally{setBusy(false);}
 }
 return <main className="shell"><h1>多人運算隔離驗證</h1><button disabled={busy||state.revision!==0} onClick={()=>void submit(a,'a',['x','y'])}>測試成員 A 提交</button><button disabled={busy||state.revision!==1} onClick={()=>void submit(b,'b',['y','z'])}>測試成員 B 提交</button><div className="graph-card" data-theme={q.get('theme')==='dark'?'dark':'light'}><SafeSurface profile="graph" wire={compileTypedResult('typed',projection,labels)} disabled={true} onAction={()=>{throw Error('READ_ONLY');}}/></div></main>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
