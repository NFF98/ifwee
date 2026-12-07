// Runtime 0.2, pure trusted-host core; not an HTTP or database authorization boundary.
// Only self-reported numeric contributions with group-visible aggregates are supported.
import specSchema from '../../schemas/graph-template.schema.json' with {type:'json'};
import commandSchema from '../../schemas/graph-command.schema.json' with {type:'json'};
import {boundedJson,supportedFixedSchema,matchesFixedSchema} from './runtime.ts';
type Unit='m'|'km'|'min'|'yen'|'count'|'point';
type Node={id:string;op:'sum_group@1'|'sum_by_member@1'}|{id:string;op:'rank@1';from:string}|{id:string;op:'threshold@1';from:string;slot:string};
type Semantic='total'|'ranking'|'progress';
type Kind='number'|'member_totals'|'ranked'|'progress';
type Slot={id:string;unit:Unit;min:number;max:number};
type GraphSpec={schemaVersion:'0.2';runtimeVersion:'0.2';templateKey:string;version:number;title:string;metric:{label:string;unit:Unit;maxValue:number};slots:Slot[];graph:Node[];results:{id:string;semantic:Semantic;from:string;label:string}[];interaction:{event:'append_own';label:string}};
type Command={instanceId:string;operationId:string;expectedRevision:number;event:'join';payload:Record<string,never>}|{instanceId:string;operationId:string;expectedRevision:number;event:'append_own';payload:{value:number}};
type Context={actor:string;groupId:string;members:string[];now:number;revoked?:boolean};
type Entry={actor:string;value:number};
type Logged={operationId:string;actor:string;fingerprint:string};
export type GraphInstance={id:string;groupId:string;deadline:number;spec:GraphSpec;slots:Record<string,number>;revision:number;participants:string[];entries:Entry[];events:Logged[]};
type Code='INVALID_INPUT'|'UNSUPPORTED_VERSION'|'FORBIDDEN'|'EXPIRED'|'REVOKED'|'OPERATION_CONFLICT'|'REVISION_CONFLICT'|'LIMIT_EXCEEDED'|'NOT_FOUND'|'INTERNAL_ERROR';
class Reject extends Error{readonly code:Code;constructor(code:Code){super(code);this.code=code;}}
const fail=(code:Code):never=>{throw new Reject(code);};
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const object=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const unique=(xs:string[])=>new Set(xs).size===xs.length;
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
const kinds:Record<Semantic,Kind>={total:'number',ranking:'ranked',progress:'progress'};
const plus=(a:number,b:number)=>{const sum=a+b;if(!Number.isSafeInteger(sum))return fail('LIMIT_EXCEEDED');return sum;};
export function validateGraphSpec(input:unknown):GraphSpec{
 if(!boundedJson(input))return fail('LIMIT_EXCEEDED');
 if(object(input)&&(input.schemaVersion!=='0.2'||input.runtimeVersion!=='0.2'))return fail('UNSUPPORTED_VERSION');
 if(!supportedFixedSchema(specSchema)||!matchesFixedSchema(specSchema,input))return fail('INVALID_INPUT');
 const s=structuredClone(input) as GraphSpec;
 if(!unique(s.slots.map(x=>x.id))||!unique(s.graph.map(x=>x.id))||!unique(s.results.map(x=>x.id)))return fail('INVALID_INPUT');
 if(s.slots.some(x=>x.min>x.max||x.unit!==s.metric.unit))return fail('INVALID_INPUT');
 const known=new Map<string,Kind>(),edges=new Map<string,string>(),usedSlots=new Set<string>();
 for(const n of s.graph){
  switch(n.op){
   case 'sum_group@1':known.set(n.id,'number');break;
   case 'sum_by_member@1':known.set(n.id,'member_totals');break;
   case 'rank@1':
    if(known.get(n.from)!=='member_totals')return fail('INVALID_INPUT');
    edges.set(n.id,n.from);known.set(n.id,'ranked');break;
   case 'threshold@1':
    if(known.get(n.from)!=='number'||!s.slots.some(x=>x.id===n.slot))return fail('INVALID_INPUT');
    edges.set(n.id,n.from);usedSlots.add(n.slot);known.set(n.id,'progress');break;
   default:return fail('INVALID_INPUT');
  }
 }
 const reachable=new Set<string>();
 for(const r of s.results){
  if(known.get(r.from)!==kinds[r.semantic])return fail('INVALID_INPUT');
  let at:string|undefined=r.from;
  while(at!==undefined&&!reachable.has(at)){reachable.add(at);at=edges.get(at);}
 }
 if(reachable.size!==s.graph.length||usedSlots.size!==s.slots.length)return fail('INVALID_INPUT');
 return s;
}
export function createGraphInstance(input:unknown,slotValues:unknown,meta:{id:string;groupId:string;deadline:number}):GraphInstance{
 if(!uuid(meta.id)||!uuid(meta.groupId)||!integer(meta.deadline,1,Number.MAX_SAFE_INTEGER))return fail('INVALID_INPUT');
 const spec=validateGraphSpec(input);
 if(!boundedJson(slotValues)||!object(slotValues)||Object.keys(slotValues).length!==spec.slots.length)return fail('INVALID_INPUT');
 const slots:Record<string,number>=Object.create(null);
 for(const slot of spec.slots){
  const v=slotValues[slot.id];if(!Object.hasOwn(slotValues,slot.id)||!integer(v,slot.min,slot.max))return fail('INVALID_INPUT');
  slots[slot.id]=v;
 }
 return {id:meta.id,groupId:meta.groupId,deadline:meta.deadline,spec,slots:{...slots},revision:0,participants:[],entries:[],events:[]};
}
function authorize(s:GraphInstance,c:Context){
 if(!uuid(c.actor)||c.groupId!==s.groupId||!Array.isArray(c.members)||!c.members.includes(c.actor))return fail('FORBIDDEN');
 if(c.revoked)return fail('REVOKED');
 if(!integer(c.now,0,Number.MAX_SAFE_INTEGER)||!c.members.every(uuid)||!unique(c.members))return fail('INVALID_INPUT');
 if(c.members.length>12)return fail('LIMIT_EXCEEDED');
}
type Ranked={memberId:string;value:number;rank:number};
type Progress={current:number;target:number;met:boolean};
type GraphValue={kind:'number';value:number}|{kind:'member_totals';value:Map<string,number>}|{kind:'ranked';value:Ranked[]}|{kind:'progress';value:Progress};
type Output={id:string;label:string;semantic:Semantic;unit:Unit;value:number|Ranked[]|Progress};
type Projection={revision:number;title:string;status:'active'|'expired';results:Output[];allowedActions:('join'|'append_own')[];metric:{label:string;unit:Unit;maxValue:number};interaction:{event:'append_own';label:string}};
function project(s:GraphInstance,c:Context):Projection{
 const active=s.participants.filter(id=>c.members.includes(id)).sort(compare);
 const totals=new Map(active.map(id=>[id,0]));
 for(const entry of s.entries){
  if(totals.has(entry.actor))totals.set(entry.actor,plus(totals.get(entry.actor)!,entry.value));
 }
 const values=new Map<string,GraphValue>();
 for(const n of s.spec.graph){
  switch(n.op){
   case 'sum_group@1':values.set(n.id,{kind:'number',value:[...totals.values()].reduce(plus,0)});break;
   case 'sum_by_member@1':values.set(n.id,{kind:'member_totals',value:totals});break;
   case 'rank@1':{
    const v=values.get(n.from);if(v?.kind!=='member_totals')return fail('INVALID_INPUT');
    const sorted=[...v.value].sort((a,b)=>b[1]-a[1]||compare(a[0],b[0]));
    let prior:number|undefined,rank=0;
    const rows=sorted.map(([memberId,value],i)=>{if(value!==prior)rank=i+1;prior=value;return {memberId,value,rank};});
    values.set(n.id,{kind:'ranked',value:rows});break;
   }
   case 'threshold@1':{
    const v=values.get(n.from),target=s.slots[n.slot];
    if(v?.kind!=='number'||!integer(target,1,100000000))return fail('INVALID_INPUT');
    values.set(n.id,{kind:'progress',value:{current:v.value,target,met:v.value>=target}});break;
   }
   default:return fail('INVALID_INPUT');
  }
 }
 const results=s.spec.results.map(r=>{
  const v=values.get(r.from);
  if(!v||v.kind==='member_totals'||v.kind!==kinds[r.semantic])return fail('INVALID_INPUT');
  return {id:r.id,label:r.label,semantic:r.semantic,unit:s.spec.metric.unit,value:v.value};
 });
 const expired=c.now>=s.deadline;
 return structuredClone({revision:s.revision,title:s.spec.title,status:expired?'expired':'active',results,allowedActions:expired?[]:s.participants.includes(c.actor)?['append_own']:s.participants.length<12?['join']:[],metric:s.spec.metric,interaction:s.spec.interaction});
}
export function readGraphProjection(s:GraphInstance,c:Context):Projection{authorize(s,c);return project(s,c);}
type Result={ok:true;state:GraphInstance;projection:Projection;replayed:boolean}|{ok:false;code:Code};
export function executeGraph(s:GraphInstance,input:unknown,c:Context):Result{
 try{
  authorize(s,c);
  if(!boundedJson(input)||!supportedFixedSchema(commandSchema)||!matchesFixedSchema(commandSchema,input))return fail('INVALID_INPUT');
  const cmd=input as Command;
  if(cmd.instanceId!==s.id)return fail('NOT_FOUND');
  const fingerprint=JSON.stringify([cmd.instanceId,cmd.expectedRevision,cmd.event,cmd.event==='append_own'?cmd.payload.value:null]);
  const prior=s.events.find(x=>x.operationId===cmd.operationId);
  if(prior){
   if(prior.actor!==c.actor||prior.fingerprint!==fingerprint)return fail('OPERATION_CONFLICT');
   return {ok:true,state:s,projection:project(s,c),replayed:true};
  }
  if(c.now>=s.deadline)return fail('EXPIRED');
  if(cmd.expectedRevision!==s.revision)return fail('REVISION_CONFLICT');
  if(s.events.length>=12012||s.revision>=12012)return fail('LIMIT_EXCEEDED');
  const next=structuredClone(s);
  switch(cmd.event){
   case 'join':
    if(next.participants.includes(c.actor))return fail('INVALID_INPUT');
    if(next.participants.length>=12)return fail('LIMIT_EXCEEDED');
    next.participants.push(c.actor);break;
   case 'append_own':
    if(!next.participants.includes(c.actor))return fail('FORBIDDEN');
    if(!integer(cmd.payload.value,0,next.spec.metric.maxValue))return fail('INVALID_INPUT');
    if(next.entries.filter(e=>e.actor===c.actor).length>=1000)return fail('LIMIT_EXCEEDED');
    next.entries.push({actor:c.actor,value:cmd.payload.value});break;
  }
  next.events.push({operationId:cmd.operationId,actor:c.actor,fingerprint});
  next.revision++;
  const projection=project(next,c);
  return {ok:true,state:next,projection,replayed:false};
 }catch(e){return {ok:false,code:e instanceof Reject?e.code:'INTERNAL_ERROR'};}
}
