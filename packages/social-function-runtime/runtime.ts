// IFWEE Runtime 0.1：純交易轉移核心；輸入 state 與 auth context 僅允許可信宿主提供。
// 不含資料庫、網路、AI、時鐘讀取或 UI；宿主須在同一 CAS/交易提交 state 與事件。
import templateSchema from '../../schemas/function-template.schema.json' with {type:'json'};
import commandSchema from '../../schemas/command.schema.json' with {type:'json'};

type Obj=Record<string,unknown>;
const record=(x:unknown):x is Obj=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
function canonical(v:unknown):string {
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 if(record(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
 return JSON.stringify(v);
}
// 限定 JSON 深度及大小；拒絕循環/非 JSON 資料，避免動態程式或無限遞迴。
function bounded(value:unknown):boolean{
 let nodes=0;
 function visit(v:unknown,d:number):boolean{
  if(++nodes>10000||d>16)return false;
  if(v===null||typeof v==='boolean'||typeof v==='string')return true;
  if(typeof v==='number')return Number.isFinite(v);
  if(Array.isArray(v))return v.every(x=>visit(x,d+1));
  if(!record(v)||Object.getPrototypeOf(v)!==Object.prototype)return false;
  return Object.entries(v).every(([k,x])=>k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&visit(x,d+1));
 }
 return visit(value,1)&&new TextEncoder().encode(JSON.stringify(value)).length<=65536;
}
// 僅解釋 repository 目前機器契約使用的 JSON Schema 關鍵字；其他關鍵字安全拒絕。
// 不是任意 JSON Schema 的通用驗證器。schema 本身由程式固定匯入，模板無法提供 schema。
const keywords=new Set(['$schema','title','type','const','enum','properties','required','additionalProperties','minProperties','minItems','maxItems','items','minLength','maxLength','pattern','format','minimum','maximum','oneOf','anyOf','allOf','not','if','then','else']);
function supportedSchema(schema:unknown):boolean{
 if(!record(schema)||Object.keys(schema).some(k=>!keywords.has(k)))return false;
 if(schema.type!==undefined&&!['object','array','string','integer'].includes(String(schema.type)))return false;
 if(schema.format!==undefined&&schema.format!=='uuid')return false;
 if(schema.properties!==undefined&&(!record(schema.properties)||!Object.values(schema.properties).every(supportedSchema)))return false;
 for(const k of ['items','not','if','then','else'])if(schema[k]!==undefined&&!supportedSchema(schema[k]))return false;
 for(const k of ['allOf','anyOf','oneOf'])if(schema[k]!==undefined&&(!Array.isArray(schema[k])||!(schema[k] as unknown[]).every(supportedSchema)))return false;
 return true;
}
function matches(schema:unknown,value:unknown):boolean{
 if(!record(schema)||Object.keys(schema).some(k=>!keywords.has(k)))return false;
 if(schema.type==='object'&&!record(value))return false;
 if(schema.type==='array'&&!Array.isArray(value))return false;
 if(schema.type==='string'&&typeof value!=='string')return false;
 if(schema.type==='integer'&&!Number.isSafeInteger(value))return false;
 if(schema.type!==undefined&&!['object','array','string','integer'].includes(String(schema.type)))return false;
 if('const' in schema&&canonical(schema.const)!==canonical(value))return false;
 if(Array.isArray(schema.enum)&&!schema.enum.some(x=>canonical(x)===canonical(value)))return false;
 if(typeof value==='number'){
  if(typeof schema.minimum==='number'&&value<schema.minimum)return false;
  if(typeof schema.maximum==='number'&&value>schema.maximum)return false;
 }
 if(typeof value==='string'){
  const len=[...value].length;
  if(typeof schema.minLength==='number'&&len<schema.minLength)return false;
  if(typeof schema.maxLength==='number'&&len>schema.maxLength)return false;
  if(typeof schema.pattern==='string'&&!new RegExp(schema.pattern).test(value))return false;
  if(schema.format!==undefined&&(schema.format!=='uuid'||!uuid(value)))return false;
 }
 if(Array.isArray(value)){
  if(typeof schema.minItems==='number'&&value.length<schema.minItems)return false;
  if(typeof schema.maxItems==='number'&&value.length>schema.maxItems)return false;
  if(schema.items!==undefined&&!value.every(v=>matches(schema.items,v)))return false;
 }
 if(record(value)){
  const props=record(schema.properties)?schema.properties:{};
  if(typeof schema.minProperties==='number'&&Object.keys(value).length<schema.minProperties)return false;
  if(Array.isArray(schema.required)&&!schema.required.every(k=>typeof k==='string'&&Object.hasOwn(value,k)))return false;
  for(const [k,v] of Object.entries(value)){
   if(Object.hasOwn(props,k)){if(!matches(props[k],v))return false;}
   else if(schema.additionalProperties===false)return false;
  }
 }
 if(Array.isArray(schema.allOf)&&!schema.allOf.every(s=>matches(s,value)))return false;
 if(Array.isArray(schema.anyOf)&&!schema.anyOf.some(s=>matches(s,value)))return false;
 if(Array.isArray(schema.oneOf)&&schema.oneOf.filter(s=>matches(s,value)).length!==1)return false;
 if(schema.not!==undefined&&matches(schema.not,value))return false;
 if(schema.if!==undefined){
  const branch=matches(schema.if,value)?schema.then:schema.else;
  if(branch!==undefined&&!matches(branch,value))return false;
 }
 return true;
}

type Metric={key:string;label:string;maxValue:number;weight:number};
type MetricConfig={metrics:Metric[];displayDivisor:number;displayUnit:string};
type ActivityConfig={totalCost:number;minParticipants:number;maxParticipants:number};
type Config=MetricConfig|ActivityConfig;
type EventType='join_function'|'submit_entry'|'save_my_condition'|'request_solve'|'configure_activity'|'confirm_revision'|'decline';
type Primitive='join'|'append_metric'|'sum_weighted'|'rank'|'save_condition'|'solve'|'invalidate_if_changed'|'configure'|'confirm_proposal'|'decline';
export type Template={schemaVersion:'0.1';runtimeVersion:'0.1';templateKey:string;version:number;title:string;config:Config;program:Partial<Record<EventType,Primitive[]>>;ui:{type:string;label:string;event?:EventType}[]};
export type Command={operationId:string;instanceId:string;expectedRevision:number;eventType:EventType;payload:Obj};
type Condition={intent:'accept'|'decline'|'conditional';maxCost?:number;minParticipants?:number;requiredMemberId?:string;requiredRole?:string};
type Member={id:string;roles:string[]};
export type AuthContext={actor:string;groupId:string;members:Member[];now:number;revoked?:boolean};
type Solution={ids:string[];costs:Record<string,number>};
type Ranking={id:string;score:number;rank:number};
type Entry={actor:string;metricKey:string;value:number};
type Code='INVALID_INPUT'|'UNAUTHENTICATED'|'FORBIDDEN'|'NOT_FOUND'|'REVISION_CONFLICT'|'OPERATION_CONFLICT'|'EXPIRED'|'TEMPLATE_REVOKED'|'UNSUPPORTED_EVENT'|'UNSUPPORTED_VERSION'|'LIMIT_EXCEEDED'|'INTERNAL_ERROR';
export type Projection={revision:number;proposalRevision:number;status:string;title:string;config:Config;solution:Solution|null;confirmed:string[];ranking:Ranking[];participants:string[]};
type Success={ok:true;operationId:string;revision:number;projection:Projection};
export type Result=Success|{ok:false;operationId?:string;code:Code;message:string};
type Logged={operationId:string;actor:string;fingerprint:string;result:Success};
export type Instance={id:string;groupId:string;ownerId:string;deadline:number;template:Template;config:Config;revision:number;proposalRevision:number;conditions:Record<string,Condition>;participants:string[];entries:Entry[];ranking:Ranking[];solution:Solution|null;confirmed:string[];events:Logged[]};
class Rejection extends Error{readonly code:Code;constructor(code:Code){super(code);this.code=code;}}
const fail=(code:Code):never=>{throw new Rejection(code);};
const activity=(c:Config):c is ActivityConfig=>'totalCost' in c;
const metric=(c:Config):c is MetricConfig=>'metrics' in c;
export function validateTemplate(input:unknown):Template{
 if(!bounded(input))return fail('LIMIT_EXCEEDED');
 if(record(input)&&(input.runtimeVersion!=='0.1'||input.schemaVersion!=='0.1'))return fail('UNSUPPORTED_VERSION');
 if(!supportedSchema(templateSchema)||!matches(templateSchema,input))return fail('INVALID_INPUT');
 const t=input as Template;
 if(activity(t.config)&&t.config.minParticipants>t.config.maxParticipants)return fail('INVALID_INPUT');
 if(metric(t.config)&&new Set(t.config.metrics.map(m=>m.key)).size!==t.config.metrics.length)return fail('INVALID_INPUT');
 if(t.ui.some(u=>u.type==='button'&&(!u.event||!Object.hasOwn(t.program,u.event))||
  (activity(t.config)&&['metric_form','ranking'].includes(u.type))||
  (metric(t.config)&&['condition_form','solution'].includes(u.type))))return fail('INVALID_INPUT');
 return structuredClone(t);
}
export function createInstance(input:unknown,meta:{id:string;groupId:string;ownerId:string;deadline:number}):Instance{
 if(!uuid(meta.id)||!uuid(meta.groupId)||!uuid(meta.ownerId)||!integer(meta.deadline,1,Number.MAX_SAFE_INTEGER))return fail('INVALID_INPUT');
 const template=validateTemplate(input);
 return {...meta,template,config:structuredClone(template.config),revision:0,proposalRevision:0,conditions:{},participants:[],entries:[],ranking:[],solution:null,confirmed:[],events:[]};
}
function authorize(s:Instance,ctx:AuthContext){
 if(!uuid(ctx.actor))return fail('UNAUTHENTICATED');
 if(ctx.groupId!==s.groupId||!ctx.members.some(m=>m.id===ctx.actor))return fail('FORBIDDEN');
 if(ctx.revoked)return fail('TEMPLATE_REVOKED');
 if(!integer(ctx.now,0,Number.MAX_SAFE_INTEGER)||ctx.members.some(m=>!uuid(m.id)||!Array.isArray(m.roles)||m.roles.some(r=>!['driver','host','organizer'].includes(r)))||new Set(ctx.members.map(m=>m.id)).size!==ctx.members.length)return fail('INVALID_INPUT');
 if(ctx.members.length>12)return fail('LIMIT_EXCEEDED');
}
function projection(s:Instance,ctx:AuthContext):Projection{
 return structuredClone({revision:s.revision,proposalRevision:s.proposalRevision,title:s.template.title,config:s.config,solution:s.solution,confirmed:s.confirmed,ranking:s.ranking,participants:s.participants,status:ctx.now>=s.deadline?'expired':activity(s.config)?s.solution?s.solution.ids.every(id=>s.confirmed.includes(id))?'confirmed':'feasible':'collecting':'accepting_entries'});
}
export function readProjection(s:Instance,ctx:AuthContext):Projection{authorize(s,ctx);return projection(s,ctx);}
export function readMyCondition(s:Instance,ctx:AuthContext):Condition|null{authorize(s,ctx);return structuredClone(s.conditions[ctx.actor]??null);}
function solve(s:Instance,ctx:AuthContext):Solution|null{
 const c=s.config;if(!activity(c))return fail('UNSUPPORTED_EVENT');
 const eligible=ctx.members.filter(m=>['accept','conditional'].includes(s.conditions[m.id]?.intent??'')).sort((a,b)=>cmp(a.id,b.id));
 let best:Solution|null=null;
 for(let mask=1;mask<(1<<eligible.length);mask++){
  const chosen=eligible.filter((_,i)=>(mask&(1<<i))!==0);
  if(chosen.length<c.minParticipants||chosen.length>c.maxParticipants||best&&chosen.length<best.ids.length)continue;
  const ids=chosen.map(m=>m.id);
  const costs=Object.fromEntries(ids.map((id,i)=>[id,Math.floor(c.totalCost/ids.length)+(i<c.totalCost%ids.length?1:0)]));
  if(!chosen.every(m=>{
   const v=s.conditions[m.id]!;
   return (v.maxCost===undefined||costs[m.id]!<=v.maxCost)&&(v.minParticipants===undefined||ids.length>=v.minParticipants)&&
    (v.requiredMemberId===undefined||ids.includes(v.requiredMemberId))&&(v.requiredRole===undefined||chosen.some(p=>p.roles.includes(v.requiredRole!)));
  }))continue;
  if(!best||ids.length>best.ids.length||canonical(ids)<canonical(best.ids))best={ids,costs};
 }
 return best;
}
type Execution={s:Instance;before:Instance;ctx:AuthContext;command:Command;totals:Map<string,number>};
const primitives:Record<Primitive,(e:Execution)=>void>={
 join:({s,ctx})=>{if(!s.participants.includes(ctx.actor)){if(s.participants.length>=12)return fail('LIMIT_EXCEEDED');s.participants.push(ctx.actor);}s.participants.sort(cmp);},
 append_metric:({s,ctx,command})=>{
  const c=s.config;if(!metric(c))return fail('UNSUPPORTED_EVENT');
  if(!s.participants.includes(ctx.actor))return fail('FORBIDDEN');
  const key=command.payload.metricKey,m=c.metrics.find(x=>x.key===key),v=command.payload.value;
  if(!m||!integer(v,0,m.maxValue))return fail('INVALID_INPUT');
  if(s.entries.filter(x=>x.actor===ctx.actor).length>=1000)return fail('LIMIT_EXCEEDED');
  s.entries.push({actor:ctx.actor,metricKey:m.key,value:v});
 },
 sum_weighted:({s,totals})=>{
  const c=s.config;if(!metric(c))return fail('UNSUPPORTED_EVENT');
  for(const id of s.participants)totals.set(id,0);
  for(const e of s.entries){const m=c.metrics.find(x=>x.key===e.metricKey);if(!m)return fail('INVALID_INPUT');const n=(totals.get(e.actor)??0)+e.value*m.weight;if(!Number.isSafeInteger(n))return fail('LIMIT_EXCEEDED');totals.set(e.actor,n);}
 },
 rank:({s,totals})=>{
  const c=s.config;if(!metric(c))return fail('UNSUPPORTED_EVENT');
  const sorted=[...totals].sort((a,b)=>b[1]-a[1]||cmp(a[0],b[0]));
  let last:number|undefined,rank=0;
  s.ranking=sorted.map(([id,n],i)=>{if(n!==last)rank=i+1;last=n;return{id,score:n/c.displayDivisor,rank};});
 },
 save_condition:({s,ctx,command})=>{
  const v=command.payload as Condition;
  if(v.requiredMemberId&&!ctx.members.some(m=>m.id===v.requiredMemberId))return fail('INVALID_INPUT');
  if(v.intent!=='conditional'&&Object.keys(v).length!==1)return fail('INVALID_INPUT');
  if(!Object.hasOwn(s.conditions,ctx.actor)&&Object.keys(s.conditions).length>=12)return fail('LIMIT_EXCEEDED');
  s.conditions[ctx.actor]=structuredClone(v);
 },
 decline:({s,ctx})=>{if(!Object.hasOwn(s.conditions,ctx.actor)&&Object.keys(s.conditions).length>=12)return fail('LIMIT_EXCEEDED');s.conditions[ctx.actor]={intent:'decline'};},
 configure:({s,ctx,command})=>{
  if(ctx.actor!==s.ownerId)return fail('FORBIDDEN');
  const c=command.payload as ActivityConfig;
  if(c.minParticipants>c.maxParticipants)return fail('INVALID_INPUT');
  s.config=structuredClone(c);
 },
 solve:({s,ctx})=>{s.solution=solve(s,ctx);},
 invalidate_if_changed:({s,before})=>{
  if(canonical(s.config)!==canonical(before.config)||canonical(s.conditions)!==canonical(before.conditions)||canonical(s.solution)!==canonical(before.solution)){
   if(s.proposalRevision>=Number.MAX_SAFE_INTEGER)return fail('LIMIT_EXCEEDED');
   s.proposalRevision++;s.confirmed=[];
  }
 },
 confirm_proposal:({s,ctx,command})=>{
  if(command.payload.proposalRevision!==s.proposalRevision||canonical(solve(s,ctx))!==canonical(s.solution))return fail('REVISION_CONFLICT');
  if(!s.solution?.ids.includes(ctx.actor))return fail('FORBIDDEN');
  if(!s.confirmed.includes(ctx.actor))s.confirmed.push(ctx.actor);s.confirmed.sort(cmp);
 }
};
export function validateCommand(input:unknown):Command{
 if(!supportedSchema(commandSchema)||!bounded(input)||!matches(commandSchema,input))return fail('INVALID_INPUT');
 return input as Command;
}
export function canonicalCommand(input:unknown):string{return canonical(validateCommand(input));}
export function execute(state:Instance,ctx:AuthContext,input:unknown):{state:Instance;result:Result}{
 const operationId=record(input)&&uuid(input.operationId)?input.operationId:undefined;
 try{
  authorize(state,ctx);
  validateTemplate(state.template);
  const command=validateCommand(input);
  if(command.instanceId!==state.id)return fail('NOT_FOUND');
  const fingerprint=canonical(command);
  const previous=state.events.find(e=>e.operationId===command.operationId);
  if(previous){if(previous.actor!==ctx.actor||previous.fingerprint!==fingerprint)return fail('OPERATION_CONFLICT');return{state,result:structuredClone(previous.result)};}
  if(ctx.now>=state.deadline)return fail('EXPIRED');
  if(command.expectedRevision!==state.revision)return fail('REVISION_CONFLICT');
  if(state.revision>=Number.MAX_SAFE_INTEGER)return fail('LIMIT_EXCEEDED');
  const program=Object.hasOwn(state.template.program,command.eventType)?state.template.program[command.eventType]:undefined;
  if(!program)return fail('UNSUPPORTED_EVENT');
  const s=structuredClone(state);
  const e={s,before:state,ctx,command,totals:new Map<string,number>()};
  for(const key of program){if(!Object.hasOwn(primitives,key))return fail('UNSUPPORTED_EVENT');primitives[key](e);}
  s.revision++;
  const result:Success={ok:true,operationId:command.operationId,revision:s.revision,projection:projection(s,ctx)};
  s.events.push({operationId:command.operationId,actor:ctx.actor,fingerprint,result:structuredClone(result)});
  return{state:s,result};
 }catch(error){
  const code=error instanceof Rejection?error.code:'INTERNAL_ERROR';
  return{state,result:{ok:false,...(operationId?{operationId}:{}),code,message:code}};
 }
}

// Reuse the fixed, allowlisted schema checker in the versioned graph core; no legacy behavior change.
export {bounded as boundedJson,supportedSchema as supportedFixedSchema,matches as matchesFixedSchema};
