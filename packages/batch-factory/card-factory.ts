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
const compiledRegistry=new Map<string,{rawHash:string;candidate:Candidate}>();
const registryIndex=new WeakMap<RegistryRecord[],Map<string,RegistryRecord[]>>();
const signature=(metric:string,unit:string,outputs:readonly string[])=>JSON.stringify([metric,unit,[...new Set(outputs)].sort()]);
type Context={actor:string;groupId:string;members:string[];now:number;groupApprovers?:string[]};
type Memory={hash:string;slotId:string;value:number;scope:'group'|'personal';groupId:string;approvedBy:string;ownerId?:string;consented:boolean;expiresAt:number;revoked?:boolean};
type Draft={schemaVersion:'0.2';metricKey:string;unit:Unit;required:Semantic[];forbidden:Semantic[];slots:Record<string,number>;deadline:number|null;unresolved:string[]};
export type GraphIntent=Draft;
type Question={id:string;label:string;options?:{id:string;label:string}[]};
type Plan={status:'ready_for_review'|'clarify'|'needs_batch';hash?:string;values:Record<string,number>;deadline:number|null;questions:Question[];sources:Record<string,'explicit'|'memory'>;ranking:{hash:string;score:number}[]};
type Preview={status:'needs_instance_review';hash:string;specHash:string;actor:string;groupId:string;values:Record<string,number>;deadline:number;sources:Plan['sources'];summary:{title:string;metric:Spec['metric'];results:Spec['results'];slots:Spec['slots']}};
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
 check(spec.slots.every(s=>!['rule','deadline','conflict'].includes(s.id)&&!s.id.startsWith('unresolved_')),'RESERVED_SLOT_ID');
 return {metricKey:raw.metricKey,spec};
}
export async function prepareGraphCandidate(raw:unknown){
 const candidate=validateCandidate(raw);
 return {status:'needs_review' as const,candidate,hash:await digest(candidate)};
}

// Independently calculate expected sum, competition rank and threshold, from bounded known events.
// Not a proof of the human's natural-language intent, not the full CEGIS system.
export async function reviewCandidate(raw:unknown){
 const prepared=await prepareGraphCandidate(raw);
 const {candidate}=prepared,spec=candidate.spec;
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
 apply(a,'append_own',{value:1});verify(max+1,max+1);
 apply(a,'append_own',{value:1});verify(max+2,max+1);
 const thresholdCases:{slot:string;target:number;total:number}[]=[];
 for(const slot of spec.slots){
  for(const target of new Set([slot.min,slot.max])){
   for(const total of [target-1,target,target+1]){
    if(total<0||total>2*max)continue;
    s=createGraphInstance(spec,{[slot.id]:target},{id:i,groupId:g,deadline:100});
    apply(a,'join');apply(b,'join');
    const left=Math.min(total,max),right=total-left;
    if(left)apply(a,'append_own',{value:left});
    if(right)apply(b,'append_own',{value:right});
    try{verify(left,right);}catch(error){
     return fail((error instanceof Error?error.message:'ORACLE_MISMATCH')+':'+slot.id+':'+target+':'+total);
    }
    thresholdCases.push({slot:slot.id,target,total});
   }
  }
 }
 return {...prepared,thresholdCases,checks:['schema/typed graph','independent totals/rank/threshold oracle','self-join','bounded input','replay and CAS','actor isolation and expiry']};
}
// A trusted host must supply records from authorized persistence, not from an AI response.
export async function loadApprovedRegistry(records:RegistryRecord[],policy:{reviewers:string[];now:number}){
 check(Array.isArray(records)&&records.length<=256&&num(policy.now)&&policy.reviewers.every(uuid),'INVALID_REGISTRY');
 const seen=new Set<string>(),out:RegistryRecord[]=[];
 const index=new Map<string,RegistryRecord[]>();
 for(const record of records){
  const approval=record.approval;
  check(approval.scope==='global'&&!approval.revoked&&policy.reviewers.includes(approval.reviewerId)&&num(approval.approvedAt,0,policy.now),'UNAPPROVED_OR_CHANGED');
  check(!seen.has(approval.hash),'DUPLICATE_APPROVAL');
  check(boundedJson(record.candidate),'INVALID_CANDIDATE');
  const compilerKey='graph-0.2:1:'+approval.hash;
  const rawHash=await digest(record.candidate);
  const stored=compiledRegistry.get(compilerKey);
  const parsed=stored?.rawHash===rawHash?stored.candidate:validateCandidate(record.candidate);
  check(stored?.rawHash===rawHash||approval.hash===await digest(parsed),'UNAPPROVED_OR_CHANGED');
  compiledRegistry.delete(compilerKey);
  compiledRegistry.set(compilerKey,{rawHash,candidate:parsed});
  if(compiledRegistry.size>128)compiledRegistry.delete(compiledRegistry.keys().next().value!);
  seen.add(approval.hash);
  const candidate=structuredClone(parsed);
  const entry={candidate,approval:structuredClone(approval)};
  const key=signature(candidate.metricKey,candidate.spec.metric.unit,candidate.spec.results.map(item=>item.semantic));
  const matches=index.get(key);
  if(matches)matches.push(entry);
  else index.set(key,[entry]);
  out.push(entry);
 }
 registryIndex.set(out,index);
 return out;
}

// Compose a review candidate with the same contribution policy and metric as an approved source.
// Only the trusted host supplies the authorized library. A proposal is never a Registry approval.
export async function proposeGraphCustomization(raw:unknown,library:RegistryRecord[]){
 const intent=draftOf(raw);
 if(intent.unresolved.length||intent.required.some(result=>intent.forbidden.includes(result)))return null;
 const required=semantics.filter(result=>intent.required.includes(result));
 const needsProgress=required.includes('progress');
 const sources=library.filter(record=>!record.approval.revoked&&record.candidate.metricKey===intent.metricKey&&record.candidate.spec.metric.unit===intent.unit)
  .sort((a,b)=>cmp(a.approval.hash,b.approval.hash));
 const feasible=sources.flatMap(record=>{
  const {spec}=record.candidate;
  const progress=spec.results.find(result=>result.semantic==='progress');
  const threshold=spec.graph.find(node=>node.id===progress?.from);
  const slot=needsProgress&&threshold?.op==='threshold@1'?spec.slots.find(item=>item.id===threshold.slot):undefined;
  if(needsProgress&&!slot)return [];
  if(!Object.entries(intent.slots).every(([key,value])=>slot?.id===key&&num(value,slot.min,slot.max)))return [];
  return [{record,slot}];
 });
 const chosen=feasible[0];
 if(!chosen)return null;
 const {record,slot}=chosen,source=record.candidate.spec;
 // Multiple different contribution bounds or goal domains require an explicit reviewed choice.
 if(feasible.some(item=>item.record.candidate.spec.metric.maxValue!==source.metric.maxValue||canonical(item.slot??null)!==canonical(slot??null)))return null;
 if(source.results.length===required.length&&required.every(result=>source.results.some(item=>item.semantic===result)))return null;
 const graph:Spec['graph']=[];
 if(required.includes('total')||needsProgress)graph.push({id:'sum',op:'sum_group@1'});
 if(required.includes('ranking'))graph.push({id:'member_sums',op:'sum_by_member@1'},{id:'ranking',op:'rank@1',from:'member_sums'});
 if(slot)graph.push({id:'progress',op:'threshold@1',from:'sum',slot:slot.id});
 const from={total:'sum',ranking:'ranking',progress:'progress'};
 const labels={total:'合計',ranking:'排名',progress:'共同目標進度'};
 const results=required.map(semantic=>({id:semantic,semantic,from:from[semantic],label:labels[semantic]}));
 const suffix=await digest({source:record.approval.hash,required});
 const candidate={metricKey:intent.metricKey,spec:{...source,title:source.metric.label,templateKey:'custom_'+suffix.slice(0,40),version:1,slots:slot?[slot]:[],graph,results}};
 const review=await reviewCandidate(candidate);
 return {candidate:review.candidate,candidateHash:review.hash,sourceHash:record.approval.hash};
}
function draftOf(raw:unknown):Draft{
 if(!boundedJson(raw)||!exact(raw,['schemaVersion','metricKey','unit','required','forbidden','slots','deadline','unresolved']))return fail('INVALID_INTENT_SPEC');
 if(raw.schemaVersion!=='0.2'||!key(raw.metricKey)||!units.includes(String(raw.unit))||!Array.isArray(raw.required)||!raw.required.length||raw.required.length>3||!Array.isArray(raw.forbidden)||!unique(raw.required)||!unique(raw.forbidden)||![...raw.required,...raw.forbidden].every(x=>semantics.includes(x as Semantic))||!isObject(raw.slots)||Object.keys(raw.slots).length>8||!Object.entries(raw.slots).every(([k,v])=>key(k)&&num(v))||(raw.deadline!==null&&!num(raw.deadline,1))||!Array.isArray(raw.unresolved)||raw.unresolved.length>8||!raw.unresolved.every(v=>textSafe(v)))return fail('INVALID_INTENT_SPEC');
 return structuredClone(raw) as Draft;
}
type Partition={id:string;answers:string[][];cost:number};
// Exact worst-case continuation cost for a bounded question bank.
export function chooseQuestion(hypotheses:string[],questions:Partition[],required=false){
 if(!unique(hypotheses)||hypotheses.length<2||hypotheses.length>256||questions.length>256)return null;
 const h=new Set(hypotheses),directCost=h.size-1;
 const feasible=questions.filter(q=>{
  const flat=q.answers.flat();return num(q.cost)&&q.answers.length>=2&&q.answers.every(a=>a.length>0)&&flat.length===h.size&&unique(flat)&&flat.every(x=>h.has(x));
 }).sort((a,b)=>cmp(a.id,b.id));
 const exactSearch=h.size<=12;
 const indices=new Map(hypotheses.map((value,index)=>[value,index]));
 const partitions=exactSearch?feasible.map(q=>q.answers.map(answer=>answer.reduce((mask,value)=>mask|(1<<indices.get(value)!),0))):[];
 const memo=new Map<number,number>();
 const size=(mask:number)=>{
  let n=0;
  for(;mask;mask&=mask-1)n++;
  return n;
 };
 function solve(mask:number):number{
  const cached=memo.get(mask);
  if(cached!==undefined)return cached;
  let best=size(mask)-1;
  for(let i=0;i<partitions.length;i++){
   const children=partitions[i]!.map(part=>part&mask).filter(Boolean);
   if(children.length<2||feasible[i]!.cost>=best)continue;
   best=Math.min(best,feasible[i]!.cost+Math.max(...children.map(solve)));
  }
  memo.set(mask,best);
  return best;
 }
 const ranked=feasible.map((q,i)=>{
  const continuation=exactSearch?Math.max(...partitions[i]!.map(solve)):Math.max(...q.answers.map(a=>a.length-1));
  const worstCost=q.cost+continuation;
  return {...q,net:directCost-worstCost,worstCost,optimal:exactSearch};
 }).sort((a,b)=>b.net-a.net||cmp(a.id,b.id));
 const best=ranked[0];
 return best&&(best.net>0||required&&best.net===0)?best:null;
}
function memoryValue(m:Memory,rec:RegistryRecord,slot:Spec['slots'][number],c:Context){
 return m.hash===rec.approval.hash&&m.slotId===slot.id&&m.groupId===c.groupId&&m.consented===true&&!m.revoked&&num(m.expiresAt,c.now+1)&&num(m.value,slot.min,slot.max)&&
  (m.scope==='personal'?m.ownerId===c.actor&&m.approvedBy===c.actor:m.scope==='group'&&c.members.includes(m.approvedBy)&&(c.groupApprovers??[]).includes(m.approvedBy));
}
export function planProduction(raw:unknown,library:RegistryRecord[],memory:Memory[],c:Context,policyVersion=1):Plan{
 contextOK(c);const d=draftOf(raw);
 check(library.length<=256&&memory.length<=256,'LIMIT_EXCEEDED');
 const p:Plan={status:'clarify',values:{},deadline:d.deadline,questions:[],sources:{},ranking:[]};
 if(d.unresolved.length||d.required.some(x=>d.forbidden.includes(x))){
  p.questions=[...d.unresolved.map((label,i)=>({id:'unresolved_'+i,label})),...(d.required.some(x=>d.forbidden.includes(x))?[{id:'conflict',label:'這項結果同時被要求與禁止，請確認。'}]:[])];return p;
 }
 // Hard gate before RRF. Exact subject identity, unit and output set: no excess disclosure or silent semantics.
 const index=registryIndex.get(library);
 const candidates=index?index.get(signature(d.metricKey,d.unit,d.required))??[]:library;
 const matches=candidates.filter(r=>{const s=r.candidate.spec;const outputs=new Set(s.results.map(x=>x.semantic));
  return !r.approval.revoked&&r.candidate.metricKey===d.metricKey&&s.metric.unit===d.unit&&outputs.size===d.required.length&&d.required.every(x=>outputs.has(x))&&!d.forbidden.some(x=>outputs.has(x))&&Object.keys(d.slots).every(k=>s.slots.some(x=>x.id===k));
 });
 if(!matches.length){p.status='needs_batch';return p;}
 // An explicit value must be feasible before ranking. If every version needs a correction,
 // keep the matches so the existing explicit clarification path can handle the value.
 const compatible=matches.filter(r=>r.candidate.spec.slots.every(s=>!Object.hasOwn(d.slots,s.id)||num(d.slots[s.id],s.min,s.max)));
 const eligible=policyVersion===1&&compatible.length?compatible:matches;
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
 const binding={specHash:rec.approval.hash,actor:c.actor,groupId:c.groupId,values:structuredClone(p.values),deadline:p.deadline,sources:structuredClone(p.sources),summary:{title:s.title,metric:s.metric,results:s.results,slots:s.slots}};
 return {status:'needs_instance_review',...binding,hash:await digest(binding)};
}
export async function createApprovedInstance(preview:Preview,approval:{hash:string;actor:string;confirmed:boolean},meta:{id:string;groupId:string;deadline:number},library:RegistryRecord[],c:Context):Promise<GraphInstance>{
 contextOK(c);
 const rec=library.find(r=>r.approval.hash===preview.specHash&&!r.approval.revoked);
 if(!rec||await digest(rec.candidate)!==rec.approval.hash)return fail('UNAPPROVED');
 const s=rec.candidate.spec;
 const summary={title:s.title,metric:s.metric,results:s.results,slots:s.slots};
 check(canonical(preview.summary)===canonical(summary),'PREVIEW_CHANGED');
 const binding={specHash:preview.specHash,actor:preview.actor,groupId:preview.groupId,values:preview.values,deadline:preview.deadline,sources:preview.sources,summary};
 check(preview.status==='needs_instance_review'&&approval.confirmed===true&&approval.actor===c.actor&&preview.actor===c.actor&&preview.groupId===c.groupId&&meta.groupId===c.groupId&&meta.deadline===preview.deadline&&num(meta.deadline,c.now+1)&&approval.hash===preview.hash&&preview.hash===await digest(binding),'CONFIRMATION_MISMATCH');
 // Preview summary is reconstructed by trusted host; approval binds spec and instance parameters, not raw client text.
 return createGraphInstance(rec.candidate.spec,preview.values,meta);
}
// Revision-bound, trusted-host clarification state. A digest is a freshness binding, not authentication.
// The host must persist one authoritative session and commit each transition by compare-and-swap.
type Choice={id:string;label:string;hashes:string[]};
export type ProductionQuestion={id:string;kind:'rule'|'slot'|'deadline'|'semantic';label:string;options:Choice[];min?:number;max?:number};
export type ProductionSession={revision:number;hash:string;actor:string;groupId:string;request:Draft;selected:string[]|null;status:Plan['status'];plan:Plan;question:ProductionQuestion|null;policyVersion?:1};
function nextQuestion(plan:Plan,library:RegistryRecord[],c:Context,policyVersion?:1):ProductionQuestion|null{
 if(plan.status!=='clarify'||!plan.questions.length)return null;
 const q=plan.questions[0]!;
 if(q.id==='rule'){
  const records=library.filter(r=>plan.ranking.some(x=>x.hash===r.approval.hash));
  const partitions:Partition[]=[],witnesses=new Map<string,{n:number;accept:string[];reject:string[]}>();
  // A concrete input whose admissibility actually differs between reviewed candidate programs.
  const limits=[...new Set(records.map(r=>r.candidate.spec.metric.maxValue))].sort((a,b)=>a-b);
  for(const n of limits.slice(0,-1).map(n=>n+1)){
   const accept=records.filter(r=>r.candidate.spec.metric.maxValue>=n).map(r=>r.approval.hash),reject=records.filter(r=>r.candidate.spec.metric.maxValue<n).map(r=>r.approval.hash);
   const key='bound_'+String(n).padStart(9,'0');
   witnesses.set(key,{n,accept,reject});partitions.push({id:key,answers:[accept,reject],cost:1});
  }
  // Persisted v0 sessions must reconstruct the original challenge byte for byte.
  const selected=policyVersion===1?chooseQuestion(records.map(r=>r.approval.hash),partitions,true):
   [...partitions].sort((a,b)=>Math.max(...a.answers.map(x=>x.length))-Math.max(...b.answers.map(x=>x.length))||cmp(a.id,b.id))[0];
  const witness=selected?witnesses.get(selected.id):undefined;
  if(witness)return {id:'rule',kind:'rule',label:'例如單筆申報 '+witness.n+' '+records[0]!.candidate.spec.metric.unit+'，應該接受還是拒絕？',options:[{id:'accept',label:'接受這筆紀錄',hashes:witness.accept},{id:'reject',label:'拒絕這筆紀錄',hashes:witness.reject}]};
  // If arithmetic is identical, do not invent a behavioural difference. Explicit version selection or semantic review.
  if(records.length>12)return {id:'rule',kind:'semantic',label:'候選規則過多，需由批次審查縮小範圍。',options:[]};
  const label=policyVersion===1?'選擇已審查規則及版本。':'選擇已審查規則及版本；沒有已證明的單筆上限差異。';
  return {id:'rule',kind:'rule',label,options:records.map(r=>({id:r.approval.hash,label:r.candidate.spec.title+'｜'+r.candidate.spec.metric.label+'｜版本 '+r.candidate.spec.version+'｜'+(policyVersion===1?'單筆上限 '+r.candidate.spec.metric.maxValue+' '+r.candidate.spec.metric.unit+'｜':'')+r.candidate.spec.slots.map(s=>s.min+'–'+s.max+' '+s.unit).join('、'),hashes:[r.approval.hash]}))};
 }
 if(q.id==='deadline')return {id:q.id,kind:'deadline',label:q.label,options:[],min:c.now+1,max:Number.MAX_SAFE_INTEGER};
 if(q.id==='conflict'||q.id.startsWith('unresolved_'))return {id:q.id,kind:'semantic',label:q.label,options:[]};
 const slot=library.find(r=>r.approval.hash===plan.hash)?.candidate.spec.slots.find(s=>s.id===q.id);
 if(!slot)return fail('QUESTION_CONTRACT');
 return {id:q.id,kind:'slot',label:q.label,options:[],min:slot.min,max:slot.max};
}
async function computeSession(raw:unknown,selected:string[]|null,revision:number,library:RegistryRecord[],memory:Memory[],c:Context,policyVersion?:1):Promise<ProductionSession>{
 contextOK(c);const request=draftOf(raw);
 check(num(revision,0,64),'SESSION_LIMIT');
 const effective=selected?library.filter(r=>selected.includes(r.approval.hash)):library;
 // A changed candidate set must invalidate a stale selection, rather than silently choosing a new version.
 if(selected)check(effective.length===selected.length&&effective.every(r=>!r.approval.revoked),'STALE_SELECTION');
 const plan=planProduction(request,effective,memory,c,policyVersion??0),question=nextQuestion(plan,effective,c,policyVersion);
 const binding={revision,actor:c.actor,groupId:c.groupId,request,selected,status:plan.status,plan,question,...(policyVersion===1?{policyVersion}:{})};
 // Use actual current registry contents and authority, but do not include a moving clock in the digest.
 // Deadline minimum is evaluated live on each answer; omit it from freshness binding to allow time to pass.
 const fixedQuestion=question?.kind==='deadline'?{...question,min:0}:question;
 const registry=library.filter(r=>r.candidate.metricKey===request.metricKey&&r.candidate.spec.metric.unit===request.unit).map(r=>r.approval).sort((a,b)=>cmp(a.hash,b.hash));
 return {...binding,hash:await digest({...binding,question:fixedQuestion,registry})};
}
export function beginProduction(raw:unknown,library:RegistryRecord[],memory:Memory[],c:Context,selected:string[]|null=null){
 return computeSession(raw,selected,0,library,memory,c,1);
}
export async function currentSession(previous:ProductionSession,library:RegistryRecord[],memory:Memory[],c:Context){
 check(previous.actor===c.actor&&previous.groupId===c.groupId,'SESSION_FORBIDDEN');
 const current=await computeSession(previous.request,previous.selected,previous.revision,library,memory,c,previous.policyVersion);
 check(current.hash===previous.hash,'STALE_CHALLENGE');return current;
}
export async function answerProduction(previous:ProductionSession,answer:unknown,library:RegistryRecord[],memory:Memory[],c:Context){
 const current=await currentSession(previous,library,memory,c),q=current.question;
 if(!q||!exact(answer,['revision','challengeHash','questionId','value'])||answer.revision!==current.revision||answer.challengeHash!==current.hash||answer.questionId!==q.id)return fail('STALE_OR_INVALID_ANSWER');
 const raw=structuredClone(current.request);let selected=current.selected;
 if(q.kind==='rule'){
  const option=q.options.find(x=>x.id===answer.value);if(!option)return fail('INVALID_CHOICE');selected=option.hashes;
 }else if(q.kind==='deadline'||q.kind==='slot'){
  if(!num(answer.value,q.min,q.max))return fail('INVALID_VALUE');
  if(q.kind==='deadline')raw.deadline=answer.value;else raw.slots[q.id]=answer.value;
 }else return fail('SEMANTIC_REVIEW_REQUIRED');
 return computeSession(raw,selected,current.revision+1,library,memory,c,current.policyVersion);
}
// A one-time edit must not modify the remembered preference or bypass the preview.
export async function reviseProductionSlot(previous:ProductionSession,edit:unknown,library:RegistryRecord[],memory:Memory[],c:Context){
 const current=await currentSession(previous,library,memory,c);
 if(current.status!=='ready_for_review'||!exact(edit,['revision','challengeHash','slotId','value'])||edit.revision!==current.revision||edit.challengeHash!==current.hash)return fail('STALE_OR_INVALID_ANSWER');
 const slot=library.find(r=>r.approval.hash===current.plan.hash)?.candidate.spec.slots.find(s=>s.id===edit.slotId);
 if(!slot||!num(edit.value,slot.min,slot.max))return fail('INVALID_VALUE');
 const request=structuredClone(current.request);request.slots[slot.id]=edit.value;
 return computeSession(request,current.selected,current.revision+1,library,memory,c,current.policyVersion);
}
export async function previewProduction(previous:ProductionSession,library:RegistryRecord[],memory:Memory[],c:Context){
 const current=await currentSession(previous,library,memory,c);
 return prepareInstance(current.plan,library,c);
}

type View={viewerId:string;width:number;fontScale:number;mode:'inline'|'expanded'};
type ResultItem=Projection['results'][number];
type Layout={id:string;order:'task_first'|'results_first';pair:boolean;score:number;metrics:{task:number;information:number;rows:number}};

function estimatedTextWidth(text:string){
 return Array.from(text).reduce((pixels,char)=>pixels+(/^[\x20-\x7e]$/.test(char)?8:16),0);
}
export type GraphVisual={kind:'progress';componentId:string;label:string;value:number;max:number};
// Stable, instance-scoped opaque DOM identity. No raw member UUID in the wire. Collision is checked.
function memberToken(surfaceId:string,id:string){let a=2166136261,b=0x9e3779b9;for(const c of surfaceId+':'+id){a=Math.imul(a^c.charCodeAt(0),16777619);b=Math.imul(b^c.charCodeAt(0),2246822519);}return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');}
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
 const tokens=new Map(ids.map(id=>[id,memberToken(surfaceId,id)]));
 check(unique([...tokens.values()]),'MEMBER_KEY_COLLISION');
 const fmt=(n:number)=>n.toLocaleString('zh-TW');
 const render=(x:ResultItem)=>{
  const base='result-'+x.id;const children=[text(base+'-label',x.label,'h3')];
  if(x.semantic==='total'&&typeof x.value==='number')children.push(text(base+'-value',fmt(x.value)+' '+x.unit,'h2'));
  if(x.semantic==='progress'&&isObject(x.value)){
   const q=x.value;children.push(text(base+'-value',fmt(Number(q.current))+' / '+fmt(Number(q.target))+' '+x.unit,'h2'),text(base+'-state',q.met?'已達標':'尚差 '+fmt(Number(q.target)-Number(q.current))+' '+x.unit,'caption'));
  }
  if(x.semantic==='ranking'&&Array.isArray(x.value)){
   if(!x.value.length)children.push(text(base+'-empty','尚無參與者。','caption'));
   const shown=v.mode==='inline'&&x.value.length>4?x.value.filter((row,index)=>index<3||row.memberId===v.viewerId):x.value;
   const hidden=x.value.filter(row=>!shown.includes(row));
   const rowText=(row:typeof x.value[number])=>text(base+'-member-'+tokens.get(row.memberId),'第 '+row.rank+' 名 · '+memberName(row.memberId)+' · '+fmt(row.value)+' '+x.unit);
   for(const row of shown)children.push(rowText(row));
   if(hidden.length)children.push(col(base+'-overflow',hidden.map(rowText)));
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
// Estimate scan effort from structural blocks, independent of changing numeric values.
export function compileExperience(surfaceId:string,p:Projection,v:View){
 try{
  check(/^[a-zA-Z0-9_-]{1,100}$/.test(surfaceId),'INVALID_SURFACE_ID');validateProjection(p,v);
  const results=structuredClone(p.results);
  const width=v.width/v.fontScale;
  const columnWidth=(width-80-16)/2;
  const eligiblePair=width>=400&&results.length===2&&results.every(x=>
   x.semantic==='total'&&Math.max(estimatedTextWidth(x.label),estimatedTextWidth('9,007,199,254,740,991 '+x.unit))<=columnWidth);
  const candidates:Layout[]=[];
  for(const order of ['results_first','task_first'] as const)for(const pair of [false,true]){
   if(pair&&!eligiblePair)continue;
   const rows=pair?1:results.length;
   const hasAction=p.allowedActions.length>0;
   const metrics={task:hasAction&&order==='results_first'?rows:0,information:hasAction&&order==='task_first'?1:0,rows};
   const score=100/(1+metrics.task+metrics.information+metrics.rows);
   candidates.push({id:order+(pair?'_pair':'_stack'),order,pair,score,metrics});
  }
  const feasible=candidates.flatMap(l=>{
   const wire=buildWire(surfaceId,p,v,l);
   try{
    const parsed=parseSurface(wire,'graph');
    const buttons=[...parsed.components.values()].filter(x=>x.component==='Button');
    check(buttons.length===p.allowedActions.length&&buttons.every(x=>p.allowedActions.includes(x.action.name as 'join'|'append_own')),'ACTION_MISMATCH');
    check(results.every(x=>parsed.components.has('result-'+x.id)),'MISSING_RESULT');
    check(parsed.components.size<=96,'COMPONENT_LIMIT');
    for(const item of results.filter(x=>x.semantic==='ranking'))check(Array.isArray(item.value)&&item.value.every(row=>parsed.components.has('result-'+item.id+'-member-'+memberToken(surfaceId,row.memberId))),'MISSING_RANK_ROW');
    return [{l,wire}];
   }catch{return [];}
  }).sort((a,b)=>a.l.metrics.task-b.l.metrics.task||
   a.l.metrics.information-b.l.metrics.information||a.l.metrics.rows-b.l.metrics.rows||cmp(a.l.id,b.l.id));
  const chosen=feasible[0];if(!chosen)return {status:'reject' as const,reason:'NO_SAFE_LAYOUT'};
  const visuals:GraphVisual[]=results.flatMap(x=>x.semantic==='progress'&&isObject(x.value)?[{kind:'progress' as const,componentId:'result-'+x.id,label:x.label,value:Number(x.value.current),max:Number(x.value.target)}]:[]);
  return {status:'pass' as const,wire:chosen.wire,visuals,plan:{layout:chosen.l.id,results,actions:p.allowedActions,mode:v.mode},report:{candidates:candidates.map(x=>({...x,eligible:feasible.some(f=>f.l.id===x.id)})),hardGates:[{id:'semantic_projection',pass:true},{id:'allowed_actions',pass:true},{id:'result_reachability',pass:true},{id:'bounded_safe_surface',pass:true}],quality:'proxy_only' as const}};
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
