// 僅接受 IFWEE adapter 的 v0.9.1 固定子集；拒絕遠端 catalog、任意路徑、函數及循環樹。
import {CATALOG} from './adapter.ts';
type Obj=Record<string,unknown>;
type Path={path:string};
type Value=string|string[]|number;
export type Model=Record<string,Value>;
type Action={name:string;context:Record<string,Value|Path>};
type Component=
 | {id:string;component:'Column'|'Row';children:string[]}
 | {id:string;component:'Text';text:string;variant:string}
 | {id:string;component:'TextField';label:string;variant:string;path:string}
 | {id:string;component:'ChoicePicker';label:string;path:string;options:{label:string;value:string}[]}
 | {id:string;component:'Button';child:string;action:Action};
export type Surface={components:Map<string,Component>;model:Model};
const invalid=():never=>{throw new Error('UNSUPPORTED_SURFACE');};
const obj=(v:unknown):Obj=>{if(typeof v!=='object'||v===null||Array.isArray(v))return invalid();return v as Obj;};
const str=(v:unknown,max=2000):string=>{if(typeof v!=='string'||v.length>max)return invalid();return v;};
const list=(v:unknown,max:number):unknown[]=>{if(!Array.isArray(v)||v.length>max)return invalid();return v;};
const keys=(v:Obj,allowed:string[])=>{if(Object.keys(v).some(k=>!allowed.includes(k)))invalid();};
const paths=new Set(['/conditionDraft/intent','/conditionDraft/maxCost','/conditionDraft/minParticipants','/conditionDraft/requiredMemberId','/conditionDraft/requiredRole','/metricDraft/key','/metricDraft/value','/configDraft/totalCost','/configDraft/minParticipants','/configDraft/maxParticipants']);
const events=new Set(['save_my_condition','submit_entry','join_function','decline','request_solve','confirm_revision','configure_activity']);
const fields=new Set(['intent','maxCost','minParticipants','requiredMemberId','requiredRole','metricKey','value','proposalRevision','totalCost','maxParticipants']);
function path(v:unknown,allowed:Set<string>){const o=obj(v);keys(o,['path']);const p=str(o.path);if(!allowed.has(p))invalid();return p;}
function value(v:unknown):Value{if(typeof v==='string')return str(v);if(typeof v==='number'&&Number.isSafeInteger(v))return v;if(Array.isArray(v))return list(v,12).map(x=>str(x,100));return invalid();}
export function parseSurface(wire:unknown,profile:'legacy'|'graph'='legacy'):Surface{
 const allowedPaths=profile==='graph'?new Set(['/graphDraft/value']):paths;
 const allowedEvents=profile==='graph'?new Set(['join','append_own']):events;
 const allowedFields=profile==='graph'?new Set(['value']):fields;
 const messages=list(wire,3);if(messages.length!==3)invalid();
 const first=obj(messages[0]),second=obj(messages[1]),third=obj(messages[2]);
 for(const m of [first,second,third])if(m.version!=='v0.9.1')invalid();
 keys(first,['version','createSurface']);keys(second,['version','updateComponents']);keys(third,['version','updateDataModel']);
 const create=obj(first.createSurface),update=obj(second.updateComponents),data=obj(third.updateDataModel);
 keys(create,['surfaceId','catalogId','sendDataModel']);keys(update,['surfaceId','components']);keys(data,['surfaceId','path','value']);
 const sid=str(create.surfaceId,100);
 if(!sid||create.catalogId!==CATALOG||create.sendDataModel!==false||update.surfaceId!==sid||data.surfaceId!==sid||data.path!=='/')invalid();
 const model:Model={};
 for(const [group,v] of Object.entries(obj(data.value)))for(const [field,x] of Object.entries(obj(v))){
  const p='/'+group+'/'+field;if(!allowedPaths.has(p))invalid();model[p]=value(x);
 }
 const components=new Map<string,Component>();
 for(const raw of list(update.components,512)){
  const c=obj(raw),id=str(c.id,100);if(!id||components.has(id))invalid();
  let parsed:Component;
  switch(c.component){
   case 'Column':case 'Row':if(c.component==='Row'&&profile!=='graph')invalid();keys(c,['id','component','children']);parsed={id,component:c.component,children:list(c.children,512).map(x=>str(x,100))};break;
   case 'Text':keys(c,['id','component','text','variant']);{const variant=str(c.variant);if(!['h2','h3','body','caption'].includes(variant))invalid();parsed={id,component:'Text',text:str(c.text),variant};}break;
   case 'TextField':keys(c,['id','component','label','variant','value']);{const p=path(c.value,allowedPaths),variant=str(c.variant);if(typeof model[p]!=='string'||!['number','shortText'].includes(variant))invalid();parsed={id,component:'TextField',label:str(c.label),variant,path:p};}break;
   case 'ChoicePicker':keys(c,['id','component','label','variant','options','value']);{const p=path(c.value,allowedPaths);if(!Array.isArray(model[p])||c.variant!=='mutuallyExclusive')invalid();const options=list(c.options,12).map(x=>{const o=obj(x);keys(o,['label','value']);return {label:str(o.label),value:str(o.value,100)};});if(new Set(options.map(x=>x.value)).size!==options.length)invalid();parsed={id,component:'ChoicePicker',label:str(c.label),path:p,options};}break;
   case 'Button':{
    keys(c,['id','component','child','variant','action']);if(c.variant!=='primary')invalid();const a=obj(c.action);keys(a,['event']);const e=obj(a.event);keys(e,['name','context']);const name=str(e.name);if(!allowedEvents.has(name))invalid();
    const context:Action['context']={};for(const [k,v] of Object.entries(obj(e.context))){if(!allowedFields.has(k))invalid();if(typeof v==='object'&&v!==null&&!Array.isArray(v)){const p=path(v,allowedPaths);if(!Object.hasOwn(model,p))invalid();context[k]={path:p};}else context[k]=value(v);}
    parsed={id,component:'Button',child:str(c.child,100),action:{name,context}};break;
   }
   default:return invalid();
  }
  components.set(id,parsed);
 }
 const visited=new Set<string>();
 function walk(id:string,depth:number){if(depth>16||visited.has(id))invalid();visited.add(id);const c=components.get(id);if(!c)return invalid();if(c.component==='Column'||c.component==='Row')for(const child of c.children)walk(child,depth+1);if(c.component==='Button'){if(components.get(c.child)?.component!=='Text')invalid();walk(c.child,depth+1);}}
 if(components.get('root')?.component!=='Column')invalid();walk('root',1);if(visited.size!==components.size)invalid();
 return {components,model};
}
export function resolveAction(action:Action,model:Model){return {name:action.name,context:Object.fromEntries(Object.entries(action.context).map(([k,v])=>[k,typeof v==='object'&&!Array.isArray(v)?model[v.path]:v]))};}
