import {useId,useState,type FormEvent} from 'react';
import type {CompositionGoal,CompositionInput} from '../../../packages/social-function-runtime/cooperation-composition.ts';
import {compilePromise,receiptAlternatives,type PromiseKnowledge} from '../../../packages/cooperation-intelligence/promise-semantics.ts';

type ItemDraft={label:string;count:string;equivalentTo:string;service?:'free-pickup'};
type TaskDraft={label:string;start:string;end:string;duration:string};
export type CompositionDraft={items:ItemDraft[];tasks:TaskDraft[];tradeoffs?:true};
export const emptyComposition:CompositionDraft={items:[],tasks:[]};

export function compositionFromDraft(draft:CompositionDraft):CompositionGoal {
 return {kind:'composition',...(draft.tradeoffs?{tradeoffs:true}:{}),items:draft.items.map(row=>({label:row.label,count:Number(row.count),
  ...(row.service?{service:row.service}:{}),
  equivalentTo:row.equivalentTo===''?null:Number(row.equivalentTo)})),
 tasks:draft.tasks.map(row=>({...row,start:Date.parse(row.start)/60000,end:Date.parse(row.end)/60000,duration:Number(row.duration)}))};
}

export function CompositionGoalFields({draft,change}:{draft:CompositionDraft;change:(value:CompositionDraft)=>void}){
 const item=(i:number,update:Partial<ItemDraft>)=>change({...draft,items:draft.items.map((row,index)=>i===index?{...row,...update}:row)});
 const task=(i:number,update:Partial<TaskDraft>)=>change({...draft,tasks:draft.tasks.map((row,index)=>i===index?{...row,...update}:row)});
 return <>
  <label><input type="checkbox" className="intent-toggle" checked={draft.tradeoffs===true}
   onChange={event=>change({...draft,tradeoffs:event.target.checked?true:undefined})}/> 比較不同的可行分配</label>
  {draft.items.map((row,i)=><fieldset key={i}>
   <legend>資源 {i+1}</legend>
   <label>名稱<input required value={row.label} maxLength={50} onChange={e=>item(i,{label:e.target.value})}/></label>
   <label>群組所需數量<input required type="number" min={0} max={100} value={row.count} onChange={e=>item(i,{count:e.target.value})}/></label>
   <p className="small">數量可填 0，讓需要這項資源的成員之後自行填寫。</p>
   <label><input type="checkbox" className="intent-toggle" checked={row.service==='free-pickup'}
    disabled={draft.items.some(other=>other.equivalentTo===String(i))}
    onChange={e=>item(i,{service:e.target.checked?'free-pickup':undefined,equivalentTo:''})}/> 免費接送（乘車者無需支付費用）</label>
   {!row.service&&<label>也可以等量替代哪一項資源？<select value={row.equivalentTo} onChange={e=>item(i,{equivalentTo:e.target.value})}>
    <option value="">不作替代</option>
    {draft.items.map((option,index)=>i!==index&&!option.service&&option.label.trim()?<option key={index} value={index}>{option.label}</option>:null)}
   </select></label>}
  </fieldset>)}
  <button type="button" className="text-button" disabled={draft.items.length>=6} onClick={()=>
   change({...draft,items:[...draft.items,{label:'',count:'0',equivalentTo:''}]})}>加入資源</button>
  {!!draft.items.length&&<button type="button" className="text-button" onClick={()=>{
   const last=draft.items.length-1;
   change({...draft,items:draft.items.slice(0,last).map(row=>Number(row.equivalentTo)===last?{...row,equivalentTo:''}:row)});
  }}>移除最後一項資源</button>}
  {draft.tasks.map((row,i)=><fieldset key={i}>
   <legend>待分配的工作 {i+1}</legend>
   <label>工作名稱<input required value={row.label} maxLength={50} onChange={e=>task(i,{label:e.target.value})}/></label>
   <label>最早開始<input required type="datetime-local" value={row.start} onChange={e=>task(i,{start:e.target.value})}/></label>
   <label>最晚結束<input required type="datetime-local" min={row.start} value={row.end} onChange={e=>task(i,{end:e.target.value})}/></label>
   <label>所需分鐘<input required type="number" min={1} max={10080} value={row.duration} onChange={e=>task(i,{duration:e.target.value})}/></label>
  </fieldset>)}
  <button type="button" className="text-button" disabled={draft.tasks.length>=4} onClick={()=>
   change({...draft,tasks:[...draft.tasks,{label:'',start:'',end:'',duration:'30'}]})}>加入工作</button>
  {!!draft.tasks.length&&<button type="button" className="text-button" onClick={()=>
   change({...draft,tasks:draft.tasks.slice(0,-1)})}>移除最後一項工作</button>}
 </>;
}

function localDate(minute:number):string {
 const date=new Date(minute*60000);
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
export function CompositionInputFields({goal,initial,disabled,send,suggestion,knowledge,members=[]}:{
 members?:readonly {id:string;name:string}[];
 goal:CompositionGoal;initial:CompositionInput|undefined;disabled:boolean;
 suggestion?:{item:number;count:number}|{task:number};
 knowledge?:Pick<PromiseKnowledge,'semantic'|'interaction'>;
 send:(mode:'private'|'share',value:Record<string,unknown>)=>void;
}){
 const [rows,setRows]=useState(()=>goal.items.map((_,i)=>{
  const supply=initial?.supplies.find(row=>row.item===i);
  const need=initial?.needs.find(row=>row.item===i);
  return {supply:String(supply?.count??0),
   need:String(need?.count??0),reserve:String(supply?.reserve??0),
   divisible:supply?.divisible??true,acceptEquivalent:supply?.acceptEquivalent??false,acceptReplacement:need?.acceptReplacement??false};
 }));
 const [skills,setSkills]=useState(initial?.time?.skills??[]);
 const [start,setStart]=useState(initial?.time?localDate(initial.time.start):'');
 const [end,setEnd]=useState(initial?.time?localDate(initial.time.end):'');
 const [sharing,setSharing]=useState(false);
 const initialInquiry=initial?.inquiry;
 const [inquiry,setInquiry]=useState(initialInquiry?
  (initialInquiry.kind==='resource'?'resource:'+initialInquiry.item:'task:'+initialInquiry.task):'');
 const [inquiryCount,setInquiryCount]=useState(initialInquiry?.kind==='resource'?initialInquiry.count:1);
 const [taskStart,setTaskStart]=useState(initialInquiry?.kind==='task'?localDate(initialInquiry.start):'');
 const [taskEnd,setTaskEnd]=useState(initialInquiry?.kind==='task'?localDate(initialInquiry.end):'');
 const [notBefore,setNotBefore]=useState(initialInquiry?.notBefore?localDate(initialInquiry.notBefore/60_000):'');
 const [notAfter,setNotAfter]=useState(initialInquiry?.notAfter?localDate(initialInquiry.notAfter/60_000):'');
 const [statement,setStatement]=useState('');
 const [reviewedStatement,setReviewedStatement]=useState('');
 const [memberId,setMemberId]=useState(initial?.condition?.taskRequirement?.actor??'');
 const [condition,setCondition]=useState(initial?.condition);
 const [semanticStatus,setSemanticStatus]=useState('');
 const [showFields,setShowFields]=useState(Boolean(initial||suggestion||!goal.items.length||knowledge?.interaction.entry==='fields-first'));
 const detailsId=useId();
 const edit=(i:number,patch:Partial<typeof rows[number]>)=>setRows(rows=>rows.map((row,index)=>i===index?{...row,...patch}:row));
 const needsReview=statement.trim()!==''&&statement!==reviewedStatement;
 const requiredActor=condition?.taskRequirement?.actor;
 const staleMember=Boolean(requiredActor&&!members.some(member=>member.id===requiredActor));
 const draftSemantic=statement.trim()?compilePromise(statement,goal.items,knowledge?.semantic):null;
 const draftTask=draftSemantic?.status==='understood'&&draftSemantic.spec.when?.kind==='task-completion'
  ?draftSemantic.spec.when:undefined;
 const requiresMember=draftTask?.member!==undefined;
 const [inquiryKind,inquiryIndex]=inquiry.split(':');
 const target=Number(inquiryIndex);
 const inquiryTargetValid=!inquiry||(inquiryKind==='resource'?Number(rows[target]?.supply)===0:skills.length===0);
 const inquiryWindow={...(notBefore?{notBefore:Date.parse(notBefore)}:{}),...(notAfter?{notAfter:Date.parse(notAfter)}:{})};
 const readyInquiry=inquiryKind==='resource'?{kind:'resource' as const,item:target,count:inquiryCount,...inquiryWindow}:
  inquiryKind==='task'?{kind:'task' as const,task:target,start:Date.parse(taskStart)/60_000,end:Date.parse(taskEnd)/60_000,...inquiryWindow}:undefined;
 function previewStatement(){
  const parsed=draftSemantic;
  if(parsed?.status!=='understood'){
   setSemanticStatus(parsed?.status==='ambiguous'?'這句話有多種解讀，請修改原句或使用下方欄位。':
    '目前無法辨識這句話。可修改原句，或清空後使用下方欄位。');
   return;
  }
  const {spec}=parsed;
  const task=spec.when?.kind==='task-completion'?spec.when:undefined;
  const candidates=task?goal.tasks.flatMap(({label,duration},index)=>
   label.normalize('NFKC')===task.label.normalize('NFKC')&&duration===task.duration?[index]:[]):[];
  const actor=task?(memberId?members.find(member=>member.id===memberId)?.id:requiresMember?undefined:null):undefined;
  if(task&&actor===undefined){
   setSemanticStatus('請從目前成員清單選擇指定的人，再預覽條件。');
   return;
  }
  const taskRequirement=actor!==undefined&&candidates.length===1?{task:candidates[0]!,actor}:undefined;
  const alternatives=taskRequirement?[[]]:spec.when?receiptAlternatives(spec.when):undefined;
  const participation=spec.actions.some(action=>action.kind==='participate');
  if((spec.when&&!alternatives)||(participation&&!alternatives?.every(branch=>
   branch.some(({item})=>goal.items[item]?.service==='free-pickup')))){
   setSemanticStatus('這個合作目標目前無法驗證這組條件。請修改原句或使用欄位。');
   return;
  }
  setRows(current=>current.map((row,item)=>{
   const offer=spec.actions.find(action=>action.kind==='offer'&&action.item===item);
   const demand=spec.actions.find(action=>action.kind==='demand'&&action.item===item);
   return {...row,
    ...(offer&&'count' in offer?{supply:String(offer.count),reserve:'0',divisible:false,acceptEquivalent:false}:{}),
    ...(demand&&'count' in demand?{need:String(demand.count),acceptReplacement:false}:{})};
  }));
  if(alternatives&&spec.implication!=='unconditional')setCondition({version:spec.semanticVersion,alternatives,
   implication:spec.implication,...(participation?{participation:true}:{}),...(taskRequirement?{taskRequirement}:{})});
  setShowFields(!participation);
  setReviewedStatement(statement);
  setSemanticStatus('已預填下方欄位。請核對原句、數量及條件後再儲存或分享。');
 }
 function submit(event:FormEvent){
  event.preventDefault();
  if(needsReview||staleMember||!inquiryTargetValid)return;
  const value:CompositionInput={kind:'composition',
   supplies:rows.flatMap((row,i)=>Number(row.supply)>0?[{item:i,count:Number(row.supply),reserve:Number(row.reserve),
    divisible:row.divisible,acceptEquivalent:row.acceptEquivalent}]:[]),
   needs:rows.flatMap((row,i)=>Number(row.need)>0?[{item:i,count:Number(row.need),acceptReplacement:row.acceptReplacement}]:[]),
   time:skills.length?{start:Date.parse(start)/60000,end:Date.parse(end)/60000,skills}:null,
   ...(condition?{condition}:{}),
   ...(readyInquiry?{inquiry:readyInquiry}:{}),
  };
  send(sharing?'share':'private',value);
 }
 return <form onSubmit={submit}>
  {suggestion&&<p className="small">{'item' in suggestion
   ?`可選擇補充「${goal.items[suggestion.item]?.label}」的實際數量。候選方案需要 ${suggestion.count} 份。`
   :`可選擇補充你能處理「${goal.tasks[suggestion.task]?.label}」的時段。`}</p>}
  {!!goal.items.length&&<>
   <label>什麼情況下你願意提供或需要資源？
    <textarea value={statement} maxLength={400}
     placeholder={goal.items.some(item=>item.service)?'例如：如果有人免費接送，我就參加':undefined}
     onChange={event=>{setStatement(event.target.value);setSemanticStatus('');}} />
   </label>
   {draftTask&&<label>誰必須完成這項工作？
    <select value={memberId} onChange={event=>{
     setMemberId(event.target.value);setReviewedStatement('');setSemanticStatus('');
    }}>
     <option value="">{requiresMember?'請選擇指定成員':'任何符合條件的成員'}</option>
     {members.map(member=><option key={member.id} value={member.id}>{member.name} · {member.id}</option>)}
    </select>
   </label>}
   <button type="button" className="text-button" disabled={disabled||!statement.trim()} onClick={previewStatement}>預覽我說的條件</button>
   <p className="small" role="status">{semanticStatus}</p>
  </>}
  {condition&&<fieldset>
   <legend>{condition.participation
    ?condition.implication==='necessary'?'符合下列條件才願意參加':'符合下列條件，我願意參加'
    :'至少符合下列一組條件'}</legend>
   {condition.taskRequirement&&<p>
    {staleMember?'指定成員已不在名單中。請重新選擇並預覽。':
     `${members.find(person=>person.id===requiredActor)?.name??'可協助的成員'}${requiredActor?` · ${requiredActor}`:''} 完成「${goal.tasks[condition.taskRequirement.task]?.label}」後才提供。`}
   </p>}
   <ul>{condition.alternatives.filter(branch=>branch.length>0).map((branch,index)=><li key={index}>
    {branch.map(({item,count})=>`我收到至少 ${count} 份「${goal.items[item]?.label}」${goal.items[item]?.service?'（無須支付乘車費）':''}`).join('，且')}
   </li>)}</ul>
   <button type="button" className="text-button" onClick={()=>{
    setCondition(undefined);setStatement('');setReviewedStatement('');setSemanticStatus('');
   }}>移除前置條件</button>
  </fieldset>}
  <button type="button" className="text-button" aria-expanded={showFields} aria-controls={detailsId}
   onClick={()=>setShowFields(value=>!value)}>{showFields?'收起資源與時段欄位':'使用資源與時段欄位'}</button>
  <div id={detailsId} hidden={!showFields}>
  {goal.items.map((item,i)=>{
   const row=rows[i]!;
   return <fieldset key={i}>
    <legend>{item.label}</legend>
    {item.service&&<p className="small">提供這項接送表示乘車者無需支付費用。</p>}
    <label>我有多少？<input type="number" min={0} max={100} required value={row.supply} onChange={e=>
     edit(i,{supply:e.target.value,reserve:String(Math.min(Number(e.target.value),Number(row.reserve)))})}/></label>
    {Number(row.supply)>0&&<>
     <label>我要保留多少？<input type="number" min={0} max={Number(row.supply)} required value={row.reserve} onChange={e=>edit(i,{reserve:e.target.value})}/></label>
     <label><input className="intent-toggle" type="checkbox" checked={row.divisible} onChange={e=>edit(i,{divisible:e.target.checked})}/> 可將數量分給不同成員</label>
     {item.equivalentTo!==null&&row.divisible&&<label><input className="intent-toggle" type="checkbox" checked={row.acceptEquivalent}
      onChange={e=>edit(i,{acceptEquivalent:e.target.checked})}/> 願用這項資源替代「{goal.items[item.equivalentTo]?.label}」</label>}
    </>}
    <label>我個人另外需要多少？<input type="number" min={0} max={100} required value={row.need} onChange={e=>edit(i,{need:e.target.value})}/></label>
    {Number(row.need)>0&&goal.items.some(item=>item.equivalentTo===i)&&<label>
     <input className="intent-toggle" type="checkbox" checked={row.acceptReplacement} onChange={e=>edit(i,{acceptReplacement:e.target.checked})}/> 我接受提議中列明的等量替代資源
    </label>}
   </fieldset>;
  })}
  {!!goal.tasks.length&&<fieldset><legend>我有能力且願意做的工作</legend>{goal.tasks.map((task,i)=><label key={i}>
   <input className="intent-toggle" type="checkbox" checked={skills.includes(i)} onChange={e=>
    setSkills(current=>e.target.checked?[...current,i]:current.filter(index=>index!==i))}/>{task.label}
  </label>)}</fieldset>}
  {!!skills.length&&<>
   <label>我最早何時有空？<input type="datetime-local" required value={start} onChange={e=>setStart(e.target.value)}/></label>
   <label>我最晚能到什麼時候？<input type="datetime-local" required min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label>
  </>}
  </div>
  <label>需要時可以問我
   <select value={inquiry} onChange={event=>{
    const value=event.target.value;
    setInquiry(value);
    if(value.startsWith('task:')){
     const task=goal.tasks[Number(value.slice(5))];
     if(task){setTaskStart(localDate(task.start));setTaskEnd(localDate(task.end));}
    }
   }}>
    <option value="">暫不接受個別詢問</option>
    {goal.items.map((item,i)=><option key={'resource:'+i} value={'resource:'+i}>{'能否提供「'+item.label+'」'}</option>)}
    {goal.tasks.map((task,i)=><option key={'task:'+i} value={'task:'+i}>{'能否處理「'+task.label+'」'}</option>)}
   </select>
  </label>
  {inquiry&&<fieldset>
   <legend>允許詢問的條件</legend>
   {inquiryKind==='resource'?<label>最多可詢問多少份？<input type="number" required min={1} max={100}
    value={inquiryCount} onChange={event=>setInquiryCount(event.target.valueAsNumber)}/></label>:<>
    <label>可詢問的工作時段開始<input type="datetime-local" required value={taskStart} onChange={event=>setTaskStart(event.target.value)}/></label>
    <label>可詢問的工作時段結束<input type="datetime-local" required min={taskStart} value={taskEnd} onChange={event=>setTaskEnd(event.target.value)}/></label>
   </>}
   <label>最早何時可以詢問？（選填）<input type="datetime-local" value={notBefore} onChange={event=>setNotBefore(event.target.value)}/></label>
   <label>最晚何時可以詢問？（選填）<input type="datetime-local" min={notBefore||undefined} value={notAfter} onChange={event=>setNotAfter(event.target.value)}/></label>
   <p className="small">分享後才會允許詢問。你可以拒絕或稍後再決定。</p>
   {!inquiryTargetValid&&<p role="alert">請為尚未提供的資源或時段設定詢問許可。</p>}
  </fieldset>}
  <label><input className="intent-toggle" type="checkbox" checked={sharing} onChange={e=>setSharing(e.target.checked)}/> 分享以上條件，供群組產生方案</label>
  <p className="small">分享後方案可能顯示你要交接的資源、數量、工作及時段。你可以在選定方案後自行決定是否承諾。</p>
  <button disabled={disabled||needsReview||staleMember||!inquiryTargetValid}>{sharing?'確認分享':'僅保存給自己'}</button>
 </form>;
}
