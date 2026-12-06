import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInstance,readProjection} from '../../packages/social-function-runtime/runtime.ts';
import {adaptSurface,commandFromAction} from '../../packages/a2ui-adapter/adapter.ts';
import {parseSurface,resolveAction} from '../../packages/a2ui-adapter/surface.ts';
const a=JSON.parse(readFileSync(new URL('../../fixtures/templates/conditional-activity.json',import.meta.url),'utf8'));
const b=JSON.parse(readFileSync(new URL('../../fixtures/templates/sport-challenge.json',import.meta.url),'utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const meta={id:id(1),groupId:id(2),ownerId:id(3),deadline:1000};
const ctx={actor:meta.ownerId,groupId:meta.groupId,now:1,members:[{id:meta.ownerId,roles:[]}]};
function wire(t){return adaptSurface('test',t,readProjection(createInstance(t,meta),ctx),null,{viewerId:meta.ownerId});}
test('真 adapter 的 A/B wire 可解析，動作只取白名單草稿',()=>{
 for(const t of [a,b])assert.ok(parseSurface(wire(t)).components.has('root'));
 const s=parseSurface(wire(a));const btn=[...s.components.values()].find(c=>c.component==='Button'&&c.action.name==='save_my_condition');
 const model={...s.model,'/conditionDraft/intent':['conditional'],'/conditionDraft/maxCost':'900'};
 const command=commandFromAction(a,{instanceId:meta.id,expectedRevision:0,operationId:id(4)},resolveAction(btn.action,model));
 assert.deepEqual(command.payload,{intent:'conditional',maxCost:900});
});
test('未知元件、遠端 catalog、整份 dataModel、任意路徑、函數、循環、孤立節點均拒絕',()=>{
 for(const modify of [
  w=>w[0].createSurface.catalogId='https://evil.invalid',
  w=>w[0].createSurface.sendDataModel=true,
  w=>w[1].updateComponents.components[1].component='iframe',
  w=>w[1].updateComponents.components[0].children.push('root'),
  w=>w[1].updateComponents.components.find(c=>c.component==='TextField').value={path:'/private'},
  w=>w[1].updateComponents.components.find(c=>c.component==='Button').action={functionCall:'eval'},
  w=>w[1].updateComponents.components.push({id:'orphan',component:'Text',text:'x',variant:'body'}),
  w=>w[2].updateDataModel.value.secret={foo:'x'}
 ]){const w=wire(a);modify(w);assert.throws(()=>parseSurface(w));}
});
