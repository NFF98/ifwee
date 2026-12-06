// 宿主確定性 CardPlan：不由 AI、templateKey 或場景名稱決定權限或版面。
import {validateTemplate,type Projection,type Template} from '../social-function-runtime/runtime.ts';
export type Viewer={viewerId?:string;canConfigure?:boolean};
export type CardPlan={template:Template;family:'metric'|'condition';main:'join'|'entry'|'condition'|'confirm'|'none';showConditionDetail:boolean;showSettings:boolean;status:string};
export function composeCardPlan(input:unknown,p:Projection,viewer:Viewer={}):CardPlan{
 const template=validateTemplate(input);
 if(p.title!==template.title)throw Error('INVALID_INPUT');
 const metric='metrics' in template.config;
 if(metric!==('metrics' in p.config))throw Error('INVALID_INPUT');
 for(const kind of ['title','status','metric_form','condition_form','ranking','solution']){
  if(template.ui.filter(u=>u.type===kind).length>1)throw Error('INVALID_UI');
 }
 const buttons=template.ui.filter(u=>u.type==='button');
 if(new Set(buttons.map(b=>b.event)).size!==buttons.length||buttons.some(b=>!['join_function','confirm_revision','decline','request_solve'].includes(b.event??'')))throw Error('INVALID_UI');
 const required=metric?['metric_form','ranking']:['condition_form','solution'];
 if(required.some(type=>!template.ui.some(u=>u.type===type)))throw Error('INVALID_UI');
 if(!buttons.some(b=>b.event===(metric?'join_function':'confirm_revision')))throw Error('INVALID_UI');
 const ended=p.status==='expired';
 const viewerId=viewer.viewerId;
 let main:CardPlan['main']='none',status='功能狀態未知';
 if(metric){
  const joined=!!viewerId&&p.participants.includes(viewerId);
  status=ended?'已截止':joined?'競賽進行中・你已加入':'競賽進行中・尚未加入';
  if(!ended&&viewerId)main=joined?'entry':'join';
 }else{
  const included=!!viewerId&&!!p.solution?.ids.includes(viewerId);
  const confirmed=!!viewerId&&p.confirmed.includes(viewerId);
  status=ended?'已截止':p.status==='confirmed'?'方案已確認':p.solution?'已有可行方案':'收集參加意願中';
  if(!ended&&viewerId)main=included&&!confirmed?'confirm':'condition';
 }
 return{template,family:metric?'metric':'condition',main,status,showConditionDetail:!ended&&!metric&&main==='confirm',showSettings:!ended&&!metric&&!!viewerId&&viewer.canConfigure===true&&Object.hasOwn(template.program,'configure_activity')};
}
