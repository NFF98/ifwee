import {useEffect,useId,useRef,useState,type FormEvent} from 'react';
import type {RoundView} from '../../../packages/social-function-runtime/cooperation-round-host.ts';
import {cooperationApi,runtimeError,RuntimeError} from './runtime-api';
import {CompositionInputFields} from './CooperationComposition';
import {compilePromise} from '../../../packages/cooperation-intelligence/promise-semantics.ts';
import {useCooperationRead,useCooperationRetry} from './use-cooperation-read';

type InputMode = 'private'|'share'|'withdraw';
type Operation = {action:string;body:Record<string,unknown>};
const stageText:Record<RoundView['stage'],string>={
 pending:'正在產生這一版共用方案。',
 collecting:'等待更多成員分享條件。',
 conditional:'有條件可能達成，仍需確認參與意願。',
 unknown:'目前無法確認是否可行。',
 'bounded-infeasible':'依照目前共享的條件，找不到符合所有條件的方案。',
 feasible:'已找到符合共享條件的方案。',
 confirming:'等待所有受影響的成員確認這一版方案。',
 committed:'所有受影響的成員已承諾，可以回報履行。',
 completed:'所有受影響的成員均已回報履行。',
 disputed:'有人對履行提出異議，合作尚未達成。',
};

export function CooperationRound({groupId,roundId,userId,online,revision,recovery,onCompleted,audience}:{
 groupId:string;roundId:string;userId:string;online:boolean;revision:number;recovery:number;
 onCompleted?:()=>void;audience:number|null;
}){
 const [view,setView]=useState<RoundView>();
 const [checkedRecovery,setCheckedRecovery]=useState(-1);
 const [readError,setReadError]=useState('');
 const [writeError,setWriteError]=useState('');
 const [pending,setPending]=useState<Operation>();
 const [busy,setBusy]=useState(false);
 const [awaitingSnapshot,setAwaitingSnapshot]=useState(false);
 // Private writes need not advance the public revision. Fence both versions.
 const requiredSnapshot=useRef<{revision:number;privateRevision:number}|null>(null);
 const lastSnapshot=useRef<{revision:number;privateRevision:number}|null>(null);
 const [rewardSkipped,setRewardSkipped]=useState(false);
 const [editing,setEditing]=useState(false);
 const [suggestion,setSuggestion]=useState<{item:number;count:number}|{task:number}>();
 const [dismissedDiscovery,setDismissedDiscovery]=useState(false);
 const [inputStatus,setInputStatus]=useState('');
 const editorId=useId();
 const editorToggle=useRef<HTMLButtonElement>(null);
 const editorRegion=useRef<HTMLDivElement>(null);
 const returnFocus=useRef(false);
 const writing=useRef(false);
 const retry=useCooperationRetry();
 const {stale:reading,invalidate}=useCooperationRead({
  key:userId+':'+groupId+':round:'+roundId,action:'cooperation_round_get',online,audience,
  read:async signal=>({snapshot:await cooperationApi.round(groupId,roundId,{actor:userId,signal}),recovery}),
  accept({snapshot,recovery:readRecovery}){
   const version={revision:snapshot.revision,privateRevision:snapshot.mine?.privateRevision??0};
   const covers=(floor:{revision:number;privateRevision:number}|null)=>
    !floor||(version.revision>=floor.revision&&version.privateRevision>=floor.privateRevision);
   // Never apply an in-flight pre-write response over an acknowledged write.
   if(version.revision<revision||readRecovery!==recovery||!covers(lastSnapshot.current)||!covers(requiredSnapshot.current))
    throw new RuntimeError('PREVIEW_PENDING',true,400);
   lastSnapshot.current=version;
   if(requiredSnapshot.current){requiredSnapshot.current=null;setAwaitingSnapshot(false);}
   if(snapshot.stage==='completed'&&view?.stage!=='completed')onCompleted?.();
   setView(snapshot);setCheckedRecovery(readRecovery);setReadError('');
   // Keep real private/input state visible while the shared preview computes.
   if(snapshot.stage==='pending')throw new RuntimeError('PREVIEW_PENDING',true,750);
  },
  reject(error){
   if(error instanceof RuntimeError&&['FORBIDDEN','EXPIRED','UNAUTHENTICATED','NOT_FOUND'].includes(error.code))setView(undefined);
   setReadError(error instanceof RuntimeError&&error.code==='PREVIEW_PENDING'?'':runtimeError(error));
  },
 });
 const stale=reading||checkedRecovery!==recovery||(view?.revision??-1)<revision;
 const lastNotice=useRef({revision,recovery});
 useEffect(()=>{
  const previous=lastNotice.current;
  lastNotice.current={revision,recovery};
  if(previous.revision!==revision||previous.recovery!==recovery)
   invalidate(false,previous.recovery!==recovery);
 },[revision,recovery,invalidate]);

 useEffect(()=>{
  if(!online||!view?.inquiryRefresh)return;
  const boundary=view.inquiryRefresh;
  const delay=boundary.at-boundary.serverNow;
  if(delay>2147483647)return; // The existing fallback poll will revisit distant windows.
  const timer=window.setTimeout(()=>{
   setView(current=>current===view?{...view,inquiryRefresh:undefined,myQuestion:null,compositionQuestion:undefined}:current);
   invalidate(true);
  },Math.max(0,delay));
  return ()=>window.clearTimeout(timer);
 },[online,view,invalidate]);

 useEffect(()=>{
  if(editing)editorRegion.current?.focus();
 },[editing]);
 useEffect(()=>{
  if(!editing&&returnFocus.current&&!busy){
   returnFocus.current=false;
   if(document.activeElement===document.body)editorToggle.current?.focus();
  }
 },[busy,editing]);

 async function send(operation:Operation){
  if(!online||writing.current||requiredSnapshot.current||!retry.allowed())return;
  const mode=operation.action==='input'?operation.body.mode:undefined;
  if(mode){returnFocus.current=true;setInputStatus('');}
  writing.current=true;setBusy(true);setPending(operation);setWriteError('');
  try{
   const receipt=await cooperationApi.roundCommand(groupId,roundId,operation.action,operation.body);
   const changesMine=operation.action==='input'||operation.action==='answer'||operation.action==='defer';
   const previous=lastSnapshot.current;
   const ownFloor=changesMine&&typeof operation.body.privateRevision==='number'
    ?operation.body.privateRevision+1:previous?.privateRevision??0;
   const floor={revision:receipt.revision,privateRevision:ownFloor};
   if(!previous||previous.revision<floor.revision||previous.privateRevision<floor.privateRevision){
    requiredSnapshot.current=floor;setAwaitingSnapshot(true);
   }
   setPending(undefined);setEditing(false);
   if(mode)setInputStatus(mode==='private'?'已僅保存給自己。':mode==='withdraw'?'已撤回分享。':'已分享你的條件。');
  }catch(error){
   returnFocus.current=false;
   retry.defer(error);
   if(error instanceof RuntimeError&&error.definite&&error.code!=='RATE_LIMITED')setPending(undefined);
   setWriteError(runtimeError(error));
  }finally{
   writing.current=false;setBusy(false);invalidate(true);
  }
 }
 function makeInput(mode:InputMode,value?:Record<string,unknown>){
  if(!view||!online||busy||pending||readError||requiredSnapshot.current)return;
  // Send the explicitly submitted value with its displayed revisions.
  // The existing SQL guards decide whether the exact operation is still valid.
  void send({action:'input',body:{expectedRevision:view.revision,operationId:crypto.randomUUID(),
   privateRevision:view.mine?.privateRevision??0,mode,...(value?{value}:{})}});
 }
 function planAction(action:string,digest=view?.plan?.digest){
  if(!view||!digest||stale)return;
  void send({action,body:{expectedRevision:view.revision,operationId:crypto.randomUUID(),digest}});
 }
 function inquiryAnswer(answer?:boolean|number){
  if(!view)return;
  void send({action:answer===undefined?'defer':'answer',body:{operationId:crypto.randomUUID(),expectedRevision:view.revision,
   privateRevision:view.mine?.privateRevision??0,...(answer!==undefined?{answer}:{})}});
 }
  // Opening a local draft performs no write or commitment. Keep it reachable
 // during background reconciliation; post-write acknowledgement requires a fresh snapshot.
 const editDisabled=busy||awaitingSnapshot||!online||Boolean(pending)||Boolean(readError);
 const disabled=editDisabled||stale;
 // A computed feasible preview is not a selected plan. A personal input is
 // independent until selection; the server rejects incompatible transitions.
 const independentInput=!!view&&['pending','collecting','conditional','unknown','bounded-infeasible','feasible'].includes(view.stage);
 const inputDisabled=editDisabled||(stale&&!independentInput);
 // Confirm/refuse/fulfill/dispute still require the exact selected plan digest,
 // displayed revision, and actor. The SQL rejects a replaced plan.
 const selectedPlanDisabled=editDisabled||stale;
 if(!view)return <p className="small" role="status">{readError||(!online?'連線後可查看合作。':'正在讀取合作…')}</p>;
 const finished=view.stage==='completed';
 const committed=view.stage==='committed'||view.stage==='disputed';
 const people=new Map(view.members.map(({id,name})=>[id,name==='IFWEE 使用者'?'成員 '+id.slice(0,6):name]));
 const question=view.compositionQuestion;
 const goal=view.goal;
 const offer=question?.offer;
 const offerLabel=goal.kind==='composition'&&offer?
  (offer.kind==='resource'?goal.items[offer.item]?.label:goal.tasks[offer.task]?.label):undefined;
 return <section aria-label="合作詳情">
  <p role="status">{awaitingSnapshot?'已收到操作結果，正在同步最新版本…':
   view.stage==='pending'?stageText.pending:stale?'正在同步最新合作版本…':stageText[view.stage]}</p>
  <p>{view.goal.kind==='resource'?`共同需要 ${view.goal.amount} 份「${view.goal.name}」`:
   view.goal.kind==='meeting'?`找出全員都能出席的 ${view.goal.duration} 分鐘`:
   view.goal.kind==='composition'?`協調 ${view.goal.items.length} 項資源及 ${view.goal.tasks.length} 件工作`:
   `${view.goal.minParticipants}～${view.goal.maxParticipants} 位參與者，總費用 ${view.goal.totalCost}`}</p>
  {readError&&<p role="alert">{readError}</p>}
  {writeError&&<p role="alert">{writeError}</p>}
  <div role="status">{inputStatus}</div>
  {pending&&!busy&&<button type="button" disabled={!online||retry.waiting} onClick={()=>void send(pending)}>重試合作操作</button>}
  {!finished&&!committed&&<button ref={editorToggle} type="button" className="text-button" disabled={editDisabled}
   aria-expanded={editing} aria-controls={editing?editorId:undefined}
   onClick={()=>{setSuggestion(undefined);setEditing(next=>!next);}}>{editing?'收起我的條件':'填寫我的條件'}</button>}
  {!editing&&!dismissedDiscovery&&view.discovery&&<section aria-label="自願協助">
   <h4>你有條件能幫忙嗎？</h4>
   {view.discovery.kind==='resource'&&<button type="button" className="text-button" disabled={disabled} onClick={()=>{
    if(view.discovery?.kind!=='resource')return;
    setSuggestion({item:0,count:view.discovery.suggestedAmount});setEditing(true);
   }}>看看能否提供 {view.discovery.suggestedAmount} 份</button>}
   {view.discovery.kind==='composition'&&view.goal.kind==='composition'&&view.discovery.options.map(option=>{
    const label=view.goal.kind==='composition'?view.goal.items[option.item]?.label:'';
    return <button key={option.item} type="button" className="text-button" disabled={disabled} onClick={()=>{
     setSuggestion(option);setEditing(true);
    }}>看看能否提供 {option.count} 份「{label}」</button>;
   })}
   {view.discovery.kind==='composition'&&view.goal.kind==='composition'&&view.discovery.tasks?.map(task=>{
    const label=view.goal.kind==='composition'?view.goal.tasks[task]?.label:'';
    return <button key={task} type="button" className="text-button" disabled={disabled} onClick={()=>{
     setSuggestion({task});setEditing(true);
    }}>看看能否處理「{label}」</button>;
   })}
   <button type="button" className="text-button" onClick={()=>setDismissedDiscovery(true)}>暫不協助</button>
  </section>}
  {!finished&&view.mine?.shared&&<button type="button" className="text-button" disabled={editDisabled}
   onClick={()=>makeInput('withdraw')}>撤回我的分享</button>}
  {editing&&!committed&&!finished&&<div id={editorId} ref={editorRegion} tabIndex={-1} role="group" aria-label="我的條件">{view.goal.kind==='composition'
   ?<CompositionInputFields key={view.mine?.privateRevision??0} goal={view.goal} members={view.members} disabled={inputDisabled} send={makeInput}
     initial={view.mine?.value.kind==='composition'?view.mine.value:undefined} suggestion={suggestion} knowledge={view.promiseKnowledge}/>
   :<InputForm key={view.mine?.privateRevision??0} view={view} disabled={inputDisabled} send={makeInput}
    suggestedAmount={suggestion&&'count' in suggestion?suggestion.count:undefined}/>}</div>}
  {!editing&&view.myQuestion&&<Question partialAmount={view.myQuestion.partialAmount} disabled={disabled} onLater={()=>void send({action:'defer',body:{
   operationId:crypto.randomUUID(),expectedRevision:view.revision,privateRevision:view.mine?.privateRevision??0}})}
   onOther={()=>{setSuggestion(undefined);setEditing(true);}}
   onAnswer={answer=>void send({action:'answer',body:{answer,operationId:crypto.randomUUID(),
    expectedRevision:view.revision,privateRevision:view.mine?.privateRevision??0}})}/>}
  {!editing&&question&&offerLabel&&<section aria-label="合作條件詢問">
   <h4>{offer?.kind==='task'?`你能在已分享的時段處理「${offerLabel}」嗎？`:`你能提供多少份「${offerLabel}」？`}</h4>
   {question.answers.map(answer=><button key={String(answer)} type="button" disabled={disabled} onClick={()=>inquiryAnswer(answer)}>
    {answer===false?'這次無法協助':answer===true?'我可以處理':`我可以提供 ${answer} 份`}
   </button>)}
   <button type="button" className="text-button" disabled={disabled} onClick={()=>inquiryAnswer()}>稍後再決定</button>
  </section>}
  {view.inquiryAvailableAt!==undefined&&<p className="small">下一次可詢問時間為 {new Date(view.inquiryAvailableAt).toLocaleString('zh-TW')}。</p>}
  {view.plan&&<div>
   <h4>{view.stage==='feasible'?'可行方案':'已選方案'}</h4>
   {view.plan.scheduled&&<p>{new Date(view.plan.scheduled.start*60000).toLocaleString('zh-TW')} ～ {new Date(view.plan.scheduled.end*60000).toLocaleTimeString('zh-TW')}</p>}
   <CompositionSteps steps={view.plan.steps} people={people}/>
   {view.plan.assignments.length>0&&<ul>{view.plan.assignments.map(({actor,amount})=><li key={actor}>
    {people.get(actor)??'成員'} · {view.goal.kind==='resource'?`提供 ${amount} 份`:`分攤 ${amount}`}
   </li>)}</ul>}
   {view.stage!=='feasible'&&<p className="small">已確認 {view.confirmedCount}／{view.plan.participants.length} 人 · 履行回報 {view.fulfilledCount}／{view.plan.participants.length} 人</p>}
   {view.canSelect&&<button type="button" disabled={disabled} onClick={()=>planAction('select')}>選擇此方案</button>}
   {Boolean(view.alternatives?.length)&&<section aria-label="其他可行分配">
    <h4>其他可行分配</h4>
    {view.alternatives?.map(({plan,canSelect},index)=><article key={plan.digest}>
     <h5>分配 {index+2}</h5>
     <CompositionSteps steps={plan.steps} people={people}/>
     {canSelect&&<button type="button" disabled={disabled} onClick={()=>planAction('select',plan.digest)}>選擇分配 {index+2}</button>}
    </article>)}
   </section>}
   {view.frontierComplete===false&&<p className="small">目前列出已找到的可行分配，可能還有其他選項。</p>}
   {view.canConfirm&&<>
    <button type="button" disabled={selectedPlanDisabled} onClick={()=>planAction('confirm')}>本人確認此方案</button>
    <button type="button" className="text-button" disabled={selectedPlanDisabled} onClick={()=>planAction('refuse')}>拒絕此方案</button>
   </>}
   {view.success==='partial'&&<p className="small">部分成員已回報履行。</p>}
   {view.canFulfill&&<button type="button" disabled={selectedPlanDisabled} onClick={()=>planAction('fulfill')}>回報我已履行</button>}
   {view.canDispute&&<button type="button" className="text-button" disabled={selectedPlanDisabled}
    onClick={()=>planAction('dispute')}>提出履行異議</button>}
   {view.reward==='available'&&!rewardSkipped&&<section aria-label="自願打賞">
    <p>合作已達成。你可以留下打賞意願，這裡不會扣款。</p>
    <button type="button" disabled={disabled} onClick={()=>planAction('reward')}>留下打賞意願</button>
    <button type="button" className="text-button" onClick={()=>setRewardSkipped(true)}>略過</button>
   </section>}
   {view.reward==='recorded'&&<p role="status">已記錄你的打賞意願，沒有扣款。</p>}
  </div>}
 </section>;
}

function CompositionSteps({steps,people}:{steps:NonNullable<RoundView['plan']>['steps'];people:Map<string,string>}){
 if(!steps)return null;
 return <ul>{steps.map((step,i)=><li key={i}>{step.kind==='delegate'
  ?`${people.get(step.actor)}處理「${step.task}」，${new Date(step.start*60000).toLocaleString('zh-TW')} 開始`
  :`${people.get(step.from)}提供 ${step.amount} 份「${step.item}」給 ${people.get(step.to)}${step.afterTask?`（完成「${step.afterTask}」後）`:''}${step.kind==='substitute'?`，用來替代「${step.replacementFor}」`:''}`}</li>)}</ul>;
}

function Question({disabled,onLater,onAnswer,onOther,partialAmount}:{
 disabled:boolean;onLater:()=>void;onAnswer:(answer:boolean|number)=>void;onOther:()=>void;partialAmount?:number;
}){
 return <section aria-label="需要你確認">
  <h4>你現在願意提供這次分享的資源嗎？</h4>
  <p className="small">這個答案會影響群組是否能湊足需求。回答會更新你分享的意願，選定方案後仍需由你本人確認。</p>
  <button type="button" disabled={disabled} onClick={()=>onAnswer(true)}>願意提供</button>
  {partialAmount!==undefined&&<button type="button" className="text-button" disabled={disabled}
   onClick={()=>onAnswer(partialAmount)}>我可以提供 {partialAmount} 份</button>}
  <button type="button" className="text-button" disabled={disabled} onClick={()=>onAnswer(false)}>不提供</button>
  <button type="button" className="text-button" disabled={disabled} onClick={onOther}>其他條件</button>
  <button type="button" className="text-button" disabled={disabled} onClick={onLater}>暫不回答</button>
  <p className="small">暫不回答會讓系統在這一版尋找其他可行選項。群組不會收到你的理由。</p>
 </section>;
}

function InputForm({view,disabled,send,suggestedAmount}:{
 view:RoundView;disabled:boolean;send:(mode:InputMode,value?:Record<string,unknown>)=>void;suggestedAmount?:number;
}){
 const initial=view.mine?.value;
 const [intent,setIntent]=useState(initial?.kind!=='composition'?initial?.intent??'accept':'accept');
 const [amount,setAmount]=useState(String(suggestedAmount??(initial?.kind==='resource'?initial.amount:1)));
 const [reserve,setReserve]=useState(String(initial?.kind==='resource'?initial.reserve:0));
 const totalCost=view.goal.kind==='activity'?view.goal.totalCost:0;
 const [maxCost,setMaxCost]=useState(String(initial?.kind==='activity'?initial.maxCost??totalCost:totalCost));
 const [minPeople,setMinPeople]=useState(String(initial?.kind==='activity'?initial.minParticipants??2:2));
 const [required,setRequired]=useState(initial?.kind==='activity'?initial.requiredMemberId??'':'');
 const [sharing,setSharing]=useState(false);
 const [ask,setAsk]=useState(initial?.kind==='resource'&&initial.allowQuestion===true);
 const [statement,setStatement]=useState('');
 const [reviewed,setReviewed]=useState('');
 const [message,setMessage]=useState('');
 const [previewWindow,setPreviewWindow]=useState<{start:number;end:number}>();
 const needsReview=Boolean(statement.trim()&&statement!==reviewed);
 function previewParticipation(){
  const parsed=compilePromise(statement,[]);
  if(parsed.status==='understood'&&parsed.spec.actions.length===1&&parsed.spec.actions[0]?.kind==='participate'){
   const when=parsed.spec.when;
   if(view.goal.kind==='activity'&&when?.kind==='cost-at-most'){
    setIntent('conditional');setMaxCost(String(when.amount));setReviewed(statement);
    setMessage('已填入本人分攤上限。請核對下方的費用及其他條件。');
    return;
   }
   if(view.goal.kind==='meeting'&&when?.kind==='available-between'){
    setIntent('accept');setStart(fieldDate(when.start));setEnd(fieldDate(when.end));setReviewed(statement);
    setPreviewWindow(when);
    setMessage('已將時間轉為這部裝置的時區。請核對下方時段。');
    return;
   }
  }
  setMessage('這個合作目前無法辨識這組條件。請修改原句，或清空後使用欄位。');
 }
 const fieldDate=(minute:number)=>{
  const value=new Date(minute*60000);
  return new Date(value.getTime()-value.getTimezoneOffset()*60000).toISOString().slice(0,16);
 };
 const [questionStart,setQuestionStart]=useState(initial?.kind==='resource'&&initial.questionNotBefore!==undefined
  ?fieldDate(initial.questionNotBefore/60000):'');
 const [questionEnd,setQuestionEnd]=useState(initial?.kind==='resource'&&initial.questionNotAfter!==undefined
  ?fieldDate(initial.questionNotAfter/60000):'');
 const [start,setStart]=useState(initial?.kind==='meeting'&&initial.intent==='accept'?fieldDate(initial.start):
  view.goal.kind==='meeting'?fieldDate(view.goal.start):'');
 const [end,setEnd]=useState(initial?.kind==='meeting'&&initial.intent==='accept'?fieldDate(initial.end):
  view.goal.kind==='meeting'?fieldDate(view.goal.end):'');
 function submit(event:FormEvent){
  event.preventDefault();
  if(needsReview)return;
  const value=view.goal.kind==='resource'
   ? {kind:'resource',intent,amount:intent==='decline'?0:Number(amount),reserve:intent==='decline'?0:Number(reserve),
    ...(intent==='conditional'?{allowQuestion:ask,
     ...(ask&&questionStart?{questionNotBefore:Date.parse(questionStart)}:{}),
     ...(ask&&questionEnd?{questionNotAfter:Date.parse(questionEnd)}:{}),
    }:{})}
   :view.goal.kind==='meeting'
    ?{kind:'meeting',intent,...(intent==='accept'?{
     start:previewWindow&&start===fieldDate(previewWindow.start)?previewWindow.start:Date.parse(start)/60000,
     end:previewWindow&&end===fieldDate(previewWindow.end)?previewWindow.end:Date.parse(end)/60000,
    }:{})}
   : intent==='conditional'
    ? {kind:'activity',intent,maxCost:Number(maxCost),minParticipants:Number(minPeople),requiredMemberId:required||null}
    : {kind:'activity',intent};
  send(sharing?'share':'private',value);
 }
 return <form onSubmit={submit}>
  {(view.goal.kind==='activity'||view.goal.kind==='meeting')&&<>
   <label>什麼情況下你願意參加？<textarea maxLength={400} value={statement}
    placeholder={view.goal.kind==='activity'?'例如：若我的分攤不超過300元，我就參加':undefined} onChange={event=>{
    setStatement(event.target.value);setMessage('');
   }}/></label>
   <button type="button" className="text-button" disabled={disabled||!statement.trim()} onClick={previewParticipation}>預覽我說的條件</button>
   <p role="status" className="small">{message}</p>
  </>}
  <label>我的意願<select value={intent} onChange={e=>setIntent(e.target.value as typeof intent)}>
   <option value="accept">我願意</option>
   {view.goal.kind!=='meeting'&&<option value="conditional">{view.goal.kind==='activity'?'符合我的條件才參與':'還需要確認'}</option>}
   <option value="decline">我不參與</option>
  </select></label>
  {view.goal.kind==='resource'&&intent!=='decline'&&<>
   <label>我有多少份？<input required type="number" min={1} max={1000000} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <label>我要為自己保留多少份？<input required type="number" min={0} max={Number(amount)} value={reserve} onChange={e=>setReserve(e.target.value)}/></label>
  </>}
  {view.goal.kind==='meeting'&&intent==='accept'&&<>
   <label>我最早何時有空？<input required type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label>
   <label>我最晚能到什麼時候？<input required type="datetime-local" min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label>
  </>}
  {view.goal.kind==='activity'&&intent==='conditional'&&<>
   <label>我最多願意分攤多少？<input required type="number" min={0} max={1000000000} value={maxCost} onChange={e=>setMaxCost(e.target.value)}/></label>
   <label>至少幾位成員參與？<input required type="number" min={2} max={200} value={minPeople} onChange={e=>setMinPeople(e.target.value)}/></label>
   <label>我需要哪位成員一起參加？<select value={required} onChange={e=>setRequired(e.target.value)}>
    <option value="">沒有指定</option>{view.members.map(member=><option key={member.id} value={member.id}>
     {member.name==='IFWEE 使用者'?'成員 '+member.id.slice(0,6):member.name}
    </option>)}
   </select></label>
  </>}
  <label><input className="intent-toggle" type="checkbox" checked={sharing} onChange={e=>setSharing(e.target.checked)}/> 分享這次填寫的條件，供群組產生方案</label>
  {sharing&&view.goal.kind==='resource'&&intent==='conditional'&&<label>
   <input className="intent-toggle" type="checkbox" checked={ask} onChange={e=>setAsk(e.target.checked)}/> 只有當答案影響方案時問我
  </label>}
  {view.goal.kind==='resource'&&intent==='conditional'&&ask&&<label>從何時起可以問我？（選填）
   <input type="datetime-local" max={fieldDate(view.deadline/60000)} value={questionStart}
    onChange={e=>setQuestionStart(e.target.value)}/>
  </label>}
  {view.goal.kind==='resource'&&intent==='conditional'&&ask&&<label>最晚何時可以問我？（選填）
   <input type="datetime-local" min={questionStart?fieldDate(Date.parse(questionStart)/60000+1):undefined}
    max={fieldDate(view.deadline/60000)} value={questionEnd} onChange={e=>setQuestionEnd(e.target.value)}/>
  </label>}
  <p className="small">{sharing?'方案可顯示你的分攤或提供量。你仍可自行決定是否承諾。':
   view.mine?.shared?'本次修改只存給你。要停止使用已分享的版本，請撤回分享。':'只保存給你自己，群組方案不會使用。'}</p>
  <button disabled={disabled||needsReview}>{sharing?'確認分享':'僅保存給自己'}</button>
 </form>;
}
