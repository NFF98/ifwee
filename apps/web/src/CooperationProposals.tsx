import {useEffect, useRef, useState, type FormEvent} from 'react';
import {useCooperationRead,useCooperationRetry} from './use-cooperation-read';
import type {CooperationAction, CooperationGoal, CreationPolicy, ProposalCard, ProposalDraft, ProposalMember, ProposalStatus} from '../../../packages/social-function-runtime/cooperation-host.ts';
import {cooperationAnalysisApi, cooperationApi, RuntimeError, runtimeError} from './runtime-api';
import type {AnalysisView} from '../../../packages/social-function-runtime/cooperation-analysis.ts';
import {CooperationRound} from './CooperationRound';
import {CompositionGoalFields,compositionFromDraft,emptyComposition} from './CooperationComposition';
import {compileResourceIdea} from '../../../packages/cooperation-intelligence/promise-semantics.ts';
import {assessCompositionGoal} from '../../../packages/social-function-runtime/cooperation-composition.ts';

const labels: Record<CreationPolicy['kind'], string> = {
 proposer_plus_one: '發起人與另一位成員同意',
 owner_only: '群組建立者同意',
 owner_plus: '群組建立者與指定人數同意',
 proportion: '達到指定同意比例',
 all: '所有適用成員同意',
};
const statusLabels: Record<ProposalStatus, string> = {
 pending: '等待同意',
 active: '合作已開始',
 declined: '未達同意條件',
 cancelled: '合作已取消',
 expired: '已到期',
 roster_changed: '成員已變更，請重新提議',
 completed: '合作已完成',
};
const actionLabels: Record<CooperationAction, string> = {
 accept: '同意開始合作',
 decline: '拒絕',
 cancel: '取消合作',
};
type Operation = {draft: ProposalDraft} | {
 proposalId: string; revision: number; id: string; action: CooperationAction;
};

function policyDescription(policy: CreationPolicy): string {
 if (policy.kind === 'owner_plus') return `群組建立者及另外 ${policy.value} 位成員同意`;
 if (policy.kind === 'proportion') return `至少 ${policy.value}% 適用成員同意`;
 return labels[policy.kind];
}

export type ProposalSource={id:string;summary:string;selection:{id:string;body:string}[]};
export type CooperationNotice={kind:'snapshot'}|{kind:'roster';seq:number}|
 {kind:'proposal'|'round';seq:number;proposalId:string;revision:number};
export function CooperationProposals({groupId,userId,online,subscribe,source,onSourceUsed,onUnsupported}: {
 groupId: string; userId:string; online: boolean;
 subscribe:(receive:(notice:CooperationNotice)=>void)=>()=>void;
 source:ProposalSource|null;onSourceUsed:()=>void;onUnsupported:()=>void;
}) {
 const [cards, setCards] = useState<ProposalCard[]>([]);
 const cardsRef=useRef<ProposalCard[]>([]);
 const snapshotSeq=useRef<number|null>(null);
 const roundDeltas=useRef(new Map<string,{seq:number;revision:number}>());
 const [audience,setAudience]=useState<number|null>(null);
 const [roundRecovery,setRoundRecovery]=useState(0);
 const [roundHints,setRoundHints]=useState<ReadonlyMap<string,number>>(new Map());
 const [expiryAt,setExpiryAt]=useState<number>();
 const [editor, setEditor] = useState<'closed' | 'edit' | 'preview'>('closed');
 const [title, setTitle] = useState('');
 const [summary, setSummary] = useState('');
 const [ideaStatus,setIdeaStatus]=useState('');
 const [kind, setKind] = useState<CreationPolicy['kind']>('proposer_plus_one');
 const [value, setValue] = useState('1');
 const [hours, setHours] = useState('24');
 const [goalKind,setGoalKind] = useState<CooperationGoal['kind']>('resource');
 const [resourceName,setResourceName] = useState('');
 const [target,setTarget] = useState('2');
 const [maxPeople,setMaxPeople] = useState('200');
 const [cost,setCost] = useState('0');
 const [unequal,setUnequal]=useState(false);
 const [start,setStart] = useState('');
 const [end,setEnd] = useState('');
 const [duration,setDuration] = useState('60');
 const [composition,setComposition]=useState(emptyComposition);
 const [compositionBudget,setCompositionBudget]=useState('');
 const [budgetCurrency,setBudgetCurrency]=useState('');
 const [selectedRound,setSelectedRound] = useState<string>();
 const [selectedHistoryRound,setSelectedHistoryRound] = useState<string>();
 const [preview, setPreview] = useState<ProposalDraft>();
 const [showHistory, setShowHistory] = useState(false);
 const [roster,setRoster]=useState<ProposalMember[]>([]);
 const [participantIds,setParticipantIds]=useState<string[]>();
 const [rosterBusy,setRosterBusy]=useState(false);
 async function selectParticipants(){
  if(!online||rosterBusy)return;
  setRosterBusy(true);
  try{
   const available=await cooperationApi.members(groupId);
   setRoster(available);setParticipantIds(available.map(person=>person.id));
  }catch(error){setWriteError(runtimeError(error));}
  finally{setRosterBusy(false);}
 }
 const [readError, setReadError] = useState('');
 const [writeError, setWriteError] = useState('');
 const [pending, setPending] = useState<Operation>();
 const [busy, setBusy] = useState(false);
 const [dismissed, setDismissed] = useState<string[]>([]);
 const writing = useRef(false);
 const retry=useCooperationRetry();
 const [selection,setSelection]=useState<ProposalSource|null>(null);
 const [analysisPreview,setAnalysisPreview]=useState(false);
 const [analysis,setAnalysis]=useState<AnalysisView>();
 const [analysisStatus,setAnalysisStatus]=useState('');
 const analysisJob=useRef<string|undefined>(undefined);
 const analysisVersion=useRef(0);
 const [analysisBusy,setAnalysisBusy]=useState(false);

 function resetAnalysis(){
  const jobId=analysisJob.current;
  analysisJob.current=undefined;
  setAnalysis(undefined);
  setAnalysisBusy(false);
  setAnalysisStatus('');
  setAnalysisPreview(false);
  if(jobId)void cooperationAnalysisApi.revoke(groupId,jobId).catch(()=>{});
 }

 async function analyze(source:ProposalSource){
  if(analysisJob.current||!online)return;
  const jobId=crypto.randomUUID();
  const version=++analysisVersion.current;
  analysisJob.current=jobId;
  setAnalysisBusy(true);
  setAnalysisStatus('正在準備私人草稿…');
  try{
   const hashes=await Promise.all(source.selection.map(async ({id,body})=>{
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
    return {id,hash:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')};
   }));
   if(analysisJob.current!==jobId)return;
   const request=await cooperationAnalysisApi.start(groupId,jobId,source.id,version,hashes);
   if(analysisJob.current!==jobId){
    await cooperationAnalysisApi.revoke(groupId,jobId);
    return;
   }
   const current=request.status==='pending'?await cooperationAnalysisApi.status(groupId,jobId):request;
   if(analysisJob.current!==jobId||current.draftVersion!==version)return;
   setAnalysis(current);
   setAnalysisStatus(current.status==='ready'?'已備妥私人草稿。請核對後自行採用。':'目前無法從選取內容確認目標。你可以繼續手動填寫。');
  }catch(error){
   if(analysisJob.current===jobId)setAnalysisStatus(runtimeError(error));
  }finally{
   if(analysisJob.current===jobId)setAnalysisBusy(false);
  }
 }
 useEffect(()=>{
  if(!source||pending)return;
  const jobId=analysisJob.current;
  analysisJob.current=undefined;
  if(jobId)void cooperationAnalysisApi.revoke(groupId,jobId).catch(()=>{});
  setAnalysis(undefined);setAnalysisBusy(false);setAnalysisStatus('');setAnalysisPreview(false);
  setSelection(source);
  setSummary(source.summary);setEditor('edit');setWriteError('');setIdeaStatus('');
  onSourceUsed();
 },[source,pending,onSourceUsed,groupId]);

 const {stale,invalidate}=useCooperationRead({
  key:userId+':'+groupId+':proposals',action:'cooperation_list',online,audience,
  read:signal=>cooperationApi.snapshot(groupId,userId,signal),
  accept(snapshot){
   snapshotSeq.current=snapshot.seq;
   // A round notice can arrive after a list read took its snapshot. Overlay
   // only revisions from proven round-only events newer than that snapshot.
   const next=snapshot.cards.map(card=>{
    const delta=roundDeltas.current.get(card.id);
    if(delta&&snapshot.seq!==null&&delta.seq>snapshot.seq&&card.status==='active'&&delta.revision>card.revision)
     return {...card,revision:delta.revision};
    return card;
   });
   const activeIds=new Set(next.filter(card=>card.status==='active').map(card=>card.id));
   for(const [id,delta] of roundDeltas.current){
    if(snapshot.seq===null||delta.seq<=snapshot.seq||!activeIds.has(id))roundDeltas.current.delete(id);
   }
   cardsRef.current=next;setCards(next);
   setRoundHints(current=>new Map(next.flatMap(card=>{
    const hint=current.get(card.id);
    return hint!==undefined&&hint>card.revision?[[card.id,hint] as const]:[];
   })));
   setAudience(snapshot.rosterSize);setReadError('');
   const now=snapshot.serverNow??Date.now();
   const deadline=Math.min(...next.filter(card=>['active','pending'].includes(card.status)&&card.deadline>now).map(card=>card.deadline));
   setExpiryAt(Number.isFinite(deadline)?Date.now()+deadline-now:undefined);
  },
  reject(error){
   if(error instanceof RuntimeError&&['FORBIDDEN','UNAUTHENTICATED'].includes(error.code)){
    cardsRef.current=[];roundDeltas.current.clear();snapshotSeq.current=null;
    setCards([]);setRoundHints(new Map());setAudience(null);setExpiryAt(undefined);
   }
   setReadError(runtimeError(error));
  },
 });

 useEffect(()=>subscribe(notice=>{
  const seq=snapshotSeq.current;
  if(notice.kind!=='snapshot'&&seq!==null&&notice.seq<=seq)return;
  if(notice.kind==='snapshot'||notice.kind==='roster'){
   setAudience(null);
   setRoundRecovery(n=>n+1);
   invalidate(false,true);
   return;
  }
  const card=cardsRef.current.find(row=>row.id===notice.proposalId);
  if(card&&notice.revision<=card.revision)return;
  if(notice.kind==='round'&&seq!==null&&card?.status==='active'&&card.roundId&&notice.revision===card.revision+1){
   roundDeltas.current.set(card.id,{seq:notice.seq,revision:notice.revision});
   const next=cardsRef.current.map(row=>row.id===card.id?{...row,revision:notice.revision}:row);
   cardsRef.current=next;setCards(next);
   return;
  }
  // A vote, lifecycle transition, unknown card or non-contiguous revision
  // needs the existing actor-specific projection. Reads share one paced slot.
  if(card?.roundId)setRoundHints(current=>new Map(current).set(card.id,Math.max(current.get(card.id)??0,notice.revision)));
  else if(!card)setRoundRecovery(n=>n+1);
  invalidate();
 }),[subscribe,invalidate]);

 useEffect(()=>{
  if(!online||expiryAt===undefined)return;
  const delay=expiryAt-Date.now();
  if(delay>2147483647)return;
  const timer=window.setTimeout(()=>{
   setRoundRecovery(n=>n+1);
   invalidate(false,true);
  },Math.max(0,delay));
  return ()=>window.clearTimeout(timer);
 },[online,expiryAt,invalidate]);

 function prepare(event: FormEvent) {
  event.preventDefault();
  if (!title.trim() || !summary.trim()) return;
  if(compositionBudget!==''&&goalKind!=='composition'){
   setWriteError('草稿仍有組合費用上限。請返回組合目標檢查，或明確清除這項限制。');
   return;
  }
  const policy: CreationPolicy = kind === 'owner_plus' || kind === 'proportion'
   ? {kind, value: Number(value)}
   : {kind};
  const goal: CooperationGoal = goalKind==='resource'?{kind:'resource',name:resourceName.trim(),amount:Number(target)}
   :goalKind==='meeting'?{kind:'meeting',start:Date.parse(start)/60000,end:Date.parse(end)/60000,duration:Number(duration)}
   :goalKind==='composition'?compositionFromDraft(composition)
   :{kind:'activity',totalCost:Number(cost),minParticipants:Number(target),maxParticipants:Number(maxPeople),...(unequal?{costPolicy:'within_caps' as const}:{})};
  const deadline=Date.now()+Number(hours)*3600000;
  if(goal.kind==='resource'&&!goal.name||goal.kind==='activity'&&goal.minParticipants>goal.maxParticipants||
     goal.kind==='meeting'&&(!Number.isFinite(goal.start)||!Number.isFinite(goal.end)||goal.end-goal.start<goal.duration||
      goal.end*60000>=deadline||goal.start*60000<=Date.now())){
   setWriteError('請確認資源名稱、參與人數或可安排的時段。');return;
  }
  if(goal.kind==='composition'&&(!goal.items.length&&!goal.tasks.length||
    goal.tasks.some(task=>!Number.isFinite(task.start)||!Number.isFinite(task.end)||task.end-task.start<task.duration||
     task.end*60000>=deadline||task.start*60000<=Date.now()))){
   setWriteError('請至少加入一項資源或工作，並確認工作時段在合作截止前。');return;
  }
  if(goal.kind==='composition'&&compositionBudget!==''){
   try{
    const assessment=assessCompositionGoal({...goal,budget:{currency:budgetCurrency,maxMinorUnits:Number(compositionBudget)}});
    if(assessment.status==='unsupported'){
     const labels:Record<string,string>={'resource-quantity':'資源數量','delegated-task':'委派工作','time-window':'工作時段'};
     const cap=assessment.unsupported[0]!;
     setWriteError(`已辨識${assessment.represented.map(key=>labels[key]).join('、')}及費用上限 ${cap.currency} ${cap.maxMinorUnits}（最小貨幣單位）。組合目前無法驗證費用上限，無法送出提議。`);
     return;
    }
   }catch{setWriteError('請確認資源數量、工作時段、幣別及費用上限。');return;}
  }
  setWriteError('');
  if(participantIds&&(participantIds.length<2||
    (kind==='owner_only'||kind==='owner_plus')&&!roster.some(person=>person.isOwner&&participantIds.includes(person.id)))){
   setWriteError('至少選取兩人。建立政策若需要群組建立者，請一併選取。');
   return;
  }
  setPreview({
   groupId, proposalId: crypto.randomUUID(), title: title.trim(), summary: summary.trim(),
   deadline, policy, goal,...(participantIds?{participantIds}:{}),
  });
  setEditor('preview');
 }

 function draftFromIdea(){
  const result=compileResourceIdea(summary);
  if(result.status!=='understood'){
   setIdeaStatus('目前無法從描述確認資源及數量。你仍可手動設定共同目標。');
   return;
  }
  setGoalKind(result.goal.kind);setResourceName(result.goal.name);setTarget(String(result.goal.amount));
  setIdeaStatus('已填入資源名稱和數量。請核對後再預覽提議。');
 }

 async function send(operation: Operation) {
  if (!online || writing.current || !retry.allowed()) return;
  writing.current = true;
  setPending(operation);
  setBusy(true);
  setWriteError('');
  try {
   if ('draft' in operation) {
    await cooperationApi.propose(operation.draft);
    setEditor('closed');
    setTitle('');
    setSummary('');
    setComposition(emptyComposition);setUnequal(false);
    setPreview(undefined);
    setSelection(null);
    setParticipantIds(undefined);
    resetAnalysis();
   } else {
    await cooperationApi.respond(groupId, operation.proposalId, operation.revision, operation.id, operation.action);
   }
   setPending(undefined);
  } catch (error) {
   retry.defer(error);
   if (error instanceof RuntimeError && error.definite && error.code!=='RATE_LIMITED') setPending(undefined);
   setWriteError(runtimeError(error));
  } finally {
   writing.current = false;
   setBusy(false);
   invalidate(true);
  }
 }

 function respond(card: ProposalCard, action: CooperationAction) {
  if(stale)return;
  if (action === 'cancel' && !window.confirm(`確定取消「${card.title}」？`)) return;
  void send({proposalId: card.id, revision: card.revision, id: crypto.randomUUID(), action});
 }

 const current = cards.filter(card => card.status === 'pending' || card.status === 'active');
 const history = cards.filter(card => card.status !== 'pending' && card.status !== 'active');
 const retryDisabled = !online || busy || Boolean(pending);
 return <div className="cooperation-proposals">
  {editor === 'closed' && <button type="button" className="secondary" disabled={retryDisabled} onClick={() => setEditor('edit')}>喬一下</button>}
  {editor === 'edit' && <form className="notice" onSubmit={prepare}>
   <h3>私人合作草稿</h3>
   {selection&&selection.selection.every(message=>message.body.length<=1500)&&<div>
    {!analysisPreview&&<button type="button" className="text-button" onClick={()=>setAnalysisPreview(true)}>預覽分析範圍</button>}
    {analysisPreview&&<section aria-label="分析範圍">
     <p>用途為整理目標草稿。選取的訊息由 IFWEE 服務處理，授權 10 分鐘，可撤回。Gemini 未啟用。</p>
     <ul>{selection.selection.map(({id,body})=><li key={id}><small>你 · {body}</small></li>)}</ul>
     {!analysisJob.current&&<button type="button" disabled={!online||analysisBusy}
      onClick={()=>void analyze(selection)}>同意分析選取的訊息</button>}
     <button type="button" className="text-button" onClick={resetAnalysis}>{analysisJob.current?'撤回分析授權':'繼續手動填寫'}</button>
     {analysisStatus&&<p role="status">{analysisStatus}</p>}
     {analysis?.result&&<button type="button" className="text-button" onClick={()=>{
      const goal=analysis.result!.goalDraft;
      setGoalKind(goal.kind);
      if(goal.kind==='resource'){
       setResourceName(goal.name);setTarget(String(goal.amount));
      }else{
       setTarget(String(goal.minParticipants));setMaxPeople(String(goal.maxParticipants));setCost(String(goal.totalCost));
      }
     }}>{analysis.result.goalDraft.kind==='resource'
      ?`使用草稿中的 ${analysis.result.goalDraft.amount} 份「${analysis.result.goalDraft.name}」`
      :`使用草稿中的 ${analysis.result.goalDraft.minParticipants} 人、總費用 ${analysis.result.goalDraft.totalCost} 元`}</button>}
    </section>}
   </div>}
   <label htmlFor="cooperation-title">想一起完成什麼？</label>
   <input id="cooperation-title" required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="例如：安排週末接送" />
   <label htmlFor="cooperation-summary">要達到的目標與必要條件</label>
   <textarea id="cooperation-summary" required maxLength={500} value={summary} onChange={e => {if(analysisJob.current)resetAnalysis();setSummary(e.target.value);setIdeaStatus('');}} placeholder="例如：需要六個座位，星期日上午到達" />
   <button type="button" className="text-button" disabled={!summary.trim()} onClick={draftFromIdea}>從描述填入目標</button>
   {ideaStatus&&<p className="small" role="status">{ideaStatus}</p>}
   <p className="small">目標和條件會顯示在群組聊天，請先保留個人資料。</p>
   <label htmlFor="cooperation-goal-kind">要協調哪一件事？</label>
   <select id="cooperation-goal-kind" value={goalKind} onChange={e=>{
    setGoalKind(e.target.value as CooperationGoal['kind']);setTarget('2');
   }}><option value="resource">湊足共同需要的資源</option><option value="activity">確認參與人數與分攤費用</option>
    <option value="meeting">找出全員都有空的時間</option>
    <option value="composition">分配多項資源及工作</option>
   </select>
   {goalKind==='resource'?<>
    <label htmlFor="cooperation-resource">資源名稱</label>
    <input id="cooperation-resource" required maxLength={50} value={resourceName} onChange={e=>setResourceName(e.target.value)} placeholder="例如：座位"/>
   </>:goalKind==='activity'?<>
    <label htmlFor="cooperation-cost">全部費用（整數）</label>
    <input id="cooperation-cost" required type="number" min={0} max={1000000000} value={cost} onChange={e=>setCost(e.target.value)}/>
    <label><input type="checkbox" checked={unequal} onChange={event=>setUnequal(event.target.checked)}/>
     允許依本人上限調整各自分攤</label>
   </>:goalKind==='composition'?<CompositionGoalFields draft={composition} change={setComposition}/>:<>
    <label htmlFor="cooperation-meeting-start">最早可開始</label>
    <input id="cooperation-meeting-start" type="datetime-local" required value={start} onChange={e=>setStart(e.target.value)}/>
    <label htmlFor="cooperation-meeting-end">最晚需結束</label>
    <input id="cooperation-meeting-end" type="datetime-local" required min={start} value={end} onChange={e=>setEnd(e.target.value)}/>
    <label htmlFor="cooperation-meeting-duration">需要多久（分鐘）</label>
    <input id="cooperation-meeting-duration" type="number" required min={1} max={10080} value={duration} onChange={e=>setDuration(e.target.value)}/>
   </>}
   {(goalKind==='composition'||compositionBudget!=='')&&<>
    <label htmlFor="composition-budget">組合費用上限（選填，以最小貨幣單位計）</label>
    <input id="composition-budget" type="number" min={0} max={1000000000} value={compositionBudget} onChange={e=>setCompositionBudget(e.target.value)}/>
    {compositionBudget!==''&&<>
     <label htmlFor="composition-currency">三字母幣別代碼</label>
     <input id="composition-currency" required pattern="[A-Z]{3}" maxLength={3} placeholder="JPY" value={budgetCurrency} onChange={e=>setBudgetCurrency(e.target.value.toUpperCase())}/>
    </>}
   </>}
   {(goalKind==='activity'||goalKind==='resource')&&<>
    <label htmlFor="cooperation-target">{goalKind==='resource'?'需要的總量':'最少參與人數'}</label>
    <input id="cooperation-target" required type="number" min={goalKind==='resource'?1:2} max={goalKind==='resource'?1000000:200} value={target} onChange={e=>setTarget(e.target.value)}/>
   </>}
   {goalKind==='activity'&&<>
    <label htmlFor="cooperation-max-people">最多參與人數</label>
    <input id="cooperation-max-people" required type="number" min={2} max={200} value={maxPeople} onChange={e=>setMaxPeople(e.target.value)}/>
   </>}
   {!participantIds?<button type="button" className="text-button" disabled={!online||rosterBusy}
    onClick={()=>void selectParticipants()}>指定參與成員</button>:<fieldset>
    <legend>相關成員</legend>
    {roster.map(person=><label key={person.id}>
     <input type="checkbox" checked={participantIds.includes(person.id)} disabled={person.id===userId} onChange={event=>{
      const chosen=event.target.checked;
      setParticipantIds(previous=>chosen?[...previous??[],person.id]:previous?.filter(id=>id!==person.id));
     }}/> {person.id===userId?'你':person.name==='IFWEE 使用者'?'成員 '+person.id.slice(0,6):person.name}
    </label>)}
    <button type="button" className="text-button" onClick={()=>setParticipantIds(undefined)}>使用全部群組成員</button>
   </fieldset>}
   <label htmlFor="cooperation-policy">何時開始合作？</label>
   <select id="cooperation-policy" value={kind} onChange={e => {
    const selected = e.target.value as CreationPolicy['kind'];
    setKind(selected);
    setValue(selected === 'proportion' ? '60' : '1');
   }}>
    {Object.entries(labels).map(([option, label]) => <option key={option} value={option}>{label}</option>)}
   </select>
   {(kind === 'owner_plus' || kind === 'proportion') && <>
    <label htmlFor="cooperation-threshold">{kind === 'owner_plus' ? '另外需要同意的人數' : '最低同意比例（%）'}</label>
    <input id="cooperation-threshold" type="number" required min={1} max={kind === 'proportion' ? 100 : 199} value={value} onChange={e => setValue(e.target.value)} />
   </>}
   <label htmlFor="cooperation-deadline">合作截止時間</label>
   <select id="cooperation-deadline" value={hours} onChange={e => setHours(e.target.value)}>
    <option value="24">24 小時內</option><option value="72">3 天內</option><option value="168">7 天內</option>
   </select>
   <button disabled={retryDisabled}>預覽提議</button>
   <button type="button" className="text-button" onClick={() => {resetAnalysis();setSelection(null);setEditor('closed');}}>返回聊天</button>
   <button type="button" className="text-button" onClick={onUnsupported}>找不到合適的做法？提出新需求</button>
  </form>}
  {editor === 'preview' && preview && <section className="notice">
   <h3>{preview.title}</h3>
   <p>{preview.summary}</p>
   <p>{preview.goal.kind==='resource'?`需要 ${preview.goal.amount} 份「${preview.goal.name}」`:
    preview.goal.kind==='meeting'?`全員一起安排 ${preview.goal.duration} 分鐘，${new Date(preview.goal.start*60000).toLocaleString('zh-TW')} 起至 ${new Date(preview.goal.end*60000).toLocaleString('zh-TW')} 止。`:
    preview.goal.kind==='composition'?`要協調 ${preview.goal.items.length} 項資源及 ${preview.goal.tasks.length} 件工作。`:
    `${preview.goal.minParticipants}～${preview.goal.maxParticipants} 位參與者，總費用 ${preview.goal.totalCost}`}</p>
   {preview.goal.kind==='composition'&&<ul>
    {preview.goal.items.map((item,i)=><li key={'resource-'+i}>{item.label}{item.count>0?` · 群組需要 ${item.count} 份`:''}
     {item.equivalentTo!==null?` · 可等量替代 ${preview.goal.kind==='composition'?preview.goal.items[item.equivalentTo]?.label:''}`:''}</li>)}
    {preview.goal.tasks.map((task,i)=><li key={'task-'+i}>{task.label} · {task.duration} 分鐘，{new Date(task.start*60000).toLocaleString('zh-TW')} 至 {new Date(task.end*60000).toLocaleString('zh-TW')}</li>)}
   </ul>}
   {preview.goal.kind==='activity'&&preview.goal.costPolicy==='within_caps'&&
    <p>可依各自上限提出不等額方案。每人仍須確認自己的分攤。</p>}
   {preview.participantIds&&<p>適用於 {preview.participantIds.length} 位指定成員。</p>}
   <p>{policyDescription(preview.policy)}後開始。截止於 {new Date(preview.deadline).toLocaleString('zh-TW')}。</p>
   <p className="small">送出即表示你本人同意開始合作。</p>
   <p className="small">成功判準以這份目標、截止時間和最後確認的方案為準。方案涉及的成員須各自確認已履行。</p>
   <button type="button" onClick={() => void send({draft: preview})} disabled={retryDisabled}>送出提議</button>
   <button type="button" className="text-button" onClick={() => setEditor('edit')} disabled={Boolean(pending)}>修改提議</button>
  </section>}
  {readError && <p className="warning" role="status">{readError} <button type="button" className="text-button" disabled={!online} onClick={() => invalidate(true)}>重新讀取合作</button></p>}
  {stale&&online&&!readError&&<p className="small" role="status">正在同步合作提議…</p>}
  {writeError && <p className="warning" role="alert">{writeError}</p>}
  {pending && !busy && <button type="button" className="secondary" disabled={!online||retry.waiting} onClick={() => void send(pending)}>重試原操作</button>}
  {busy && <p className="small" role="status">正在送出合作操作…</p>}
  {current.map(card => <article key={card.id} className="notice">
   <h3>{card.title}</h3>
   <p>{card.summary}</p>
   {card.costPolicy==='within_caps'&&<p className="small">可依各自上限提出不等額分攤。</p>}
   <p>{statusLabels[card.status]} · {card.acceptCount}／{card.eligibleCount} 位成員已同意</p>
   <p className="small">{policyDescription(card.policy)} · 截止於 {new Date(card.deadline).toLocaleString('zh-TW')}</p>
   {card.myVote && <p className="small">{card.myVote === 'accept' ? '你已同意開始合作' : '你已拒絕'}</p>}
   {card.status==='active'&&card.roundId&&card.canOpen!==false&&<button type="button" onClick={()=>setSelectedRound(selectedRound===card.roundId?undefined:card.roundId!)}>
    {selectedRound===card.roundId?'收起合作':'打開合作'}</button>}
   {!dismissed.includes(card.id) && card.allowedActions.map(action =>
    <button type="button" key={action} className={action === 'accept' ? undefined : 'text-button'} disabled={retryDisabled||stale} onClick={() => respond(card, action)}>{actionLabels[action]}</button>)}
   {card.allowedActions.includes('accept') && <button type="button" className="text-button" onClick={() =>
    setDismissed(current => current.includes(card.id) ? current.filter(id => id !== card.id) : [...current, card.id])
   }>{dismissed.includes(card.id) ? '重新查看提議' : '稍後決定'}</button>}
   {selectedRound===card.roundId&&card.roundId&&
    <CooperationRound audience={audience} key={card.roundId} groupId={groupId} roundId={card.roundId} userId={userId} online={online}
     revision={Math.max(card.revision,roundHints.get(card.id)??0)} recovery={roundRecovery} onCompleted={()=>invalidate(true)}/>}
  </article>)}
  {!!history.length && <button type="button" className="text-button" aria-expanded={showHistory} onClick={() => setShowHistory(show => !show)}>合作紀錄（{history.length}）</button>}
  {showHistory && history.map(card => <article key={card.id} className="notice">
   <h3>{card.title}</h3>
   <p>{card.summary}</p>
   <p>{statusLabels[card.status]}</p>
   {card.status==='completed'&&card.roundId&&card.canOpen!==false&&<>
    <button type="button" className="text-button"
     onClick={()=>setSelectedHistoryRound(selectedHistoryRound===card.roundId?undefined:card.roundId!)}>
     {selectedHistoryRound===card.roundId?'收起完成紀錄':'查看完成紀錄'}</button>
    {selectedHistoryRound===card.roundId&&<CooperationRound audience={audience} key={card.roundId} groupId={groupId} roundId={card.roundId} userId={userId} online={online}
     revision={Math.max(card.revision,roundHints.get(card.id)??0)} recovery={roundRecovery}/>}
   </>}
  </article>)}
 </div>;
}
