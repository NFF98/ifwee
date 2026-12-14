import {FunctionListRow} from './FunctionListRow';
import {visibleFunction,type FunctionNavigation} from './function-navigation';
import {useEffect,useRef,useState} from 'react';
import {adaptSurface,commandFromAction} from '../../../packages/a2ui-adapter/adapter.ts';
import type {Command} from '../../../packages/social-function-runtime/runtime.ts';
import {runtimeApi,RuntimeError,runtimeError,type Catalog,type Snapshot,type DerivedRequest} from './runtime-api';
import {SafeSurface} from './SafeSurface';
import {draftConfig,type ChatDraft} from './chat-draft';
type Pending={kind:'create';request:DerivedRequest}|{kind:'command';request:Command};
const blank:Catalog={templates:[],instances:[]};
const blocked=(e:unknown)=>e instanceof RuntimeError&&['FORBIDDEN','UNAUTHENTICATED','TEMPLATE_REVOKED','NOT_FOUND'].includes(e.code);
function localDeadline(){const d=new Date(Date.now()+86400000);const local=new Date(d.getTime()-d.getTimezoneOffset()*60000);return local.toISOString().slice(0,16);}
export function FunctionCards({groupId,userId,online,signal,source,onClose,navigation}:{groupId:string;userId:string;online:boolean;signal:number;source:{id:string;draft:ChatDraft|null}|null;onClose:()=>void;navigation?:FunctionNavigation}){
 const navigated=!!navigation;
 const list=!navigation||navigation.view==='list'||navigation.view==='archive',detail=!navigation||navigation.view==='detail',createView=!navigation||navigation.view==='create';
 const visible=navigation?.view!=='hidden';
 const [catalog,setCatalog]=useState<Catalog>(blank);
 const [selected,setSelected]=useState('');
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [catalogError,setCatalogError]=useState('');
 const [cardError,setCardError]=useState('');
 const [actionError,setActionError]=useState('');
 const [ack,setAck]=useState('');
 const [deadline,setDeadline]=useState(localDeadline);
 const [draft,setDraft]=useState<ChatDraft|null>(null);
 useEffect(()=>{setDraft(source?.draft?structuredClone(source.draft):null);setDeadline(localDeadline());},[source]);
 const [pending,setPending]=useState<Pending|null>(null);
 const [busy,setBusy]=useState(false);
 const [fresh,setFresh]=useState(false);
 const [formEpoch,setFormEpoch]=useState(0);
 const syncRef=useRef<()=>void>(()=>{});
 const lock=useRef(false);
 const seenInstances=useRef(new Set<string>());
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 // 同一 group channel 的 revision-only 通知只觸發權威 GET；離線/失權時停止操作。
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
   try{
    do{
     again=false;
     try{
      const c=await runtimeApi.catalog(groupId);
      if(!active)return;
      const newCard=c.instances.find(i=>i.status!=='revoked'&&!seenInstances.current.has(i.id));
      for(const i of c.instances)seenInstances.current.add(i.id);
      // 初次/新共享實例可直接看見；只讀取，永不代替本人操作或重開已關閉的舊卡。
      if(!navigated&&newCard&&!selected&&!lock.current){setSelected(newCard.id);setSnapshot(null);setFresh(false);}
      setCatalog(c);setCatalogError('');
     }catch(e){
      if(!active)return;setCatalogError(runtimeError(e));setFresh(false);
      if(blocked(e)){setCatalog(blank);setSnapshot(null);setSelected('');return;}
     }
     if(selected){
      try{
       const s=await runtimeApi.get(selected);
       if(!active)return;
       if(s.groupId!==groupId||s.id!==selected)throw new RuntimeError('FORBIDDEN',true);
       setSnapshot(prev=>prev&&prev.id===s.id&&prev.projection.revision>s.projection.revision?prev:s);
       setCardError('');setFresh(true);
      }catch(e){if(!active)return;setCardError(runtimeError(e));setFresh(false);if(blocked(e))setSnapshot(null);}
     }
    }while(active&&again);
   }finally{running=false;}
  }
  syncRef.current=()=>void sync();void sync();
  const timer=window.setInterval(()=>void sync(),15000);
  const focus=()=>void sync();window.addEventListener('focus',focus);
  return()=>{active=false;syncRef.current=()=>{};window.clearInterval(timer);window.removeEventListener('focus',focus);};
 },[groupId,selected,online,navigated,visible]);
 useEffect(()=>{syncRef.current();},[signal]);
 function choose(id:string){setSelected(id);setSnapshot(null);setFresh(false);setCardError('');setAck('');setActionError('');}
 async function transmit(p:Pending){
  if(!online||lock.current)return;
  lock.current=true;setBusy(true);setActionError('');setAck('');
  try{
   if(p.kind==='create'){
    const result=await runtimeApi.createDerived(p.request);
    if(!mounted.current)return;
    choose(result.instanceId);onClose();navigation?.onCreated();setAck('聊天衍生功能已建立。');
   }else{
    const result=await runtimeApi.command(p.request);
    if(!mounted.current)return;
    setAck('伺服器已確認操作（版本 '+result.revision+'）。');
    setFresh(false);setFormEpoch(x=>x+1);
   }
   setPending(null);syncRef.current();
  }catch(e){
   if(!mounted.current)return;
   setActionError(runtimeError(e));
   if(e instanceof RuntimeError&&e.definite){setPending(null);setFresh(false);if(blocked(e))setSnapshot(null);syncRef.current();}
   // 網路/5xx 可能已提交：保留原 ID 及原 payload，絕不暗中重送或更換意圖。
  }finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 function create(){
  if(pending||lock.current||!online)return;
  if(!draft)return;
  const id=capability?.id;
  const ms=new Date(deadline).getTime();
  if(!id||!Number.isSafeInteger(ms)||ms<=Date.now()){setActionError('請確認網路及未來的截止時間。');return;}
  try{const data=draftConfig(draft);const p:Pending={kind:'create',request:{groupId,templateVersionId:id,instanceId:crypto.randomUUID(),deadline:ms,...data}};setPending(p);void transmit(p);}catch{setActionError('請確認所有必要參數，系統不會自行補猜費用、人數或計分。');}
 }
 function act(action:unknown){
  if(!snapshot||!fresh||!online||pending||lock.current)return;
  try{
   const command=commandFromAction(snapshot.template,{instanceId:snapshot.id,expectedRevision:snapshot.projection.revision,operationId:crypto.randomUUID()},action);
   const p:Pending={kind:'command',request:command};setPending(p);void transmit(p);
  }catch(e){setActionError(e instanceof Error&&e.message==='INVALID_INPUT'?'請確認輸入值及條件。':'此動作不受支援。');}
 }
 const capability=catalog.templates.find(t=>draft&&('metrics' in t.spec.config)===(draft.kind==='challenge')&&t.spec.templateKey===(draft.kind==='challenge'?'sport_challenge':'conditional_activity'));
 let wire:unknown=null;
 if(snapshot){try{wire=adaptSurface(snapshot.id,snapshot.template,snapshot.projection,snapshot.myCondition,{viewerId:userId,canConfigure:snapshot.ownerId===userId});}catch{/* safe fallback */}}
 return <section hidden={navigation?.view==='hidden'} className="function-cards" aria-label="共享功能">
  {list&&<div className="section-head"><h3>活動與競賽</h3><button className="text-button" disabled={!online} onClick={()=>syncRef.current()}>更新功能</button></div>}
  {catalogError&&<p className="warning" role="alert">{catalogError}</p>}
  {createView&&source&&<div className="notice function-create">
   <div className="section-head"><h3>從聊天建立功能</h3><button className="text-button" disabled={!!pending||busy} onClick={onClose}>關閉預覽</button></div>
   {!draft?<p>這則訊息超出目前本地辨識能力，沒有建立任何卡片。新玩法需要批次 AI 生成與人工驗證；請使用下方的新玩法申請。</p>:<>
   <p>這是從訊息抽取的草稿，不是固定功能選單。請補齊未確認欄位，再建立。</p>
   <label className="function-field">功能名稱<input value={draft.title} maxLength={100} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
   {draft.kind==='activity'?<>
    <label className="function-field">總費用（日圓）<input inputMode="numeric" value={draft.totalCost} onChange={e=>setDraft({...draft,totalCost:e.target.value})}/></label>
    <label className="function-field">最少人數<input inputMode="numeric" value={draft.minParticipants} onChange={e=>setDraft({...draft,minParticipants:e.target.value})}/></label>
    <label className="function-field">最多人數<input inputMode="numeric" value={draft.maxParticipants} onChange={e=>setDraft({...draft,maxParticipants:e.target.value})}/></label>
   </>:<>
    <label className="function-field">紀錄項目<input value={draft.metricLabel} onChange={e=>setDraft({...draft,metricLabel:e.target.value})}/></label>
    <label className="function-field">紀錄單位<input value={draft.metricUnit} onChange={e=>setDraft({...draft,metricUnit:e.target.value})}/></label>
    <label className="function-field">每單位得分<input inputMode="decimal" value={draft.pointsPerUnit} onChange={e=>setDraft({...draft,pointsPerUnit:e.target.value})}/></label>
    <label className="function-field">每次紀錄上限（可修改的安全上限）<input inputMode="numeric" value={draft.maxValue} onChange={e=>setDraft({...draft,maxValue:e.target.value})}/></label>
   </>}
   <label className="function-field">截止時間（暫定明天，可修改）<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)} disabled={!!pending||busy||!online}/></label>
   {!capability&&!catalogError&&<p role="status">等待可用執行能力…</p>}
   <button type="button" disabled={!online||!!pending||busy||!capability||!!catalogError} onClick={create}>確認建立聊天衍生功能</button>
   </>}
  </div>}
  {list&&catalog.instances.filter(i=>visibleFunction(navigation,'legacy',i.id)).length===0&&!catalogError&&<p className="small">群組還沒有共享功能。</p>}
  {list&&<div className="function-list">{catalog.instances.filter(i=>visibleFunction(navigation,'legacy',i.id)).map(i=><FunctionListRow key={i.id} id={i.id} title={i.title+(i.status==='revoked'?'（已撤銷）':'')} disabled={!!pending||busy||!online} open={()=>choose(i.id)} navigation={navigation} kind="legacy"/>)}</div>}
  {detail&&selected&&<div className="function-card">
   <div className="section-head"><small>功能版本 {snapshot?.projection.revision??'—'}</small><button className="text-button" disabled={!!pending||busy} onClick={()=>{choose('');navigation?.onBack();}}>‹ 返回共享功能</button></div>
   {cardError&&<p role="alert" className="warning">{cardError}</p>}
   {!snapshot&&!cardError&&<p role="status">讀取功能中…</p>}
   {snapshot&&<><p className="small">截止：{new Date(snapshot.deadline).toLocaleString('zh-TW')} · 未送草稿僅本機，版本更新時會重置。</p>
    {!fresh&&<p className="small">尚未取得最新狀態，暫停操作。</p>}
    <SafeSurface key={snapshot.id+':'+snapshot.projection.revision+':'+snapshot.projection.status+':'+formEpoch} wire={wire} disabled={!online||!fresh||!!pending||busy||snapshot.projection.status==='expired'} onAction={act}/>
   </>}
  </div>}
  {ack&&<p role="status" className="notice">{ack}</p>}
  {actionError&&<p role="alert" className="warning">{actionError}</p>}
  {pending&&<div className="warning"><p>{busy?'等待伺服器確認…':'操作尚未確認；可用原識別碼重試。'}</p><button disabled={!online||busy} onClick={()=>void transmit(pending)}>以相同識別碼重試功能操作</button><button className="text-button" disabled={busy} onClick={()=>{if(window.confirm('操作可能已成功，放棄本機待確認紀錄不會撤銷伺服器操作。確定？')){setPending(null);setFresh(false);syncRef.current();}}}>放棄本機待確認紀錄</button></div>}
  <p className="small">切換群組、重新整理或登出會清除本機未確認操作；已提交的伺服器紀錄不會撤銷。</p>
 </section>;
}
