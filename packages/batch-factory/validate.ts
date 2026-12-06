// 離線人工批次工廠；不呼叫 AI API、不連資料庫、不發送聊天內容。
// 模型輸出不具執行或發布權。此階段僅支援已存在的 metric program。
import {validateTemplate,createInstance,execute,readProjection,type Template,type Instance,type AuthContext,type Command} from '../social-function-runtime/runtime.ts';
import {adaptSurface,commandFromAction} from '../a2ui-adapter/adapter.ts';
import {parseSurface,resolveAction} from '../a2ui-adapter/surface.ts';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const reject=(reason:string):never=>{throw new Error(reason);};
const check=(v:boolean,reason:string)=>{if(!v)reject(reason);};
const owner=id(1),member=id(2),groupId=id(3),instanceId=id(4),outsider=id(5);
const members=[{id:owner,roles:['organizer']},{id:member,roles:[]}];
const ctx=(actor=owner,now=1):AuthContext=>({actor,groupId,members,now});
function privateText(value:string){
 // 保守攔截明顯識別字/URL/憑證，不宣稱能辨識所有姓名或個資，仍須人工審查。
 return /https?:|www\.|@|sb_(?:secret|publishable)_|(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})|\b\d{8,}\b|[<>]/i.test(value);
}
export function validateMetricCandidate(raw:unknown){
 const t=validateTemplate(raw);
 if(!('metrics' in t.config))return reject('UNSUPPORTED_BATCH_KIND');
 if(t.templateKey==='conditional_activity'||t.templateKey==='sport_challenge')return reject('RESERVED_TEMPLATE_KEY');
 for(const label of [t.title,t.templateKey,t.config.displayUnit,...t.config.metrics.flatMap(m=>[m.key,m.label]),...t.ui.map(u=>u.label)])if(privateText(label))reject('PRIVATE_OR_UNSAFE_TEXT');
 // 可操作性，不容許通過 schema 卻沒有加入/輸入/排名入口，或重複 draft 路徑。
 for(const type of ['title','metric_form','ranking'])check(t.ui.filter(u=>u.type===type).length===1,'REQUIRED_UI_'+type);
 check(t.ui.filter(u=>u.type==='button'&&u.event==='join_function').length===1,'REQUIRED_JOIN');
 check(t.ui.every(u=>u.type!=='button'||u.event==='join_function'),'UNSUPPORTED_BUTTON');
 check(t.config.metrics.every(m=>m.weight>0),'ZERO_WEIGHT');
 let state=createInstance(t,{id:instanceId,groupId,ownerId:owner,deadline:1000});
 let seq=20;
 const tests:string[]=[];
 function command(eventType:Command['eventType'],payload:Command['payload']={}):Command{return{instanceId,operationId:id(seq++),expectedRevision:state.revision,eventType,payload};}
 function apply(c:Command,actor=owner){
  const x=execute(state,ctx(actor),c);if(!x.result.ok)reject('RUNTIME_'+x.result.code);state=x.state;return x.result;
 }
 function denied(c:Command,context=ctx()){
  const x=execute(state,context,c);check(!x.result.ok&&x.state===state,'REJECTION_FAILED');
 }
 function surface(s:Instance,actor=owner){return parseSurface(adaptSurface(instanceId,t,readProjection(s,ctx(actor)),null,{viewerId:actor}));}
 function uiAction(event:string,actor:string,fields:Record<string,string|string[]>= {}){
  const s=surface(state,actor);
  const button=[...s.components.values()].find(c=>c.component==='Button'&&c.action.name===event);
  if(!button||button.component!=='Button')return reject('MISSING_ACTION');
  return commandFromAction(t,{instanceId,expectedRevision:state.revision,operationId:id(seq++)},resolveAction(button.action,{...s.model,...fields}));
 }
 surface(state);tests.push('A2UI renderer parse');
 const metric=t.config.metrics[0]!;
 denied(command('submit_entry',{metricKey:metric.key,value:1}));tests.push('not joined denied');
 apply(uiAction('join_function',owner));apply(uiAction('join_function',member),member);
 // 獨立期望值計算：整數加權後除 divisor；不依賴 AI 生成的測試或 Runtime 計算。
 let expected=0;
 for(const m of t.config.metrics){
  const n=Math.min(m.maxValue,2);
  for(const actor of [owner,member])apply(uiAction('submit_entry',actor,{'/metricDraft/key':[m.key],'/metricDraft/value':String(n)}),actor);
  expected+=n*m.weight;
 }
 const ranking=readProjection(state,ctx()).ranking;
 const divisor=t.config.displayDivisor;
 check(ranking.length===2&&ranking.every(x=>x.rank===1&&x.score===expected/divisor),'TIE_OR_SCORE');
 tests.push('independent score and tie');
 const next=command('submit_entry',{metricKey:metric.key,value:1});
 apply(next,member);const replay=execute(state,ctx(member),next);
 check(replay.result.ok&&replay.state===state,'REPLAY_FAILED');
 denied({...next,payload:{metricKey:metric.key,value:0}},ctx(member));
 check(readProjection(state,ctx()).ranking[0]?.id===member,'RANK_FAILED');
 tests.push('rank and idempotency');
 denied(command('submit_entry',{metricKey:metric.key,value:-1}));
 denied(command('submit_entry',{metricKey:metric.key,value:metric.maxValue+1}));
 denied(command('submit_entry',{metricKey:'unknown_invalid_metric',value:1}));
 denied(command('submit_entry',{metricKey:metric.key,value:1,userId:member}));
 denied(command('submit_entry',{metricKey:metric.key,value:1}),ctx(outsider));
 denied(command('submit_entry',{metricKey:metric.key,value:1}),ctx(owner,1000));
 denied({...command('submit_entry',{metricKey:metric.key,value:1}),expectedRevision:0});
 tests.push('negative / upper bound / unknown metric / actor injection / outsider / expiry / stale revision');
 surface(state);tests.push('updated A2UI renderer parse');
 return{template:t,checks:tests,kind:'metric' as const,status:'needs_review' as const};
}
export function validateSavingsContract(t:Template){
 check('metrics' in t.config,'SAVINGS_KIND');
 if(!('metrics' in t.config))return reject('SAVINGS_KIND');
 const c=t.config;
 check(c.metrics.length===1&&c.metrics[0]!.weight===c.displayDivisor&&c.metrics[0]!.maxValue>=1500,'SAVINGS_ONE_YEN_ONE_POINT');
 let s=createInstance(t,{id:instanceId,groupId,ownerId:owner,deadline:1000});
 let n=100;
 for(const [actor,value] of [[owner,1000],[member,1500]] as const){
  for(const [eventType,payload] of [['join_function',{}],['submit_entry',{metricKey:c.metrics[0]!.key,value}]] as const){
   const x=execute(s,ctx(actor),{instanceId,expectedRevision:s.revision,operationId:id(n++),eventType,payload});
   if(!x.result.ok)return reject('SAVINGS_EXECUTION');
   s=x.state;
  }
 }
 const rows=readProjection(s,ctx()).ranking;
 check(rows[0]?.id===member&&rows[0]?.score===1500&&rows[0]?.rank===1&&rows[1]?.id===owner&&rows[1]?.score===1000&&rows[1]?.rank===2,'SAVINGS_RANK');
 return {scores:[1000,1500],ranks:[2,1]};
}
