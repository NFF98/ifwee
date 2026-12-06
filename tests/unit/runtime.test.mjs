import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInstance,execute,readProjection,validateTemplate} from '../../packages/social-function-runtime/runtime.ts';
const a=JSON.parse(readFileSync(new URL('../../fixtures/templates/conditional-activity.json',import.meta.url),'utf8'));
const b=JSON.parse(readFileSync(new URL('../../fixtures/templates/sport-challenge.json',import.meta.url),'utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const owner=id(1),member=id(2),outsider=id(3),groupId=id(20),instanceId=id(21);
const members=[{id:owner,roles:['organizer']},{id:member,roles:[]}];
const ctx=(actor=owner,now=100)=>({actor,groupId,members,now});
const instance=t=>createInstance(t,{id:instanceId,groupId,ownerId:owner,deadline:1000});
let op=100;
const cmd=(s,eventType,payload={},operationId=id(op++))=>({operationId,instanceId,expectedRevision:s.revision,eventType,payload});
function apply(s,c,actor=owner){const x=execute(s,ctx(actor),c);assert.equal(x.result.ok,true,JSON.stringify(x.result));return x.state;}
function reject(s,c,code,context=ctx()){const x=execute(s,context,c);assert.equal(x.result.ok,false);assert.equal(x.result.code,code);assert.equal(x.state,s);}
test('兩個原始模板與事件順序通過真實機器契約',()=>{validateTemplate(a);validateTemplate(b);});
test('拒絕未知版本、任意原語、重複 metric、額外欄位及不存在 UI event',()=>{
 for(const change of [t=>t.runtimeVersion='999',t=>t.program.submit_entry=['eval'],t=>t.config.metrics.push(t.config.metrics[0]),t=>t.javascript='alert(1)',t=>t.ui.push({type:'button',label:'錯誤',event:'confirm_revision'})]){
  const t=structuredClone(b);change(t);assert.throws(()=>validateTemplate(t));
 }
});
test('同一入口以通用 metric 產生半分、並列、重放及異內容衝突',()=>{
 let s=instance(b);
 s=apply(s,cmd(s,'join_function'));
 s=apply(s,cmd(s,'join_function'),member);
 for(const [metricKey,value] of [['run',30],['swim',20],['gym',40]])s=apply(s,cmd(s,'submit_entry',{metricKey,value}));
 const entry=cmd(s,'submit_entry',{metricKey:'run',value:90});
 s=apply(s,entry,member);
 const projection=readProjection(s,ctx());
 assert.deepEqual(projection.ranking.map(r=>[r.score,r.rank]),[[90,1],[90,1]]);
 const replay=execute(s,ctx(member),entry);
 assert.equal(replay.result.ok,true);assert.equal(replay.state,s);
 reject(s,{...entry,payload:{metricKey:'run',value:91}},'OPERATION_CONFLICT',ctx(member));
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:1}), 'FORBIDDEN',ctx(outsider));
 s=apply(s,cmd(s,'submit_entry',{metricKey:'gym',value:1}));
 assert.equal(readProjection(s,ctx()).ranking[0].score,90.5);
});
test('未加入、負數、替他人提交、過期、錯群組、舊 revision 均拒絕且不改狀態',()=>{
 let s=instance(b);
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:1}),'FORBIDDEN');
 const join=cmd(s,'join_function');s=apply(s,join);
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:-1}),'INVALID_INPUT');
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:1,userId:member}),'INVALID_INPUT');
 reject(s,cmd(s,'submit_entry',{metricKey:'unknown',value:1}),'INVALID_INPUT');
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:1441}),'INVALID_INPUT');
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:1}),'EXPIRED',ctx(owner,1000));
 reject(s,cmd(s,'submit_entry',{metricKey:'gym',value:1}),'FORBIDDEN',{...ctx(),groupId:id(99)});
 reject(s,{...cmd(s,'submit_entry',{metricKey:'gym',value:1}),expectedRevision:0},'REVISION_CONFLICT');
 reject(s,join,'FORBIDDEN',{...ctx(),members:[{id:member,roles:[]}]});
});
test('活動權威輸入僅本人、方案 revision 與 command revision 分離',()=>{
 const t=structuredClone(a);t.config={totalCost:1600,minParticipants:2,maxParticipants:2};
 let s=instance(t);
 s=apply(s,cmd(s,'save_my_condition',{intent:'conditional',maxCost:1000}));
 s=apply(s,cmd(s,'save_my_condition',{intent:'accept'}),member);
 const p=readProjection(s,ctx());
 assert.deepEqual(p.solution.ids,[owner,member]);assert.equal(p.solution.costs[owner],800);
 assert.equal(JSON.stringify(p).includes('maxCost'),false);
 const v=p.proposalRevision;
 s=apply(s,cmd(s,'confirm_revision',{proposalRevision:v}));
 s=apply(s,cmd(s,'confirm_revision',{proposalRevision:v}),member);
 assert.deepEqual(readProjection(s,ctx()).confirmed,[owner,member]);
 assert.equal(readProjection(s,ctx()).proposalRevision,v);
 reject(s,cmd(s,'configure_activity',{totalCost:1700,minParticipants:2,maxParticipants:2}),'FORBIDDEN',ctx(member));
 s=apply(s,cmd(s,'configure_activity',{totalCost:1700,minParticipants:2,maxParticipants:2}));
 assert.deepEqual(readProjection(s,ctx()).confirmed,[]);
 reject(s,cmd(s,'confirm_revision',{proposalRevision:v}),'REVISION_CONFLICT');
});
test('模板名稱無關；新版本權重不改舊實例；非正式 Function C',()=>{
 const t=structuredClone(b);t.templateKey='custom_metric';t.version=2;t.config.metrics[0].weight=3;
 let old=instance(b),next=instance(t);
 t.config.metrics[0].weight=20;
 for(const s0 of [old,next]){
  let s=apply(s0,cmd(s0,'join_function'));s=apply(s,cmd(s,'submit_entry',{metricKey:'run',value:2}));
  assert.equal(readProjection(s,ctx()).ranking[0].score,s0===old?2:3);
 }
});
