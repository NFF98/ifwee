import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInstance,readProjection,execute} from '../../packages/social-function-runtime/runtime.ts';
import {adaptSurface,commandFromAction,CATALOG} from '../../packages/a2ui-adapter/adapter.ts';
const a=JSON.parse(readFileSync(new URL('../../fixtures/templates/conditional-activity.json',import.meta.url),'utf8'));
const b=JSON.parse(readFileSync(new URL('../../fixtures/templates/sport-challenge.json',import.meta.url),'utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const meta={id:id(1),groupId:id(2),ownerId:id(3),deadline:1000};
const ctx={actor:meta.ownerId,groupId:meta.groupId,now:10,members:[{id:meta.ownerId,roles:[]}]};
test('A/B 共用 adapter：只產生固定 catalog、元件與個人草稿，不送整份 data model',()=>{
 for(const t of [a,b]){
  const s=createInstance(t,meta);const wire=adaptSurface('surface',t,readProjection(s,ctx));
  assert.equal(wire[0].createSurface.catalogId,CATALOG);assert.equal(wire[0].createSurface.sendDataModel,false);
  const cs=wire[1].updateComponents.components;const ids=new Set(cs.map(x=>x.id));
  assert.equal(ids.size,cs.length);assert.equal(cs[0].id,'root');
  for(const x of cs){assert.ok(['Column','Text','TextField','ChoicePicker','Button'].includes(x.component));if(x.child)assert.ok(ids.has(x.child));if(x.action)assert.ok(Object.hasOwn(t.program,x.action.event.name));}
  assert.equal(JSON.stringify(wire).includes('conditions'),false);
 }
});
test('表單動作經 adapter 轉 command，再走真正 Runtime；拒絕 actor 注入',()=>{
 const s=createInstance(a,meta),m={instanceId:s.id,expectedRevision:0,operationId:id(5)};
 const action={name:'save_my_condition',context:{intent:['conditional'],maxCost:'1000',minParticipants:'2',requiredMemberId:'',requiredRole:[]}};
 const c=commandFromAction(a,m,action);assert.deepEqual(c.payload,{intent:'conditional',maxCost:1000,minParticipants:2});
 assert.equal(execute(s,ctx,c).result.ok,true);
 assert.throws(()=>commandFromAction(a,m,{...action,actor:id(9)}));
 assert.throws(()=>commandFromAction(a,m,{...action,context:{...action.context,actor:id(9)}}));
 assert.throws(()=>commandFromAction(a,m,{name:'eval',context:{}}));
});
