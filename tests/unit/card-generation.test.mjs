import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deriveChatDraft,draftConfig} from '../../apps/web/src/chat-draft.ts';
import {createInstance,execute,readProjection,readMyCondition} from '../../packages/social-function-runtime/runtime.ts';
import {composeCardPlan} from '../../packages/a2ui-adapter/card-plan.ts';
import {adaptSurface,commandFromAction} from '../../packages/a2ui-adapter/adapter.ts';
import {parseSurface,resolveAction} from '../../packages/a2ui-adapter/surface.ts';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const a=read('../../fixtures/templates/conditional-activity.json'),b=read('../../fixtures/templates/sport-challenge.json'),cases=read('../../fixtures/card-generation/chat-cases.json');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const owner=id(1),member=id(2),groupId=id(3),instanceId=id(4);
const ctx=(actor=owner,now=1)=>({actor,groupId,members:[{id:owner,roles:['organizer']},{id:member,roles:[]}],now});
const meta={id:instanceId,groupId,ownerId:owner,deadline:1000};
function surface(t,s,actor=owner,now=1){return parseSurface(adaptSurface('card',t,readProjection(s,ctx(actor,now)),readMyCondition(s,ctx(actor,now)),{viewerId:actor,canConfigure:actor===owner}));}
const texts=s=>[...s.components.values()].filter(x=>x.component==='Text').map(x=>x.text);
const buttons=s=>[...s.components.values()].filter(x=>x.component==='Button');
function primary(s){const root=s.components.get('card-primary');return root?root.children.map(id=>s.components.get(id)).filter(x=>x.component==='Button').map(x=>x.action.name):[];}
let n=100;
function apply(t,s,actor,event,fields={}){
 const surf=surface(t,s,actor),button=buttons(surf).find(x=>x.action.name===event);assert.ok(button,event);
 const c=commandFromAction(t,{operationId:id(n++),instanceId,expectedRevision:s.revision},resolveAction(button.action,{...surf.model,...fields}));
 const x=execute(s,ctx(actor),c);assert.equal(x.result.ok,true,JSON.stringify(x.result));return x.state;
}
assert.equal(cases.length,30);
for(const [msg,kind,title,values] of cases)test('card generation: '+msg,()=>{
 const draft=deriveChatDraft(msg);
 if(kind==='unsupported'){assert.equal(draft,null);return;}
 assert.ok(draft);
 if(kind==='incomplete'){assert.throws(()=>draftConfig(draft));return;}
 const data=draftConfig(draft);assert.equal(draft.kind,kind);assert.equal(data.title,title);
 if(kind==='activity')assert.deepEqual([data.config.totalCost,data.config.minParticipants,data.config.maxParticipants],values);
 else assert.deepEqual([data.config.metrics[0].label,data.config.metrics[0].weight],values);
 const t={...structuredClone(kind==='activity'?a:b),...data,templateKey:'arbitrary_key'};
 const s=createInstance(t,meta),surf=surface(t,s);
 assert.deepEqual(surf.components.get('root').children.slice(0,2),['card-header','card-summary']);
 assert.equal([...surf.components.values()].filter(x=>x.component==='Text'&&x.variant==='h2').length,1);
 assert.ok(texts(surf).includes(title));
 assert.deepEqual(primary(surf),[kind==='activity'?'save_my_condition':'join_function']);
 assert.ok(!JSON.stringify(texts(surf)).includes('00000000-'));
 assert.equal(buttons(surface(t,s,owner,1000)).length,0);
 assert.equal(surface(t,s,member).components.has('card-settings'),false);
 if(kind==='activity'){
  assert.ok(texts(surf).includes('活動總費用 ¥'+values[0].toLocaleString('ja-JP')));
  assert.deepEqual(surf.model['/conditionDraft/intent'],[]);
 }else{
  const next=apply(t,s,owner,'join_function');
  const nextSurf=surface(t,next);assert.deepEqual(primary(nextSurf),['submit_entry']);assert.deepEqual(nextSurf.model['/metricDraft/key'],['entry']);
  const scored=apply(t,next,owner,'submit_entry',{'/metricDraft/value':'2'});
  assert.equal(readProjection(scored,ctx()).ranking[0].score,values[1]);
 }
});
test('card plan: 只根據能力與本人狀態，活動確認僅可行成員，拒絕/無方案不顯示確認',()=>{
 const t={...structuredClone(a),config:{totalCost:1600,minParticipants:2,maxParticipants:2}};
 let s=createInstance(t,meta);
 assert.deepEqual(primary(surface(t,s)),['save_my_condition']);
 s=apply(t,s,owner,'save_my_condition',{'/conditionDraft/intent':['conditional'],'/conditionDraft/maxCost':'1000'});
 s=apply(t,s,member,'save_my_condition',{'/conditionDraft/intent':['accept']});
 assert.deepEqual(primary(surface(t,s)),['confirm_revision']);
 assert.ok(texts(surface(t,s)).includes('你的費用 ¥800'));
 assert.ok(!JSON.stringify(texts(surface(t,s,member))).includes('1000'));
 s=apply(t,s,owner,'confirm_revision');assert.deepEqual(primary(surface(t,s)),['save_my_condition']);
 assert.deepEqual(primary(surface(t,s,member)),['confirm_revision']);
 s=apply(t,s,member,'confirm_revision');assert.ok(texts(surface(t,s)).includes('方案已確認'));
 assert.equal(buttons(surface(t,s,owner,1000)).length,0);
});
test('card plan: 不依賴 UI 順序、標題 label 或模板名稱；重複語意/缺必需區塊拒絕',()=>{
 const t=structuredClone(b),s=createInstance(t,meta),p=readProjection(s,ctx());
 const v={viewerId:owner};
 const reordered={...t,templateKey:'new_name',ui:t.ui.toReversed()};
 assert.deepEqual(primary(parseSurface(adaptSurface('card',reordered,p,null,v))),['join_function']);
 for(const ui of [[...t.ui,t.ui[1]],t.ui.filter(u=>u.type!=='ranking')])assert.throws(()=>composeCardPlan({...t,ui},p,v));
 assert.equal(composeCardPlan(t,p).main,'none');
});
