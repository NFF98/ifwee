// A2UI v0.9.1 basic catalog 子集。僅產生固定元件、固定資料綁定及已宣告事件。
// 此 adapter 不執行動作，不是 renderer；所有動作仍須經權威 Runtime。
import {validateTemplate,type Projection,type Command} from '../social-function-runtime/runtime.ts';
export const CATALOG='https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json';
type Json=string|number|boolean|null|Json[]|{[key:string]:Json};
type Component={id:string;component:string;[key:string]:Json};
type MyCondition={intent:string;maxCost?:number;minParticipants?:number;requiredMemberId?:string;requiredRole?:string};
type EventName=Command['eventType'];
const binding=(path:string)=>({path});
const statusLabels:Record<string,string>={collecting:'等待本人表態',feasible:'可行，尚待確認',confirmed:'已確認方案',expired:'已截止',accepting_entries:'自我申報中'};
export function adaptSurface(surfaceId:string,input:unknown,p:Projection,myCondition:MyCondition|null=null,options:{canConfigure?:boolean}={}){
 const t=validateTemplate(input);
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(surfaceId))throw new Error('INVALID_INPUT');
 if(p.title!==t.title)throw new Error('INVALID_INPUT');
 const components:Component[]=[];
 const children:string[]=[];
 const model:Record<string,Json>={};
 function add(x:Omit<Component,'id'>,rootChild=true):string{
  const id='c'+String(components.length);
  components.push({id,...x} as Component);
  if(rootChild)children.push(id);
  return id;
 }
 function text(value:string,variant='body',rootChild=true){return add({component:'Text',text:value,variant},rootChild);}
 function button(label:string,event:EventName,context:Record<string,Json>={}){
  if(!Object.hasOwn(t.program,event))throw new Error('UNSUPPORTED_EVENT');
  const child=text(label,'body',false);
  add({component:'Button',child,variant:'primary',action:{event:{name:event,context}}});
 }
 function field(label:string,path:string,variant='shortText'){
  add({component:'TextField',label,variant,value:binding(path)});
 }
 function picker(label:string,path:string,options:{label:string;value:string}[]){
  add({component:'ChoicePicker',label,variant:'mutuallyExclusive',options,value:binding(path)});
 }
 const stringValue=(x:number|string|undefined)=>x===undefined?'':String(x);
 text(statusLabels[p.status]??'功能狀態未知','caption');
 for(const u of t.ui){
  switch(u.type){
   case 'title':text(u.label,'h2');break;
   case 'status':text(statusLabels[p.status]??'功能狀態未知');break;
   case 'solution':{
    text(u.label,'h3');
    text(p.solution?'可行 '+p.solution.ids.length+' 人；'+(p.status==='confirmed'?'已確認':'待本人確認')+'。':'目前沒有可行方案。');
    if(p.solution)for(const id of p.solution.ids)text('成員 '+id.slice(-6)+' · '+p.solution.costs[id]+' 日圓');
    text('已確認 '+p.confirmed.length+' 人。');
    break;
   }
   case 'ranking':{
    text(u.label,'h3');
    if('metrics' in p.config){const unit=p.config.displayUnit;for(const row of p.ranking)text(row.rank+'. 成員 '+row.id.slice(-6)+' · '+row.score+' '+unit);}
    break;
   }
   case 'condition_form':{
    text(u.label,'h3');
    model.conditionDraft={intent:[myCondition?.intent??'accept'],maxCost:stringValue(myCondition?.maxCost),minParticipants:stringValue(myCondition?.minParticipants),requiredMemberId:stringValue(myCondition?.requiredMemberId),requiredRole:myCondition?.requiredRole?[myCondition.requiredRole]:[]};
    picker('我的意願','/conditionDraft/intent',[{label:'願意',value:'accept'},{label:'拒絕',value:'decline'},{label:'有條件',value:'conditional'}]);
    field('費用上限（日圓，選填）','/conditionDraft/maxCost','number');
    field('最少人數（選填）','/conditionDraft/minParticipants','number');
    field('指定成員 ID（選填）','/conditionDraft/requiredMemberId');
    picker('所需角色（選填）','/conditionDraft/requiredRole',[{label:'不指定',value:''},{label:'駕駛',value:'driver'},{label:'接待者',value:'host'},{label:'主辦者',value:'organizer'}]);
    button('儲存我的條件','save_my_condition',{intent:binding('/conditionDraft/intent'),maxCost:binding('/conditionDraft/maxCost'),minParticipants:binding('/conditionDraft/minParticipants'),requiredMemberId:binding('/conditionDraft/requiredMemberId'),requiredRole:binding('/conditionDraft/requiredRole')});
    break;
   }
   case 'metric_form':{
    if(!('metrics' in p.config))throw new Error('INVALID_INPUT');
    text(u.label,'h3');text('紀錄為自我申報，未經外部驗證。','caption');
    model.metricDraft={key:[],value:''};
    picker('項目','/metricDraft/key',p.config.metrics.map(m=>({label:m.label,value:m.key})));
    field('數值','/metricDraft/value','number');
    button('提交自己的紀錄','submit_entry',{metricKey:binding('/metricDraft/key'),value:binding('/metricDraft/value')});
    break;
   }
   case 'button':{
    if(u.event==='confirm_revision')button(u.label,u.event,{proposalRevision:p.proposalRevision});
    else if(u.event==='join_function'||u.event==='decline'||u.event==='request_solve')button(u.label,u.event);
    else throw new Error('UNSUPPORTED_EVENT'); // 帶輸入的事件須由固定表單生成，不能直接附空 payload。
    break;
   }
   default:throw new Error('UNSUPPORTED_COMPONENT');
  }
 }
 if(options.canConfigure&&'totalCost' in p.config&&Object.hasOwn(t.program,'configure_activity')){
  text('主辦者設定','h3');text('修改費用或人數將使舊方案確認失效。','caption');
  model.configDraft={totalCost:String(p.config.totalCost),minParticipants:String(p.config.minParticipants),maxParticipants:String(p.config.maxParticipants)};
  field('總費用（日圓）','/configDraft/totalCost','number');
  field('活動最低人數','/configDraft/minParticipants','number');
  field('活動最高人數','/configDraft/maxParticipants','number');
  button('更新活動設定','configure_activity',{totalCost:binding('/configDraft/totalCost'),minParticipants:binding('/configDraft/minParticipants'),maxParticipants:binding('/configDraft/maxParticipants')});
 }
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
