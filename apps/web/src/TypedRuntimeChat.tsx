import {FunctionListRow} from './FunctionListRow';
import {visibleFunction,type FunctionNavigation} from './function-navigation';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {TypedCatalog,TypedInput,TypedSnapshot} from '../../../packages/social-function-runtime/typed-host.ts';
import {runtimeError,RuntimeError,typedApi} from './runtime-api';
import {SafeSurface} from './SafeSurface';

type Create=Parameters<typeof typedApi.create>[0];
type Operation={create:Create}|{instanceId:string;command:Record<string,unknown>};
type SlotValue={kind:string;value:unknown};
type IntervalDraft={start:string;end:string};

function utcField(minute:number){
 const date=new Date(minute*60000);
 if(!Number.isFinite(date.getTime()))return '';
 const iso=date.toISOString();
 return iso.startsWith('+')?'':iso.slice(0,16);
}

function OwnInput({port,disabled,save,withdraw}:{port:TypedInput;disabled:boolean;save:(value:SlotValue,share:boolean)=>void;withdraw:()=>void}){
 const old=(port.value as SlotValue|null)?.value;
 const [number,setNumber]=useState(typeof old==='number'?String(old):'');
 const [bool,setBool]=useState(typeof old==='boolean'?String(old):'');
 const [selected,setSelected]=useState<string[]>(port.kind==='set'&&Array.isArray(old)?old as string[]:[]);
 const [periods,setPeriods]=useState<IntervalDraft[]>(()=>port.kind==='intervals'&&Array.isArray(old)&&old.length?
  (old as [number,number][]).map(([start,end])=>({start:utcField(start),end:utcField(end)})):[{start:'',end:''}]);
 const [share,setShare]=useState(false),[error,setError]=useState('');
 function submit(event:FormEvent){
  event.preventDefault();
  if(disabled)return;
  let value:unknown;
  switch(port.kind){
   case 'integer':
    if(!/^\d+$/.test(number)||!Number.isSafeInteger(Number(number)))return setError('請輸入有效的非負整數。');
    value=Number(number);break;
   case 'boolean':
    if(!bool)return setError('請選擇是否符合條件。');
    value=bool==='true';break;
   case 'set':value=selected;break;
   case 'intervals':{
    const ranges=periods.map(period=>[Date.parse(`${period.start}Z`)/60000,Date.parse(`${period.end}Z`)/60000]);
    if(ranges.some(([start,end])=>start===undefined||end===undefined||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=end))return setError('請確認 UTC 開始和結束時間。');
    value=ranges;break;
   }
   default:return setError('這個欄位目前無法編輯。');
  }
  setError('');setShare(false);save({kind:port.kind,value},share);
 }
 return <form className="function-column" onSubmit={submit}>
  <fieldset disabled={disabled} className="function-column">
   <legend>{port.label}</legend>
   {port.kind==='integer'&&<label className="function-field">{port.label}（{port.unitLabel}）<input inputMode="numeric" maxLength={16} value={number} onChange={e=>setNumber(e.target.value)}/></label>}
   {port.kind==='boolean'&&<label className="function-field">{port.label}<select value={bool} onChange={e=>setBool(e.target.value)}><option value="">請選擇</option><option value="true">符合</option><option value="false">不符合</option></select></label>}
   {port.kind==='set'&&port.options.map(option=><label key={option.id}><input type="checkbox" checked={selected.includes(option.id)} onChange={e=>setSelected(e.target.checked?[...selected,option.id]:selected.filter(id=>id!==option.id))}/> {option.label}</label>)}
   {port.kind==='intervals'&&<>
    {periods.map((period,index)=><div key={index} className="function-column">
     <label className="function-field">開始（UTC）<input type="datetime-local" value={period.start} onChange={e=>setPeriods(periods.map((p,i)=>i===index?{...p,start:e.target.value}:p))}/></label>
     <label className="function-field">結束（UTC）<input type="datetime-local" value={period.end} onChange={e=>setPeriods(periods.map((p,i)=>i===index?{...p,end:e.target.value}:p))}/></label>
     <button type="button" className="text-button" onClick={()=>setPeriods(periods.filter((_,i)=>i!==index))}>移除時段</button>
    </div>)}
    <button type="button" disabled={periods.length>=64} className="text-button" onClick={()=>setPeriods([...periods,{start:'',end:''}])}>新增時段</button>
   </>}
   <label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/> 允許在經審查的共同結果中顯示或推回這個值</label>
   {port.shared&&<button type="button" className="text-button" onClick={withdraw}>撤回此欄位的共享</button>}
   <button type="submit">{share?'儲存並同意共享':'私密儲存'}</button>
  </fieldset>
  {error&&<p role="alert">{error}</p>}
 </form>;
}

export function TypedRuntimeChat({groupId,userId,online,signal,api=typedApi,navigation}:{groupId:string;userId:string;online:boolean;signal:number;api?:typeof typedApi;navigation?:FunctionNavigation}){
 const list=!navigation||navigation.view==='list'||navigation.view==='archive',detail=!navigation||navigation.view==='detail',createView=!navigation||navigation.view==='create';
 const visible=navigation?.view!=='hidden';
 const [catalog,setCatalog]=useState<TypedCatalog|null>(null),[snapshot,setSnapshot]=useState<TypedSnapshot|null>(null);
 const [selected,setSelected]=useState(''),[templateHash,setTemplateHash]=useState('');
 const [owners,setOwners]=useState<Record<string,string>>({}),[deadline,setDeadline]=useState('');
 const [pending,setPending]=useState<Operation|null>(null),[busy,setBusy]=useState(false),[fresh,setFresh]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const lock=useRef(false),alive=useRef(false),reload=useRef<()=>void>(()=>{});
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  // Hidden function panels retain local drafts but perform no background Runtime reads.
  // Reopen always reconciles authority before enabling actions.
  if(!online||!visible){setFresh(false);return;}
  setFresh(false);
  let active=true,running=false,again=false;
  async function sync(){
   if(!active)return;
   if(running){again=true;return;}
   running=true;
   try{do{
    again=false;
    try{
     const list=await api.catalog(groupId);if(!active)return;
     setCatalog(list);
     if(selected&&list.instances.some(instance=>instance.id===selected)){
      const value=await api.get(selected);if(!active)return;
      if(value.groupId!==groupId||value.id!==selected)throw new RuntimeError('FORBIDDEN',true);
      setSnapshot(value);setFresh(true);
     }else{setSnapshot(null);setFresh(false);if(selected)setSelected('');}
    }catch{if(active){setSnapshot(null);setFresh(false);setCatalog(null);}}
   }while(active&&again);}finally{running=false;}
  }
  reload.current=()=>{setFresh(false);void sync();};
  void sync();
  const timer=window.setInterval(()=>void sync(),15000);
  const focus=()=>reload.current();
  window.addEventListener('focus',focus);
  return()=>{active=false;reload.current=()=>{};window.clearInterval(timer);window.removeEventListener('focus',focus);};
 },[api,groupId,online,selected,visible]);
 useEffect(()=>reload.current(),[signal]);

 async function send(operation:Operation){
  if(!online||lock.current)return;
  lock.current=true;setBusy(true);setPending(operation);setError('');setNotice('');
  try{
   if('create' in operation){
    const result=await api.create(operation.create);
    if(alive.current){setSelected(result.instanceId);navigation?.onCreated();setTemplateHash('');setOwners({});setDeadline('');}
   }else await api.command(operation.instanceId,operation.command);
   if(alive.current){setPending(null);setNotice('伺服器已確認。');reload.current();}
  }catch(e){
   if(alive.current){setError(runtimeError(e));if(e instanceof RuntimeError&&e.definite){setPending(null);reload.current();}}
  }finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const template=catalog?.templates.find(item=>item.hash===templateHash);
 function create(event:FormEvent){
  event.preventDefault();
  if(!template||!online||pending)return;
  const at=Date.parse(deadline);
  if(!Number.isSafeInteger(at)||at<=Date.now()||!template.ports.every(port=>Object.hasOwn(owners,port.id))){setError('請為每個欄位選擇填寫成員，並設定未來的截止時間。');return;}
  void send({create:{groupId,instanceId:crypto.randomUUID(),hash:template.hash,owners,deadline:at}});
 }
 function submit(portId:string,payload:Record<string,unknown>){
  if(!snapshot||!fresh||pending)return;
  void send({instanceId:snapshot.id,command:{operationId:crypto.randomUUID(),expectedRevision:snapshot.revision,portId,...payload}});
 }
 if(!catalog&&!(error||pending))return null;
 if(!catalog?.templates.length&&!catalog?.instances.length&&!(error||pending))return null;
 const disabled=!online||busy||!!pending;
 return <section hidden={navigation?.view==='hidden'} className="function-cards" aria-label="群組條件">
  {(list||createView)&&<div className="section-head"><h3>群組條件</h3><button type="button" className="text-button" disabled={!online} onClick={()=>reload.current()}>更新</button></div>}
  {list&&catalog?.instances.filter(item=>visibleFunction(navigation,'typed',item.id)).map(item=><FunctionListRow key={item.id} id={item.id} title={item.title} disabled={disabled} navigation={navigation} kind="typed" open={()=>{if(selected===item.id){reload.current();return;}setFresh(false);setSnapshot(null);setSelected(item.id);}}/>)} 
  {createView&&catalog?.canCreate&&catalog.templates.length>0&&<form className="function-column" onSubmit={create}>
   <label className="function-field">選擇已審查的功能<select disabled={disabled} value={templateHash} onChange={e=>{setTemplateHash(e.target.value);setOwners({});}}><option value="">請選擇</option>{catalog.templates.map(item=><option key={item.hash} value={item.hash}>{item.labels.title}</option>)}</select></label>
   {template&&<>
    {template.ports.map(port=><label className="function-field" key={port.id}>{template.labels.inputs[port.id]}的填寫成員<select required disabled={disabled} value={owners[port.id]??''} onChange={e=>setOwners({...owners,[port.id]:e.target.value})}><option value="">請選擇</option>{catalog.members.map((id,index)=><option key={id} value={id}>{id===userId?'你':`成員 ${index+1}`}</option>)}</select></label>)}
    <label className="function-field">截止時間（本機時區）<input required type="datetime-local" disabled={disabled} value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
    <button disabled={disabled}>確認建立</button>
   </>}
  </form>}
  {detail&&navigation&&<button className="text-button" disabled={disabled} onClick={navigation.onBack}>‹ 返回共享功能</button>}
  {detail&&snapshot?.id===selected&&online&&<article className="function-card">
   {fresh?(snapshot.wire?<SafeSurface wire={snapshot.wire} profile="graph" disabled onAction={()=>{}}/>:<p role="alert">共同結果暫時無法顯示。</p>):<p role="status">正在更新共同結果。</p>}
   {snapshot.own.map(port=><OwnInput key={port.id} port={port} disabled={disabled||!fresh} save={(value,share)=>submit(port.id,{value,consentToGroupResult:share})} withdraw={()=>submit(port.id,{withdrawSharing:true})}/>)}
  </article>}
  {notice&&<p role="status">{notice}</p>}
  {error&&<p role="alert">{error}</p>}
  {pending&&!busy&&<button disabled={!online} onClick={()=>void send(pending)}>以相同操作重試</button>}
 </section>;
}
