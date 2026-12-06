// A2UI v0.9.1：宿主 CardPlan 組合固定元件；所有事件仍由權威 Runtime 驗證。
import {validateTemplate,type Projection,type Command} from '../social-function-runtime/runtime.ts';
import {composeCardPlan,type Viewer} from './card-plan.ts';
export const CATALOG='https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json';
type Json=string|number|boolean|null|Json[]|{[key:string]:Json};
type Component={id:string;component:string;[key:string]:Json};
type MyCondition={intent:string;maxCost?:number;minParticipants?:number;requiredMemberId?:string;requiredRole?:string};
type EventName=Command['eventType'];
const binding=(path:string)=>({path});
export function adaptSurface(surfaceId:string,input:unknown,p:Projection,myCondition:MyCondition|null=null,options:Viewer={}){
 const plan=composeCardPlan(input,p,options),t=plan.template;
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(surfaceId))throw Error('INVALID_INPUT');
 const components:Component[]=[],children:string[]=[];
 let current=children;
 const model:Record<string,Json>={};
 function add(x:Omit<Component,'id'>,rootChild=true):string{
  const id='c'+String(components.length);
  components.push({id,...x} as Component);
  if(rootChild)current.push(id);
  return id;
 }
 function section(id:string,build:()=>void){
  const before=current,items:string[]=[];current=items;
  components.push({id,component:'Column',children:items});before.push(id);
  build();current=before;
 }
 function text(value:string,variant='body',rootChild=true){return add({component:'Text',text:value,variant},rootChild);}
 function button(label:string,event:EventName,context:Record<string,Json>={}){
  if(!Object.hasOwn(t.program,event))throw Error('UNSUPPORTED_EVENT');
  const child=text(label,'body',false);
  add({component:'Button',child,variant:'primary',action:{event:{name:event,context}}});
 }
 function field(label:string,path:string,variant='shortText'){add({component:'TextField',label,variant,value:binding(path)});}
 function picker(label:string,path:string,options:{label:string;value:string}[]){add({component:'ChoicePicker',label,variant:'mutuallyExclusive',options,value:binding(path)});}
 const stringValue=(x:number|string|undefined)=>x===undefined?'':String(x);
 const yen=(n:number)=>'¥'+n.toLocaleString('ja-JP');
 const visibleIds=[...new Set([...p.participants,...(p.solution?.ids??[]),...p.ranking.map(x=>x.id)])].sort();
 const name=(id:string)=>id===options.viewerId?'你':'成員 '+(visibleIds.indexOf(id)+1);
 section('card-header',()=>{text(t.title,'h2');text(plan.status,'caption');});
 section('card-summary',()=>{
  if('metrics' in p.config){
   text('參加人數 '+p.participants.length+' 人','body');
   text('排行榜','h3');
   if(!p.ranking.length)text('尚無紀錄，加入後即可開始。');
   for(const row of p.ranking)text('第 '+row.rank+' 名 · '+name(row.id)+' · '+row.score+' '+p.config.displayUnit);
  }else{
   text('活動總費用 '+yen(p.config.totalCost),'body');
   text('需要 '+p.config.minParticipants+'–'+p.config.maxParticipants+' 人','body');
   text('目前方案','h3');
   if(p.solution){
    text('可行 '+p.solution.ids.length+' 人；'+(p.status==='confirmed'?'已確認':'待本人確認')+'。');
    if(options.viewerId&&Object.hasOwn(p.solution.costs,options.viewerId))text('你的費用 '+yen(p.solution.costs[options.viewerId]!),'h3');
    for(const id of p.solution.ids)text(name(id)+' · '+yen(p.solution.costs[id]!));
    text('已確認 '+p.confirmed.length+' / '+p.solution.ids.length+' 人。');
   }else text('目前沒有可行方案，等待參加意願或條件調整。');
   text('你的意願：'+(myCondition?.intent==='accept'?'願意參加':myCondition?.intent==='decline'?'不參加':myCondition?.intent==='conditional'?'有條件參加':'尚未表態'),'caption');
  }
 });
 function conditionForm(){
  text('我的參加意願','h3');
  model.conditionDraft={intent:myCondition?.intent?[myCondition.intent]:[],maxCost:stringValue(myCondition?.maxCost),minParticipants:stringValue(myCondition?.minParticipants),requiredMemberId:stringValue(myCondition?.requiredMemberId),requiredRole:myCondition?.requiredRole?[myCondition.requiredRole]:[]};
  picker('我的意願','/conditionDraft/intent',[{label:'願意參加',value:'accept'},{label:'不參加',value:'decline'},{label:'有條件參加',value:'conditional'}]);
  field('費用上限（日圓，選填）','/conditionDraft/maxCost','number');
  field('最少人數（選填）','/conditionDraft/minParticipants','number');
  if(myCondition?.requiredMemberId)text('原有指定成員條件將保留；選擇其他意願可清除。','caption');
  if(myCondition?.requiredRole)text('原有所需角色條件將保留；選擇其他意願可清除。','caption');
  button('儲存我的意願','save_my_condition',{intent:binding('/conditionDraft/intent'),maxCost:binding('/conditionDraft/maxCost'),minParticipants:binding('/conditionDraft/minParticipants'),requiredMemberId:binding('/conditionDraft/requiredMemberId'),requiredRole:binding('/conditionDraft/requiredRole')});
 }
 if(plan.main!=='none')section('card-primary',()=>{
  if(plan.main==='join'){text('加入後可以提交自己的紀錄。');button('加入競賽','join_function');}
  else if(plan.main==='entry'&&'metrics' in p.config){
   text('新增我的紀錄','h3');
   const single=p.config.metrics.length===1?p.config.metrics[0]:undefined;
   model.metricDraft={key:single?[single.key]:[],value:''};
   if(!single)picker('項目','/metricDraft/key',p.config.metrics.map(m=>({label:m.label,value:m.key})));
   field(single?single.label:'紀錄數值','/metricDraft/value','number');
   text('本人申報，未經外部驗證。','caption');
   button('提交紀錄','submit_entry',{metricKey:binding('/metricDraft/key'),value:binding('/metricDraft/value')});
  }else if(plan.main==='confirm'){
   text('方案符合你的條件。請本人確認後才算承諾。');
   button('確認參加','confirm_revision',{proposalRevision:p.proposalRevision});
  }else if(plan.main==='condition')conditionForm();
 });
 if(plan.showConditionDetail)section('card-detail',conditionForm);
 if('metrics' in p.config){
  const config=p.config;
  section('card-rules',()=>{text('計分規則','h3');for(const m of config.metrics)text(m.label+'：每單位 '+(m.weight/config.displayDivisor)+' '+config.displayUnit+'，單筆上限 '+m.maxValue);});
 }
 const settingsConfig=p.config;
 if(plan.showSettings&&'totalCost' in settingsConfig)section('card-settings',()=>{
  text('修改費用或人數可能使已確認方案失效。','caption');
  model.configDraft={totalCost:String(settingsConfig.totalCost),minParticipants:String(settingsConfig.minParticipants),maxParticipants:String(settingsConfig.maxParticipants)};
  field('總費用（日圓）','/configDraft/totalCost','number');
  field('活動最低人數','/configDraft/minParticipants','number');
  field('活動最高人數','/configDraft/maxParticipants','number');
  button('更新活動設定','configure_activity',{totalCost:binding('/configDraft/totalCost'),minParticipants:binding('/configDraft/minParticipants'),maxParticipants:binding('/configDraft/maxParticipants')});
 });
 return [
  {version:'v0.9.1',createSurface:{surfaceId,catalogId:CATALOG,sendDataModel:false}},
  {version:'v0.9.1',updateComponents:{surfaceId,components:[{id:'root',component:'Column',children},...components]}},
  {version:'v0.9.1',updateDataModel:{surfaceId,path:'/',value:model}}
 ];
}
const one=(value:unknown):string=>{
 if(Array.isArray(value)&&value.length===1&&typeof value[0]==='string')return value[0];
 throw new Error('INVALID_INPUT');
};
const number=(value:unknown):number=>{
 if(typeof value==='string'&&/^\d+$/.test(value))value=Number(value);
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw new Error('INVALID_INPUT');
 return value;
};
const isRecord=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const keys=(o:Record<string,unknown>,allowed:string[])=>{if(Object.keys(o).some(k=>!allowed.includes(k)))throw new Error('INVALID_INPUT');};
// 可信宿主提供目前畫面 instance / revision / operation ID；不採信 action 的 actor、角色或 revision。
export function commandFromAction(input:unknown,meta:{instanceId:string;expectedRevision:number;operationId:string},action:unknown):Command{
 const t=validateTemplate(input);
 if(!isRecord(action)||!isRecord(action.context)||typeof action.name!=='string'||!Object.hasOwn(t.program,action.name))throw new Error('UNSUPPORTED_EVENT');
 keys(action,['name','context']);
 const name=action.name as EventName,c=action.context;
 let payload:Record<string,unknown>={};
 switch(name){
  case 'join_function':case 'decline':case 'request_solve':keys(c,[]);break;
  case 'confirm_revision':keys(c,['proposalRevision']);payload={proposalRevision:number(c.proposalRevision)};break;
  case 'submit_entry':keys(c,['metricKey','value']);payload={metricKey:one(c.metricKey),value:number(c.value)};break;
  case 'configure_activity':keys(c,['totalCost','minParticipants','maxParticipants']);payload={totalCost:number(c.totalCost),minParticipants:number(c.minParticipants),maxParticipants:number(c.maxParticipants)};break;
  case 'save_my_condition':{
   keys(c,['intent','maxCost','minParticipants','requiredMemberId','requiredRole']);
   const intent=one(c.intent);if(!['accept','decline','conditional'].includes(intent))throw new Error('INVALID_INPUT');
   payload={intent};
   if(intent==='conditional'){
    for(const key of ['maxCost','minParticipants'])if(c[key]!==''&&c[key]!==undefined)payload[key]=number(c[key]);
    if(c.requiredMemberId!==''&&c.requiredMemberId!==undefined){if(typeof c.requiredMemberId!=='string')throw new Error('INVALID_INPUT');payload.requiredMemberId=c.requiredMemberId;}
    if(Array.isArray(c.requiredRole)&&c.requiredRole.length>0){const role=one(c.requiredRole);if(role)payload.requiredRole=role;}
   }
   break;
  }
  default:throw new Error('UNSUPPORTED_EVENT');
 }
 return {...meta,eventType:name,payload};
}
