import {FunctionListRow} from './FunctionListRow';
import {visibleFunction,type FunctionNavigation} from './function-navigation';
import {useEffect,useMemo,useRef,useState} from 'react';
import {graphApi,runtimeError,RuntimeError,type GraphCatalog,type GraphSnapshot,type GraphSession,type GraphJob,type GraphMemory} from './runtime-api';
import {assessGraphRequest,outputLabels} from './graph-refinement';
import {compileExperience,graphCommandFromAction,type GraphIntent} from '../../../packages/batch-factory/card-factory.ts';
import {ProductionQuestionView} from './ProductionQuestionView';
import {SafeSurface} from './SafeSurface';
import {OneTimeSlotEdit,MemoryConsentView} from './MemoryConsentView';
type Source={id:string;text:string};
type Pending={kind:'intent';intent:GraphIntent;sessionId:string}|{kind:'job';key:string;sessionId:string}|{kind:'answer';sessionId:string;answer:unknown}|{kind:'create';sessionId:string;instanceId:string;previewHash:string}|{kind:'command';instanceId:string;command:unknown}|{kind:'submit';requestId:string;description:string}|{kind:'revise';sessionId:string;revision:number;challengeHash:string;slotId:string;value:number}|{kind:'saveMemory';instanceId:string;slotId:string;scope:'personal'|'group';expiresAt:number}|{kind:'revokeMemory';memoryId:string};
const blank:GraphCatalog={instances:[],capabilities:[],canSubmit:false};
const statuses:Record<string,string>={queued:'等待人工 AI 批次',running:'人工處理中',needs_review:'等待規格審查',published:'已審查發布',rejected:'未通過審查',failed:'處理失敗'};
export function GraphFactoryChat({groupId,userId,online,signal,source,onClose,navigation}:{groupId:string;userId:string;online:boolean;signal:number;source:Source|null;onClose:()=>void;navigation?:FunctionNavigation}){
 const navigated=!!navigation;
 const list=!navigation||navigation.view==='list'||navigation.view==='archive',detail=!navigation||navigation.view==='detail',createView=!navigation||navigation.view==='create';
 const visible=navigation?.view!=='hidden';
 const [catalog,setCatalog]=useState<GraphCatalog>(blank),[available,setAvailable]=useState(false),[jobs,setJobs]=useState<GraphJob[]>([]),[memories,setMemories]=useState<GraphMemory[]>([]),[memoryAvailable,setMemoryAvailable]=useState(false);
 const [selected,setSelected]=useState(''),[snapshot,setSnapshot]=useState<GraphSnapshot|null>(null),[fresh,setFresh]=useState(false);
 const [session,setSession]=useState<GraphSession|null>(null),[pending,setPending]=useState<Pending|null>(null),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[ack,setAck]=useState(''),[description,setDescription]=useState(''),[consent,setConsent]=useState(false);
 const [batchOpen,setBatchOpen]=useState(false),[mode,setMode]=useState<'inline'|'expanded'>('inline'),[formEpoch,setFormEpoch]=useState(0),[width,setWidth]=useState(390);
 const alive=useRef(true),lock=useRef(false),syncRef=useRef<()=>void>(()=>{}),host=useRef<HTMLDivElement>(null),seen=useRef(new Set<string>());
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  const element=host.current;if(!element)return;
  const measure=()=>setWidth(Math.max(240,Math.min(2400,Math.floor(element.clientWidth||390))));
  measure();const ro=new ResizeObserver(measure);ro.observe(element);return()=>ro.disconnect();
 },[available,detail]);
 useEffect(()=>{
  // Hidden function panels retain local drafts but perform no background Runtime reads.
  // Reopen always reconciles authority before enabling actions.
  if(!online||!visible){setFresh(false);return;}
  setFresh(false);
  let active=true,running=false,again=false;
  async function sync(){
   if(!active)return;if(running){again=true;return;}running=true;
   try{do{
    again=false;
    try{
     const c=await graphApi.catalog(groupId);if(!active)return;
     if(!Array.isArray(c.instances)||!Array.isArray(c.capabilities))throw Error('VERSION_MISMATCH');
     setCatalog(c);setAvailable(true);
     if(!active)return;
     try{const rows=await graphApi.memories(groupId);if(active){setMemories(rows);setMemoryAvailable(true);}}catch{if(active){setMemories([]);setMemoryAvailable(false);}}
     if(!active)return;
     const newItem=c.instances.find(x=>x.status!=='revoked'&&!seen.current.has(x.id));
     for(const i of c.instances)seen.current.add(i.id);
     if(!navigated&&newItem&&!selected&&!lock.current)setSelected(newItem.id);
     if(batchOpen||source||createView){try{const rows=await graphApi.jobs(groupId);if(active)setJobs(rows);}catch(e){if(active){setJobs([]);setError(runtimeError(e));}}}
     if(!active)return;
     if(selected){
      const s=await graphApi.get(selected);if(!active)return;
      if(s.id!==selected||s.groupId!==groupId)throw new RuntimeError('FORBIDDEN',true);
      setSnapshot(prev=>prev&&prev.id===s.id&&prev.projection.revision>s.projection.revision?prev:s);setFresh(true);
     }
    }catch(e){if(!active)return;setFresh(false);setSnapshot(null);setCatalog(blank);setJobs([]);setMemories([]);setMemoryAvailable(false);setError(runtimeError(e));}
   }while(active&&again);}finally{running=false;}
  }
  syncRef.current=()=>void sync();void sync();const timer=window.setInterval(()=>void sync(),15000),focus=()=>void sync();window.addEventListener('focus',focus);
  return()=>{active=false;syncRef.current=()=>{};window.clearInterval(timer);window.removeEventListener('focus',focus);};
 },[groupId,online,selected,batchOpen,source,createView,navigated,visible]);
 useEffect(()=>{syncRef.current();},[signal]);
 function choose(id:string){setSelected(id);setSnapshot(null);setFresh(false);setMode('inline');}
 async function send(p:Pending){
  if(!online||lock.current)return;
  lock.current=true;setPending(p);setBusy(true);setError('');setAck('');
  try{
   if(p.kind==='intent'||p.kind==='job'){
    const s=p.kind==='intent'?await graphApi.start(groupId,p.intent,p.sessionId):await graphApi.startJob(groupId,p.key,p.sessionId);
    if(alive.current)setSession(s);
   }else if(p.kind==='answer'){
    try{const s=await graphApi.answer(p.sessionId,p.answer);if(alive.current)setSession(s);}
    catch(e){if(e instanceof RuntimeError&&e.code==='REVISION_CONFLICT'){const s=await graphApi.session(p.sessionId);if(alive.current){setSession(s);setError('已重新讀取確認狀態，請核對。');}}else throw e;}
   }else if(p.kind==='revise'){
    const s=await graphApi.reviseSlot(p.sessionId,p.revision,p.challengeHash,p.slotId,p.value);if(alive.current)setSession(s);
   }else if(p.kind==='saveMemory'){
    await graphApi.saveMemory(p.instanceId,p.slotId,p.scope,p.expiresAt);if(alive.current)setAck('伺服器已確認保存偏好。');
   }else if(p.kind==='revokeMemory'){
    await graphApi.revokeMemory(p.memoryId);if(alive.current)setAck('伺服器已確認撤銷偏好。');
   }else if(p.kind==='create'){
    const s=await graphApi.create(p.sessionId,p.instanceId,p.previewHash);if(alive.current){setSession(null);choose(s.instanceId);setAck('伺服器已確認建立功能，尚未替任何人加入。');onClose();navigation?.onCreated();}
   }else if(p.kind==='command'){
    const s=await graphApi.command(p.instanceId,p.command);if(alive.current){setAck('伺服器已確認版本 '+s.revision);setFresh(false);setFormEpoch(x=>x+1);}
   }else if(p.kind==='submit'){
    await graphApi.submit(groupId,p.requestId,p.description);if(alive.current){setDescription('');setConsent(false);setBatchOpen(true);setAck('需求已送達，等待人工處理，尚未發布。');}
   }
   if(alive.current){setPending(null);syncRef.current();}
  }catch(e){
   if(alive.current){setError(runtimeError(e));if(e instanceof RuntimeError&&e.definite&&e.code!=='RATE_LIMITED'){setPending(null);if(['FORBIDDEN','UNAUTHENTICATED','TEMPLATE_REVOKED','REVISION_CONFLICT'].includes(e.code)){setFresh(false);setSession(null);syncRef.current();}}}
  }finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function act(action:unknown){
  if(!snapshot||!fresh||pending||lock.current||!online)return;
  try{const command=graphCommandFromAction({instanceId:snapshot.id,operationId:crypto.randomUUID(),expectedRevision:snapshot.projection.revision},action);void send({kind:'command',instanceId:snapshot.id,command});}
  catch{setError('請確認輸入值及合法操作。');}
 }
 const assessment=useMemo(()=>source?assessGraphRequest(source.text,catalog.capabilities):null,[source,catalog.capabilities]);
 const typedIntent=assessment?.intent;
 const rendered=useMemo(()=>snapshot&&detail?compileExperience(snapshot.id,snapshot.projection,{viewerId:userId,width,fontScale:1,mode}):null,
  [snapshot,detail,userId,width,mode]);
 const blocked=!online||busy||!!pending;
 // Old deployed Edge lacks graph API: fail closed without disabling existing messenger.
 if(!available)return null;
 return <section hidden={navigation?.view==='hidden'} className="function-cards" aria-label="功能建議與申請">
  {(list||createView)&&<div className="section-head"><h3>{createView?'功能建議與申請':'共同目標與排名'}</h3><button className="text-button" disabled={!online} onClick={()=>syncRef.current()}>更新</button></div>}
  {createView&&assessment&&!session&&<div className="notice function-create"><h3>從這則訊息找功能</h3>
   {assessment.status!=='none'&&assessment.topics.length>0&&<p>相關主題 {assessment.topics.map(({capability})=>capability.metricLabel).join('、')}</p>}
   {typedIntent&&<><p>核對要顯示的結果 {typedIntent.required.map(result=>outputLabels[result]).join('、')}（{typedIntent.unit}）</p>
    <button disabled={blocked} onClick={()=>void send({kind:'intent',intent:typedIntent,sessionId:crypto.randomUUID()})}>
     {assessment.status==='direct'?'核對需求與規則':'檢查可否客製'}
    </button></>}
   {assessment.status==='none'&&<p>這則訊息沒有可確認的功能需求。</p>}
   {assessment.status==='clarify'&&<p>結果或條件尚不明確。請補充需求，或手動申請新玩法。</p>}
   {assessment.status==='batch'&&<><p>這項需求需要透過新玩法申請審查。</p>
    {catalog.canSubmit&&!navigation&&!batchOpen&&<button disabled={blocked} onClick={()=>setBatchOpen(true)}>填寫批次需求</button>}</>}
  </div>}
  {createView&&session&&<div className="notice function-create">
   <div className="section-head"><h3>本次功能確認</h3><button className="text-button" disabled={busy||!!pending} onClick={()=>setSession(null)}>取消本次預覽</button></div>
   {session.question&&<ProductionQuestionView key={session.hash} question={session.question} disabled={blocked} onAnswer={value=>void send({kind:'answer',sessionId:session.sessionId,answer:{revision:session.revision,challengeHash:session.hash,questionId:session.question!.id,value}})}/>}
   {session.preview&&<section className="production-question" aria-label="本次功能預覽"><h2>{session.preview.summary.title}</h2><p>紀錄：{session.preview.summary.metric.label}，每筆上限 {session.preview.summary.metric.maxValue} {session.preview.summary.metric.unit}</p><p>結果：{session.preview.summary.results.map(r=>r.label).join('、')}</p>{session.preview.summary.slots.map(s=><div key={session.preview!.hash+':'+s.id}><p>目標：{session.preview!.values[s.id]} {s.unit}（{session.preview!.sources[s.id]==='memory'?'沿用已批准偏好':'本次提供'}）</p>{memoryAvailable&&<OneTimeSlotEdit label="目標" value={session.preview!.values[s.id]!} unit={s.unit} min={s.min} max={s.max} disabled={blocked} onSave={value=>void send({kind:'revise',sessionId:session.sessionId,revision:session.revision,challengeHash:session.hash,slotId:s.id,value})}/>}</div>)}<p>截止：{new Date(session.preview.deadline).toLocaleString('zh-TW')}</p><p>建立不代表其他成員已加入。</p><button disabled={blocked} onClick={()=>void send({kind:'create',sessionId:session.sessionId,instanceId:crypto.randomUUID(),previewHash:session.preview!.hash})}>確認建立功能</button></section>}
   {session.customization&&<div>
    <p>可以組合既有原語產生待審規格。通過審查及發布後才可建立功能。</p>
    <p>結果 {session.customization.candidate.spec.results.map(result=>result.label).join('、')}</p>
    <a download={session.customization.candidate.spec.templateKey+'.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(session.customization.candidate,null,2))}>下載待審規格</a>
   </div>}
   {session.status==='needs_batch'&&!session.customization&&<><p>現有規則無法滿足需求，可以申請新玩法。</p>
    {catalog.canSubmit&&!navigation&&!batchOpen&&<button disabled={blocked} onClick={()=>setBatchOpen(true)}>填寫批次需求</button>}</>}
  </div>}
  {createView&&(!navigation&&<button className="secondary" aria-expanded={batchOpen} onClick={()=>setBatchOpen(x=>!x)}>新玩法／我的批次需求</button>)}
  {createView&&(batchOpen||!!navigation)&&<section className="notice function-create" aria-label="申請新玩法">
   {catalog.canSubmit?<><p>請自行填寫去識別化的功能規則，不會自動複製聊天。申請會由人工處理及審查，通過後才可使用。</p><label className="function-field">新功能規則<textarea rows={4} maxLength={2000} value={description} disabled={blocked} onChange={e=>{setDescription(e.target.value);setConsent(false);}}/></label><label><input type="checkbox" checked={consent} disabled={blocked} onChange={e=>setConsent(e.target.checked)}/> 同意送出上述去識別規則；沒有姓名、聯絡方式、帳號或私人對話。</label><button disabled={blocked||!consent||!description.trim()} onClick={()=>void send({kind:'submit',requestId:crypto.randomUUID(),description:description.trim()})}>提交新玩法申請</button><p className="small">每人每日最多3筆，累計20筆。尚未接自動模型 API。</p></>:<p>目前僅群組擁有者可送交新規則。成員可使用已審查規則。</p>}
   {jobs.map(j=><article className="function-card" key={j.id}><p>{j.description}</p><strong>{statuses[j.status]??'未知狀態'}</strong>{j.status==='published'&&j.candidate&&<><h4>{j.candidate.spec.title}</h4><button disabled={blocked||!!session} onClick={()=>void send({kind:'job',key:j.id,sessionId:crypto.randomUUID()})}>核對並使用已發布規則</button></>}</article>)}
  </section>}
  {list&&<div className="function-list">{catalog.instances.filter(i=>visibleFunction(navigation,'graph',i.id)).map(i=><FunctionListRow key={i.id} id={i.id} title={i.title+(i.status==='revoked'?'（已撤銷）':'')} disabled={blocked} openDisabled={i.status==='revoked'} open={()=>choose(i.id)} navigation={navigation} kind="graph"/>)}</div>}
  <div ref={host}>{detail&&selected&&<div className="function-card"><div className="section-head"><small>共享版本 {snapshot?.projection.revision??'—'}</small><button className="text-button" disabled={blocked} onClick={()=>{choose('');navigation?.onBack();}}>‹ 返回共享功能</button></div>
   {snapshot&&<><p className="small">截止：{new Date(snapshot.deadline).toLocaleString('zh-TW')}</p><button className="text-button" onClick={()=>setMode(m=>m==='inline'?'expanded':'inline')}>{mode==='inline'?'展開詳細結果':'收起詳細結果'}</button></>}
   {rendered?.status==='pass'?<div className="graph-card"><SafeSurface key={selected+':'+formEpoch} profile="graph" wire={rendered.wire} visuals={rendered.visuals} disabled={blocked||!fresh} onAction={act}/></div>:<p role="status">尚未取得可用介面。</p>}
  </div>}</div>
  {detail&&memoryAvailable&&<MemoryConsentView key={selected||groupId} options={snapshot?.memoryOptions??[]} memories={memories} disabled={blocked||!fresh&&!!selected} onSave={(slotId,scope,days)=>{if(snapshot&&fresh)void send({kind:'saveMemory',instanceId:snapshot.id,slotId,scope,expiresAt:Date.now()+days*86400000});}} onRevoke={memoryId=>void send({kind:'revokeMemory',memoryId})}/>}
  {error&&<p role="alert" className="warning">{error}</p>}{ack&&<p role="status" className="notice">{ack}</p>}
  {pending&&<div className="warning"><p>{busy?'等待伺服器確認':'未確認結果；可用原識別碼重試。'}</p><button disabled={!online||busy} onClick={()=>void send(pending)}>重試相同操作</button><button className="text-button" disabled={busy} onClick={()=>{if(window.confirm('放棄本機待確認紀錄不會撤銷已提交的操作。確定？')){setPending(null);syncRef.current();}}}>放棄本機待確認</button></div>}
 </section>;
}
