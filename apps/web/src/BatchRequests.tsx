import {useEffect,useRef,useState} from 'react';
import {runtimeApi,runtimeError,RuntimeError,type BatchJob} from './runtime-api';
import {validateTemplate} from '../../../packages/social-function-runtime/runtime.ts';
const statuses:Record<BatchJob['status'],string>={queued:'等待人工批次',running:'處理中',needs_review:'等待 Founder 審核',failed:'處理失敗',rejected:'未通過審核',published:'已發布'};
export function BatchRequests({groupId,online,onCreated}:{groupId:string;online:boolean;onCreated:(id:string)=>void}){
 const [description,setDescription]=useState('');
 const [consent,setConsent]=useState(false);
 const [jobs,setJobs]=useState<BatchJob[]>([]);
 const [error,setError]=useState('');
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 const [pending,setPending]=useState<{id:string;description:string}|null>(null);
 const [createPending,setCreatePending]=useState<{version:string;id:string;deadline:number}|null>(null);
 const mounted=useRef(true),lock=useRef(false);
 const reloadRef=useRef<()=>void>(()=>{});
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(!online||!open)return;
  let active=true,running=false;
  async function reload(){
   if(running||!active)return;running=true;
   try{const rows=await runtimeApi.batchList(groupId);if(active){setJobs(rows);setError('');}}
   catch(e){if(active){setJobs([]);setError(runtimeError(e));}}
   finally{running=false;}
  }
  reloadRef.current=()=>void reload();void reload();
  const timer=window.setInterval(()=>void reload(),15000);
  return()=>{active=false;reloadRef.current=()=>{};window.clearInterval(timer);};
 },[groupId,online,open]);
 async function submit(){
  if(!online||lock.current||(!pending&&(!consent||!description.trim())))return;
  const request=pending??{id:crypto.randomUUID(),description:description.trim()};
  setPending(request);lock.current=true;setBusy(true);setError('');
  try{await runtimeApi.batchSubmit({groupId,requestId:request.id,description:request.description,consent:true});if(!mounted.current)return;setDescription('');setConsent(false);setPending(null);reloadRef.current();}
  catch(e){if(mounted.current){setError(runtimeError(e));if(e instanceof RuntimeError&&e.definite)setPending(null);}}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 async function create(version:string){
  if(!online||lock.current||pending||(createPending&&createPending.version!==version))return;
  // 按鈕明示截止：明日同一時間，不自動發布或建立。
  const p=createPending??{version,id:crypto.randomUUID(),deadline:Date.now()+86400000};
  setCreatePending(p);lock.current=true;setBusy(true);setError('');
  try{const result=await runtimeApi.create({groupId,templateVersionId:p.version,instanceId:p.id,deadline:p.deadline});if(mounted.current){setCreatePending(null);onCreated(result.instanceId);}}
  catch(e){if(mounted.current){setError(runtimeError(e));if(e instanceof RuntimeError&&e.definite)setCreatePending(null);}}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 return <section className="notice function-create" aria-label="新功能需求">
  <button type="button" className="secondary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>新玩法・送交人工 AI 工廠</button>
  {open&&<>
   <p>只填寫功能規則，不要貼上聊天、姓名、帳號、聯絡方式、金鑰或群組資料。此文字將交給 Founder 人工審核並可能用於批次 AI。尚無自動生成服務。</p>
   <label className="function-field">新功能規則<textarea rows={4} maxLength={2000} disabled={!!pending||busy||!!createPending} value={description} onChange={e=>{setDescription(e.target.value);setConsent(false);}} placeholder="例如：閱讀挑戰，每閱讀一頁得一分，依累計分數排名"/></label>
   <label><input type="checkbox" checked={consent} disabled={!!pending||busy||!!createPending} onChange={e=>setConsent(e.target.checked)}/> 我確認僅送出上述去識別化規則，允許人工批次 AI 處理。</label>
   <button type="button" disabled={!online||busy||!!createPending||(!pending&&(!description.trim()||!consent))} onClick={()=>void submit()}>{pending?'重試同一需求':'確認送交工廠'}</button>
   {pending&&<p className="small">未確認送達，保留原識別碼供重試；切換群組或重新整理會清除本機待送紀錄。</p>}
   <div className="section-head"><h3>我的需求</h3><button className="text-button" disabled={!online} onClick={()=>reloadRef.current()}>更新進度</button></div>
   {error&&<p role="alert" className="warning">{error}（請確認無個資、群組擁有者權限與每日上限。）</p>}
   {jobs.length===0&&!error&&<p className="small">目前沒有需求。每位群組擁有者每天最多 3 筆，累計 20 筆。</p>}
   {jobs.map(j=>{
    let candidate=null;try{if(j.candidate)candidate=validateTemplate(j.candidate);}catch{/* invalid spec is not executable */}
    const metricConfig=candidate&&'metrics' in candidate.config?candidate.config:null;
    return <article key={j.id} className="function-card">
     <p>{j.description}</p><strong>{statuses[j.status]??'未知狀態'}</strong>
     {candidate&&<><h4>{candidate.title}</h4>{metricConfig&&metricConfig.metrics.map(m=><p key={m.key}>{m.label}：每單位 {m.weight/metricConfig.displayDivisor} 分；上限 {m.maxValue}</p>)}</>}
     {j.status==='published'&&j.templateVersionId&&candidate&&<button disabled={!online||busy||!!pending||!!createPending&&createPending.version!==j.templateVersionId} onClick={()=>void create(j.templateVersionId!)}>{createPending?.version===j.templateVersionId?'重試同一功能建立':'使用已發布功能（截止明天）'}</button>}
     {j.status==='published'&&!j.templateVersionId&&<p>功能版本已撤銷或不可用。</p>}
    </article>;
   })}
  </>}
 </section>;
}
