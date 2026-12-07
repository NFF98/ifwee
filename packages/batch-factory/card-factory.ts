// Offline Batch AI factory: only bounded numeric graph 0.2. No model API, network, DB, or auto-publication.
// Caller is the trusted host. Approval/context/memory cannot be accepted from arbitrary client JSON.
import {validateGraphSpec,createGraphInstance,executeGraph,readGraphProjection,type GraphInstance} from '../social-function-runtime/graph.ts';
import {boundedJson} from '../social-function-runtime/runtime.ts';
import {CATALOG} from '../a2ui-adapter/adapter.ts';
import {parseSurface} from '../a2ui-adapter/surface.ts';
type Spec=ReturnType<typeof validateGraphSpec>;
type Projection=ReturnType<typeof readGraphProjection>;
type Unit=Spec['metric']['unit'];
type Semantic=Spec['results'][number]['semantic'];
type Candidate={metricKey:string;spec:Spec};
type Approval={hash:string;reviewerId:string;approvedAt:number;scope:'global';revoked?:boolean};
type RegistryRecord={candidate:Candidate;approval:Approval};
type Context={actor:string;groupId:string;members:string[];now:number;groupApprovers?:string[]};
type Memory={hash:string;slotId:string;value:number;scope:'group'|'personal';groupId:string;approvedBy:string;ownerId?:string;consented:boolean;expiresAt:number;revoked?:boolean};
type Draft={schemaVersion:'0.2';metricKey:string;unit:Unit;required:Semantic[];forbidden:Semantic[];slots:Record<string,number>;deadline:number|null;unresolved:string[]};
type Question={id:string;label:string;options?:{id:string;label:string}[]};
type Plan={status:'ready_for_review'|'clarify'|'needs_batch';hash?:string;values:Record<string,number>;deadline:number|null;questions:Question[];sources:Record<string,'explicit'|'memory'>;ranking:{hash:string;score:number}[]};
type Preview={status:'needs_instance_review';hash:string;specHash:string;actor:string;groupId:string;values:Record<string,number>;deadline:number;summary:{title:string;metric:Spec['metric'];results:Spec['results'];slots:Spec['slots']}};
type Json=string|number|boolean|null|Json[]|{[key:string]:Json};
type WireComponent={id:string;component:string;[key:string]:Json};
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const isObject=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>isObject(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const num=(x:unknown,min=0,max=Number.MAX_SAFE_INTEGER):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=(x:unknown):x is string=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,47}$/.test(x)&&!['constructor','prototype'].includes(x);
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const fail=(reason:string):never=>{throw Error(reason);};
const check=(v:unknown,reason:string)=>{if(!v)fail(reason);};
const units=['m','km','min','yen','count','point'];
const semantics:Semantic[]=['progress','ranking','total'];
const unique=(x:unknown[])=>new Set(x).size===x.length;
const textSafe=(v:unknown,max=100):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>\x00-\x1f\x7f]|https?:|www\.|@|sb_(?:secret|publishable)_|\b\d{8,}\b|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(v);
const canonical=(x:unknown):string=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':isObject(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
async function digest(x:unknown){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function contextOK(c:Context){check(uuid(c.actor)&&uuid(c.groupId)&&num(c.now)&&Array.isArray(c.members)&&c.members.length<=12&&c.members.every(uuid)&&unique(c.members)&&c.members.includes(c.actor),'FORBIDDEN');}
function validateCandidate(raw:unknown):Candidate{
 if(!boundedJson(raw)||!exact(raw,['metricKey','spec'])||!key(raw.metricKey))return fail('INVALID_CANDIDATE');
 const spec=validateGraphSpec(raw.spec);
 check([spec.title,spec.metric.label,spec.interaction.label,...spec.results.map(r=>r.label)].every(v=>textSafe(v)),'PRIVATE_OR_UNSAFE_TEXT');
 // Each independently confirmed output meaning is unique in v0.2. Multiple goals with same semantic need a later contract.
 check(unique(spec.results.map(r=>r.semantic))&&spec.slots.length<=1,'UNSUPPORTED_MULTIPLE_SEMANTICS');
 return {metricKey:raw.metricKey,spec};
}
// Independently calculate expected sum, competition rank and threshold, from bounded known events.
// Not a proof of the human's natural-language intent, not the full CEGIS system.
export async function reviewCandidate(raw:unknown){
 const candidate=validateCandidate(raw),spec=candidate.spec;
 const a=id(1),b=id(2),g=id(3),i=id(4),outsider=id(5);
 const ctx=(actor=a,now=1)=>({actor,groupId:g,members:[a,b],now});
 let s=createGraphInstance(spec,Object.fromEntries(spec.slots.map(x=>[x.id,x.min])),{id:i,groupId:g,deadline:100});
 let n=20;
 function command(event:string,payload:Record<string,unknown>={}){return {instanceId:i,operationId:id(n++),expectedRevision:s.revision,event,payload};}
 function apply(actor:string,event:string,payload:Record<string,unknown>={}){
  const cmd=command(event,payload),res=executeGraph(s,cmd,ctx(actor));
  if(!res.ok)return fail('EXECUTION_'+res.code);
  s=res.state;return cmd;
 }
 function verify(aValue:number,bValue:number){
  const p=readGraphProjection(s,ctx()),expected=aValue+bValue;
  for(const r of p.results){
   if(r.semantic==='total')check(r.value===expected,'TOTAL_ORACLE');
   if(r.semantic==='progress'){
    const node=spec.graph.find(x=>x.id===spec.results.find(q=>q.id===r.id)?.from);
    if(node?.op!=='threshold@1')return fail('PROGRESS_BINDING');
    const target=s.slots[node.slot]!;
    check(canonical(r.value)===canonical({current:expected,target,met:expected>=target}),'PROGRESS_ORACLE');
   }
   if(r.semantic==='ranking'){
    const ordered=aValue>=bValue?[{memberId:a,value:aValue,rank:1},{memberId:b,value:bValue,rank:aValue===bValue?1:2}]:[{memberId:b,value:bValue,rank:1},{memberId:a,value:aValue,rank:2}];
    check(canonical(r.value)===canonical(ordered),'RANK_ORACLE');
   }
  }
 }
 check(!executeGraph(s,command('append_own',{value:1}),ctx()).ok,'UNJOINED');
 apply(a,'join');apply(b,'join');verify(0,0);
 const max=spec.metric.maxValue;
 apply(a,'append_own',{value:max});apply(b,'append_own',{value:max});verify(max,max);
 const last=apply(b,'append_own',{value:1});verify(max,max+1);
 const replay=executeGraph(s,last,ctx(b));check(replay.ok&&replay.replayed&&replay.state===s,'REPLAY');
 for(const [cmd,c] of [[command('append_own',{value:-1}),ctx()],[command('append_own',{value:max+1}),ctx()],[command('append_own',{value:1,actor:b}),ctx()],[command('append_own',{value:1}),ctx(outsider)],[command('append_own',{value:1}),ctx(a,100)],[{...command('append_own',{value:1}),expectedRevision:0},ctx()]] as const)
  check(!executeGraph(s,cmd,c).ok,'UNSAFE_COMMAND_ACCEPTED');
 const final=readGraphProjection(s,ctx());check(final.revision===5,'REVISION');
 return {status:'needs_review' as const,candidate,hash:await digest(candidate),checks:['schema/typed graph','independent totals/rank/threshold oracle','self-join','bounded input','replay and CAS','actor isolation and expiry']};
}
// A trusted host must supply records from authorized persistence, not from an AI response.
export async function loadApprovedRegistry(records:RegistryRecord[],policy:{reviewers:string[];now:number}){
 check(Array.isArray(records)&&records.length<=256&&num(policy.now)&&policy.reviewers.every(uuid),'INVALID_REGISTRY');
 const seen=new Set<string>(),out:RegistryRecord[]=[];
 for(const record of records){
  const candidate=validateCandidate(record.candidate),approval=record.approval;
  check(approval.scope==='global'&&!approval.revoked&&policy.reviewers.includes(approval.reviewerId)&&num(approval.approvedAt,0,policy.now)&&approval.hash===await digest(candidate),'UNAPPROVED_OR_CHANGED');
  check(!seen.has(approval.hash),'DUPLICATE_APPROVAL');seen.add(approval.hash);out.push({candidate,approval:structuredClone(approval)});
 }
 return out;
}
function draftOf(raw:unknown):Draft{
 if(!boundedJson(raw)||!exact(raw,['schemaVersion','metricKey','unit','required','forbidden','slots','deadline','unresolved']))return fail('INVALID_INTENT_SPEC');
 if(raw.schemaVersion!=='0.2'||!key(raw.metricKey)||!units.includes(String(raw.unit))||!Array.isArray(raw.required)||!raw.required.length||raw.required.length>3||!Array.isArray(raw.forbidden)||!unique(raw.required)||!unique(raw.forbidden)||![...raw.required,...raw.forbidden].every(x=>semantics.includes(x as Semantic))||!isObject(raw.slots)||Object.keys(raw.slots).length>8||!Object.entries(raw.slots).every(([k,v])=>key(k)&&num(v))||(raw.deadline!==null&&!num(raw.deadline,1))||!Array.isArray(raw.unresolved)||raw.unresolved.length>8||!raw.unresolved.every(v=>textSafe(v)))return fail('INVALID_INTENT_SPEC');
 return structuredClone(raw) as Draft;
}
type Partition={id:string;answers:string[][];cost:number};
// Robust finite version-space reduction: not calibrated expected VOI. Invalid partitions are discarded.
export function chooseQuestion(hypotheses:string[],questions:Partition[]){
 if(!unique(hypotheses)||hypotheses.length<2||hypotheses.length>256)return null;
 const h=new Set(hypotheses);
 const feasible=questions.filter(q=>{
  const flat=q.answers.flat();return num(q.cost)&&q.answers.length>=2&&q.answers.every(a=>a.length>0)&&flat.length===h.size&&unique(flat)&&flat.every(x=>h.has(x));
 }).map(q=>({...q,net:h.size-Math.max(...q.answers.map(a=>a.length))-q.cost}));
 return feasible.sort((a,b)=>b.net-a.net||cmp(a.id,b.id))[0]??null;
}
function memoryValue(m:Memory,rec:RegistryRecord,slot:Spec['slots'][number],c:Context){
 return m.hash===rec.approval.hash&&m.slotId===slot.id&&m.groupId===c.groupId&&m.consented===true&&!m.revoked&&num(m.expiresAt,c.now+1)&&num(m.value,slot.min,slot.max)&&
  (m.scope==='personal'?m.ownerId===c.actor&&m.approvedBy===c.actor:m.scope==='group'&&c.members.includes(m.approvedBy)&&(c.groupApprovers??[]).includes(m.approvedBy));
}
export function planProduction(raw:unknown,library:RegistryRecord[],memory:Memory[],c:Context):Plan{
 contextOK(c);const d=draftOf(raw);
 check(library.length<=256&&memory.length<=256,'LIMIT_EXCEEDED');
 const p:Plan={status:'clarify',values:{},deadline:d.deadline,questions:[],sources:{},ranking:[]};
 if(d.unresolved.length||d.required.some(x=>d.forbidden.includes(x))){
  p.questions=[...d.unresolved.map((label,i)=>({id:'unresolved_'+i,label})),...(d.required.some(x=>d.forbidden.includes(x))?[{id:'conflict',label:'這項結果同時被要求與禁止，請確認。'}]:[])];return p;
 }
 // Hard gate before RRF. Exact subject identity, unit and output set: no excess disclosure or silent semantics.
 const eligible=library.filter(r=>{const s=r.candidate.spec;const outputs=s.results.map(x=>x.semantic);
  return r.candidate.metricKey===d.metricKey&&s.metric.unit===d.unit&&outputs.length===d.required.length&&d.required.every(x=>outputs.includes(x))&&!d.forbidden.some(x=>outputs.includes(x))&&Object.keys(d.slots).every(k=>s.slots.some(x=>x.id===k));
 });
 if(!eligible.length){p.status='needs_batch';return p;}
 const slotFit=(r:RegistryRecord)=>r.candidate.spec.slots.filter(s=>num(d.slots[s.id],s.min,s.max)).length;
 const reuse=(r:RegistryRecord)=>r.candidate.spec.slots.filter(s=>memory.some(m=>memoryValue(m,r,s,c))).length;
 const lists=[ [...eligible].sort((a,b)=>slotFit(b)-slotFit(a)||cmp(a.approval.hash,b.approval.hash)),[...eligible].sort((a,b)=>reuse(b)-reuse(a)||cmp(a.approval.hash,b.approval.hash)) ];
 const score=new Map<string,number>();
 for(const list of lists)list.forEach((r,i)=>score.set(r.approval.hash,(score.get(r.approval.hash)??0)+1/(60+i+1)));
 p.ranking=[...score].map(([hash,score])=>({hash,score})).sort((a,b)=>b.score-a.score||cmp(a.hash,b.hash));
 if(eligible.length>1){
  // Never silently decide between distinct approved rules. Show concrete limits/outputs; ask user to select, not raw hashes.
  const q=chooseQuestion(eligible.map(x=>x.approval.hash),[{id:'rule',answers:eligible.map(x=>[x.approval.hash]),cost:1}]);
  p.questions.push({id:q?.id??'rule',label:'有多種已核准的規則，請確認要採用哪個。',options:eligible.map(r=>({id:r.approval.hash,label:r.candidate.spec.title+'｜單筆上限 '+r.candidate.spec.metric.maxValue+' '+d.unit+'｜'+r.candidate.spec.slots.map(s=>s.id+' '+s.min+'–'+s.max).join(' ')}))});return p;
 }
 const rec=eligible[0]!;p.hash=rec.approval.hash;
 for(const s of rec.candidate.spec.slots){
  if(Object.hasOwn(d.slots,s.id)){
   if(num(d.slots[s.id],s.min,s.max)){p.values[s.id]=d.slots[s.id]!;p.sources[s.id]='explicit';}
   else p.questions.push({id:s.id,label:'請確認 '+s.id+'（'+s.min+'–'+s.max+' '+s.unit+'）'});
   continue;
  }
  const values=[...new Set(memory.filter(m=>memoryValue(m,rec,s,c)).map(m=>m.value))];
  if(values.length===1){p.values[s.id]=values[0]!;p.sources[s.id]='memory';}
  else p.questions.push({id:s.id,label:'請確認 '+s.id+'（'+s.min+'–'+s.max+' '+s.unit+'）'});
 }
 if(!num(d.deadline,c.now+1))p.questions.push({id:'deadline',label:'請確認本次截止時間'});
 if(!p.questions.length)p.status='ready_for_review';
 return p;
}
export async function prepareInstance(p:Plan,library:RegistryRecord[],c:Context):Promise<Preview>{
 contextOK(c);if(p.status!=='ready_for_review'||p.questions.length||!num(p.deadline,c.now+1))return fail('UNRESOLVED');
 const rec=library.find(r=>r.approval.hash===p.hash&&!r.approval.revoked);
 if(!rec||await digest(rec.candidate)!==rec.approval.hash)return fail('UNAPPROVED');
 const s=rec.candidate.spec;
 createGraphInstance(s,p.values,{id:id(9),groupId:c.groupId,deadline:p.deadline});
 const binding={specHash:rec.approval.hash,actor:c.actor,groupId:c.groupId,values:structuredClone(p.values),deadline:p.deadline};
 return {status:'needs_instance_review',...binding,hash:await digest(binding),summary:{title:s.title,metric:s.metric,results:s.results,slots:s.slots}};
}
export async function createApprovedInstance(preview:Preview,approval:{hash:string;actor:string;confirmed:boolean},meta:{id:string;groupId:string;deadline:number},library:RegistryRecord[],c:Context):Promise<GraphInstance>{
 contextOK(c);
 const rec=library.find(r=>r.approval.hash===preview.specHash&&!r.approval.revoked);
 if(!rec||await digest(rec.candidate)!==rec.approval.hash)return fail('UNAPPROVED');
 const binding={specHash:preview.specHash,actor:preview.actor,groupId:preview.groupId,values:preview.values,deadline:preview.deadline};
 check(preview.status==='needs_instance_review'&&approval.confirmed===true&&approval.actor===c.actor&&preview.actor===c.actor&&preview.groupId===c.groupId&&meta.groupId===c.groupId&&meta.deadline===preview.deadline&&num(meta.deadline,c.now+1)&&approval.hash===preview.hash&&preview.hash===await digest(binding),'CONFIRMATION_MISMATCH');
 // Preview summary is reconstructed by trusted host; approval binds spec and instance parameters, not raw client text.
 return createGraphInstance(rec.candidate.spec,preview.values,meta);
}
type View={viewerId:string;width:number;fontScale:number;mode:'inline'|'expanded'};
type ResultItem=Projection['results'][number];
type Layout={id:string;order:'task_first'|'results_first';pair:boolean;score:number};
function validateProjection(p:Projection,v:View){
 check(uuid(v.viewerId)&&num(v.width,240,2400)&&Number.isFinite(v.fontScale)&&v.fontScale>=1&&v.fontScale<=2&&['inline','expanded'].includes(v.mode),'INVALID_VIEW');
 check(textSafe(p.title)&&textSafe(p.metric.label)&&textSafe(p.interaction.label)&&units.includes(p.metric.unit)&&num(p.metric.maxValue,1,100000000)&&num(p.revision)&&['active','expired'].includes(p.status),'INVALID_PROJECTION');
 check(Array.isArray(p.allowedActions)&&p.allowedActions.length<=1&&p.allowedActions.every(x=>x==='join'||x==='append_own')&&(p.status!=='expired'||!p.allowedActions.length),'INVALID_ACTIONS');
 check(Array.isArray(p.results)&&p.results.length>=1&&p.results.length<=16&&unique(p.results.map(x=>x.id)),'INVALID_RESULTS');
 for(const x of p.results){
  check(key(x.id)&&textSafe(x.label,80)&&x.unit===p.metric.unit,'INVALID_RESULT_BINDING');
  if(x.semantic==='total')check(num(x.value),'INVALID_TOTAL');
  else if(x.semantic==='progress'){const q=x.value;check(isObject(q)&&num(q.current)&&num(q.target,1)&&q.met===(Number(q.current)>=Number(q.target)),'INVALID_PROGRESS');}
  else if(x.semantic==='ranking'){
   const rows=x.value;
   if(!Array.isArray(rows)||rows.length>12)return fail('INVALID_RANKING');
   let last:number|undefined,rank=0;
   for(let i=0;i<rows.length;i++){const row=rows[i]!;check(uuid(row.memberId)&&num(row.value)&&num(row.rank,1,12)&&(last===undefined||row.value<=last),'INVALID_RANKING');if(last!==row.value)rank=i+1;check(row.rank===rank,'INVALID_RANK');last=row.value;}
   check(unique(rows.map(x=>x.memberId)),'DUPLICATE_MEMBER');
  }else fail('UNSUPPORTED_SEMANTIC');
 }
}
function buildWire(surfaceId:string,p:Projection,v:View,l:Layout){
 const components:WireComponent[]=[],model:Record<string,Json>={};
 const add=(id:string,component:string,props:Record<string,Json>)=>{components.push({id,component,...props});return id;};
 const text=(id:string,t:string,variant='body')=>add(id,'Text',{text:t,variant});
 const col=(id:string,children:string[],component='Column')=>add(id,component,{children});
 const ids=p.results.flatMap(x=>x.semantic==='ranking'&&Array.isArray(x.value)?x.value.map(r=>r.memberId):[]).sort(cmp);
 const memberName=(id:string)=>id===v.viewerId?'你':'成員 '+(ids.indexOf(id)+1);
 const fmt=(n:number)=>n.toLocaleString('zh-TW');
 const render=(x:ResultItem)=>{
  const base='result-'+x.id;const children=[text(base+'-label',x.label,'h3')];
  if(x.semantic==='total'&&typeof x.value==='number')children.push(text(base+'-value',fmt(x.value)+' '+x.unit,'h2'));
  if(x.semantic==='progress'&&isObject(x.value)){
   const q=x.value;children.push(text(base+'-value',fmt(Number(q.current))+' / '+fmt(Number(q.target))+' '+x.unit,'h2'),text(base+'-state',q.met?'已達標':'尚差 '+fmt(Number(q.target)-Number(q.current))+' '+x.unit,'caption'));
  }
  if(x.semantic==='ranking'&&Array.isArray(x.value)){
   if(!x.value.length)children.push(text(base+'-empty','尚無參與者。','caption'));
   for(const row of x.value)children.push(text(base+'-member-'+ids.indexOf(row.memberId),'第 '+row.rank+' 名 · '+memberName(row.memberId)+' · '+fmt(row.value)+' '+x.unit));
  }
  return col(base,children);
 };
 const header=col('card-header',[text('graph-title',p.title,'h2'),text('graph-status',p.status==='expired'?'已截止 · 成果回顧':'進行中 · 本人申報，未經外部驗證','caption')]);
 const rendered=p.results.map(render);
 const summary=col('card-summary',l.pair?[col('graph-pair',rendered,'Row')]:rendered);
 const task:string[]=[];
 if(p.allowedActions[0]==='join'){
  task.push(text('graph-task-note','加入後，可提交自己的紀錄。'));
  const child=text('graph-join-label','加入','body');task.push(add('graph-join','Button',{child,variant:'primary',action:{event:{name:'join',context:{}}}}));
 }else if(p.allowedActions[0]==='append_own'){
  model.graphDraft={value:''};
  task.push(text('graph-task-title',p.interaction.label,'h3'),add('graph-value','TextField',{label:p.metric.label+'（'+p.metric.unit+'）',variant:'number',value:{path:'/graphDraft/value'}}),text('graph-limit','每筆 0–'+fmt(p.metric.maxValue)+' '+p.metric.unit,'caption'));
  const child=text('graph-submit-label','提交紀錄');task.push(add('graph-submit','Button',{child,variant:'primary',action:{event:{name:'append_own',context:{value:{path:'/graphDraft/value'}}}}}));
 }
 const root=[header];
 if(task.length){const taskId=col('card-primary',task);root.push(...(l.order==='task_first'?[taskId,summary]:[summary,taskId]));}else root.push(summary);
 const wire=[{version:'v0.9.1',createSurface:{surfaceId,catalogId:CATALOG,sendDataModel:false}},{version:'v0.9.1',updateComponents:{surfaceId,components:[{id:'root',component:'Column',children:root},...components]}},{version:'v0.9.1',updateDataModel:{surfaceId,path:'/',value:model}}];
 return wire;
}
// Layout candidates use a fixed semantic grammar. Score is a limited task/reading proxy, not beauty certification.
export function compileExperience(surfaceId:string,p:Projection,v:View){
 try{
  check(/^[a-zA-Z0-9_-]{1,100}$/.test(surfaceId),'INVALID_SURFACE_ID');validateProjection(p,v);
  const results=structuredClone(p.results);
  const eligiblePair=results.length===2&&results.every(x=>x.semantic==='total'&&x.label.length<=10)&&v.width/v.fontScale>=400;
  const candidates:Layout[]=[];
  for(const order of ['results_first','task_first'] as const)for(const pair of [false,true]){
   if(pair&&!eligiblePair)continue;
   const infoLines=results.reduce((n,x)=>n+(Array.isArray(x.value)?x.value.length+1:3),0);
   // Costs: reading depth before task, and contextual information after task. Both are explicit, deterministic proxies.
   const taskCost=p.allowedActions.length&&order==='results_first'?Math.min(infoLines,20):0;
   const contextCost=p.allowedActions.length&&order==='task_first'?3:0;
   const compactBenefit=pair?2:0;
   candidates.push({id:order+(pair?'_pair':'_stack'),order,pair,score:100-taskCost-contextCost+compactBenefit});
  }
  const feasible=candidates.flatMap(l=>{
   const wire=buildWire(surfaceId,p,v,l);
   try{
    const parsed=parseSurface(wire,'graph');
    const buttons=[...parsed.components.values()].filter(x=>x.component==='Button');
    check(buttons.length===p.allowedActions.length&&buttons.every(x=>p.allowedActions.includes(x.action.name as 'join'|'append_own')),'ACTION_MISMATCH');
    check(results.every(x=>parsed.components.has('result-'+x.id)),'MISSING_RESULT');
    check(parsed.components.size<=96,'COMPONENT_LIMIT');
    return [{l,wire}];
   }catch{return [];}
  }).sort((a,b)=>b.l.score-a.l.score||cmp(a.l.id,b.l.id));
  const chosen=feasible[0];if(!chosen)return {status:'reject' as const,reason:'NO_SAFE_LAYOUT'};
  return {status:'pass' as const,wire:chosen.wire,plan:{layout:chosen.l.id,results,actions:p.allowedActions,mode:v.mode},report:{candidates:candidates.map(x=>({...x,eligible:feasible.some(f=>f.l.id===x.id)})),hardGates:[{id:'semantic_projection',pass:true},{id:'allowed_actions',pass:true},{id:'result_reachability',pass:true},{id:'bounded_safe_surface',pass:true}],quality:'proxy_only' as const}};
 }catch(e){return {status:'reject' as const,reason:e instanceof Error?e.message:'INVALID_INPUT'};}
}
export function graphCommandFromAction(meta:{instanceId:string;operationId:string;expectedRevision:number},raw:unknown){
 if(!exact(raw,['name','context'])||!isObject(raw.context))return fail('INVALID_ACTION');
 if(raw.name==='join'&&exact(raw.context,[]))return {...meta,event:'join',payload:{}};
 if(raw.name==='append_own'&&exact(raw.context,['value'])){
  const v=raw.context.value,n=typeof v==='string'&&/^\d{1,9}$/.test(v)?Number(v):v;
  if(num(n,0,100000000))return {...meta,event:'append_own',payload:{value:n}};
 }
 return fail('INVALID_ACTION');
}
