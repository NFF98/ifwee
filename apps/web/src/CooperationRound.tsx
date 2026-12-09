import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {RoundView} from '../../../packages/social-function-runtime/cooperation-round-host.ts';
import {cooperationApi,runtimeError,RuntimeError} from './runtime-api';

type InputMode = 'private'|'share'|'withdraw';
type Operation = {action:string;body:Record<string,unknown>};
const stageText:Record<RoundView['stage'],string>={
 collecting:'等待更多成員分享條件。',
 conditional:'有條件可能達成，仍需確認參與意願。',
 unknown:'目前無法確認是否可行。',
 'bounded-infeasible':'依照目前共享的條件，找不到符合所有條件的方案。',
 feasible:'已找到符合共享條件的方案。',
 confirming:'等待所有受影響的成員確認這一版方案。',
 committed:'所有受影響的成員已承諾，可以回報履行。',
 completed:'所有受影響的成員均已回報履行。',
};

export function CooperationRound({groupId,roundId,online,signal,onChanged}:{
 groupId:string;roundId:string;online:boolean;signal:number;onChanged:()=>void;
}){
 const [view,setView]=useState<RoundView>();
 const [refresh,setRefresh]=useState(0);
 const [readError,setReadError]=useState('');
 const [writeError,setWriteError]=useState('');
 const [pending,setPending]=useState<Operation>();
 const [busy,setBusy]=useState(false);
 const [editing,setEditing]=useState(false);
 const writing=useRef(false);
 useEffect(()=>{
  if(!online)return;
  let active=true;
  async function read(){
   try{
    const snapshot=await cooperationApi.round(groupId,roundId);
    if(active){setView(snapshot);setReadError('');}
   }catch(error){
    if(active){
     if(error instanceof RuntimeError&&['FORBIDDEN','EXPIRED','UNAUTHENTICATED'].includes(error.code))setView(undefined);
     setReadError(runtimeError(error));
    }
   }
  }
  void read();
  const timer=window.setInterval(()=>void read(),15000);
  return()=>{active=false;window.clearInterval(timer);};
 },[groupId,roundId,online,signal,refresh]);

 async function send(operation:Operation){
  if(!online||writing.current)return;
  writing.current=true;setBusy(true);setPending(operation);setWriteError('');
  try{
   await cooperationApi.roundCommand(groupId,roundId,operation.action,operation.body);
   setPending(undefined);setEditing(false);onChanged();
  }catch(error){
   if(error instanceof RuntimeError&&error.definite)setPending(undefined);
   setWriteError(runtimeError(error));
  }finally{
   writing.current=false;setBusy(false);setRefresh(count=>count+1);
  }
 }
 function makeInput(mode:InputMode,value?:Record<string,unknown>){
  if(!view)return;
  void send({action:'input',body:{expectedRevision:view.revision,operationId:crypto.randomUUID(),
   privateRevision:view.mine?.privateRevision??0,mode,...(value?{value}:{})}});
 }
 function planAction(action:string){
  if(!view?.plan)return;
  void send({action,body:{expectedRevision:view.revision,operationId:crypto.randomUUID(),digest:view.plan.digest}});
 }
 const disabled=busy||!online||Boolean(pending)||Boolean(readError);
 if(!view)return <p className="small" role="status">{readError||(!online?'連線後可查看合作。':'正在讀取合作…')}</p>;
 const finished=view.stage==='completed';
 const committed=view.stage==='committed';
 const people=new Map(view.members.map(({id,name})=>[id,name==='IFWEE 使用者'?'成員 '+id.slice(0,6):name]));
 return <section aria-label="合作詳情">
  <p role="status">{stageText[view.stage]}</p>
  <p>{view.goal.kind==='resource'?`共同需要 ${view.goal.amount} 份「${view.goal.name}」`:
   `${view.goal.minParticipants}～${view.goal.maxParticipants} 位參與者，總費用 ${view.goal.totalCost}`}</p>
  {readError&&<p role="alert">{readError}</p>}
  {writeError&&<p role="alert">{writeError}</p>}
  {pending&&!busy&&<button type="button" disabled={!online} onClick={()=>void send(pending)}>重試合作操作</button>}
  {!finished&&!committed&&<button type="button" className="text-button" disabled={disabled}
   onClick={()=>setEditing(next=>!next)}>{editing?'收起我的條件':'填寫我的條件'}</button>}
  {!finished&&view.mine?.shared&&<button type="button" className="text-button" disabled={disabled}
   onClick={()=>makeInput('withdraw')}>撤回我的分享</button>}
  {editing&&!committed&&!finished&&<InputForm key={view.mine?.privateRevision??0} view={view} disabled={disabled} send={makeInput}/>}
  {view.plan&&<div>
   <h4>{view.stage==='feasible'?'可行方案':'已選方案'}</h4>
   <ul>{view.plan.assignments.map(({actor,amount})=><li key={actor}>
    {people.get(actor)??'成員'} · {view.goal.kind==='resource'?`提供 ${amount} 份`:`分攤 ${amount}`}
   </li>)}</ul>
   {view.stage!=='feasible'&&<p className="small">已確認 {view.confirmedCount}／{view.plan.participants.length} 人 · 履行回報 {view.fulfilledCount}／{view.plan.participants.length} 人</p>}
   {view.canSelect&&<button type="button" disabled={disabled} onClick={()=>planAction('select')}>選擇此方案</button>}
   {view.canConfirm&&<>
    <button type="button" disabled={disabled} onClick={()=>planAction('confirm')}>本人確認此方案</button>
    <button type="button" className="text-button" disabled={disabled} onClick={()=>planAction('refuse')}>拒絕此方案</button>
   </>}
   {view.canFulfill&&<button type="button" disabled={disabled} onClick={()=>planAction('fulfill')}>回報我已履行</button>}
  </div>}
 </section>;
}

function InputForm({view,disabled,send}:{
 view:RoundView;disabled:boolean;send:(mode:InputMode,value?:Record<string,unknown>)=>void;
}){
 const initial=view.mine?.value;
 const [intent,setIntent]=useState(initial?.intent??'accept');
 const [amount,setAmount]=useState(String(initial?.kind==='resource'?initial.amount:1));
 const [reserve,setReserve]=useState(String(initial?.kind==='resource'?initial.reserve:0));
 const totalCost=view.goal.kind==='activity'?view.goal.totalCost:0;
 const [maxCost,setMaxCost]=useState(String(initial?.kind==='activity'?initial.maxCost??totalCost:totalCost));
 const [minPeople,setMinPeople]=useState(String(initial?.kind==='activity'?initial.minParticipants??2:2));
 const [required,setRequired]=useState(initial?.kind==='activity'?initial.requiredMemberId??'':'');
 const [sharing,setSharing]=useState(false);
 function submit(event:FormEvent){
  event.preventDefault();
  const value=view.goal.kind==='resource'
   ? {kind:'resource',intent,amount:intent==='decline'?0:Number(amount),reserve:intent==='decline'?0:Number(reserve)}
   : intent==='conditional'
    ? {kind:'activity',intent,maxCost:Number(maxCost),minParticipants:Number(minPeople),requiredMemberId:required||null}
    : {kind:'activity',intent};
  send(sharing?'share':'private',value);
 }
 return <form onSubmit={submit}>
  <label>我的意願<select value={intent} onChange={e=>setIntent(e.target.value as typeof intent)}>
   <option value="accept">我願意</option><option value="conditional">{view.goal.kind==='activity'?'符合我的條件才參與':'還需要確認'}</option>
   <option value="decline">我不參與</option>
  </select></label>
  {view.goal.kind==='resource'&&intent!=='decline'&&<>
   <label>我有多少份？<input required type="number" min={1} max={1000000} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <label>我要為自己保留多少份？<input required type="number" min={0} max={Number(amount)} value={reserve} onChange={e=>setReserve(e.target.value)}/></label>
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
  <p className="small">{sharing?'方案可顯示你的分攤或提供量。你仍可自行決定是否承諾。':
   view.mine?.shared?'本次修改只存給你。要停止使用已分享的版本，請撤回分享。':'只保存給你自己，群組方案不會使用。'}</p>
  <button disabled={disabled}>{sharing?'確認分享':'僅保存給自己'}</button>
 </form>;
}
