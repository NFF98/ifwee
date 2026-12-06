import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInstance,canonicalCommand} from '../../packages/social-function-runtime/runtime.ts';
import {handleRuntimeRequest} from '../../packages/social-function-runtime/server.ts';
const template=JSON.parse(readFileSync(new URL('../../fixtures/templates/conditional-activity.json',import.meta.url),'utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const actor=id(1),other=id(2),group=id(3),instance=id(4),op=id(5);
function req(body,auth=true){return new Request('https://test.invalid/runtime',{method:'POST',headers:auth?{Authorization:'Bearer test'}:{},body:JSON.stringify(body)});}
function harness(){
 let state=createInstance(template,{id:instance,groupId:group,ownerId:actor,deadline:10000});
 state.conditions[other]={intent:'conditional',maxCost:987654};
 let prior=null;const calls=[];
 const deps={identify:async t=>t==='test'?actor:null,rpc:async(name,args)=>{
 calls.push([name,args]);assert.equal(args.p_actor,actor);
 if(name==='ifwee_runtime_load')return {state,members:[{id:actor,roles:['organizer']},{id:other,roles:[]}],now:1,prior};
 if(name==='ifwee_runtime_commit'){state=args.p_state;prior={actor,hash:args.p_hash,result:args.p_result};return args.p_result;}
 return {templates:[],instances:[]};
 }};
 return {deps,calls,getState:()=>state};
}
test('HTTP 無登入、偽造 actor 或 state 一律在 RPC 前拒絕',async()=>{
 const h=harness();
 assert.equal((await handleRuntimeRequest(req({action:'catalog',groupId:group},false),h.deps)).status,401);
 assert.equal((await handleRuntimeRequest(req({action:'catalog',groupId:group,actor:other}),h.deps)).status,400);
 assert.equal((await handleRuntimeRequest(req({action:'get',instanceId:instance,state:{}}),h.deps)).status,400);
 assert.equal(h.calls.length,0);
});
test('GET 只傳安全投影及本人條件，不傳其他條件或 raw state',async()=>{
 const h=harness(),res=await handleRuntimeRequest(req({action:'get',instanceId:instance}),h.deps);
 assert.equal(res.status,200);const data=await res.json();
 assert.equal(data.data.myCondition,null);assert.equal(JSON.stringify(data).includes('987654'),false);assert.equal('state' in data.data,false);
});
test('HTTP 使用同一 Runtime、canonical SHA-256、相同命令重放、不落私人 payload',async()=>{
 const h=harness();
 const command={operationId:op,instanceId:instance,expectedRevision:0,eventType:'save_my_condition',payload:{intent:'conditional',maxCost:1000}};
 const body={action:'command',instanceId:instance,command};
 const first=await handleRuntimeRequest(req(body),h.deps);assert.equal(first.status,200);
 const result=await first.json();assert.equal(result.revision,1);
 const args=h.calls.find(x=>x[0]==='ifwee_runtime_commit')[1];
 assert.match(args.p_hash,/^[0-9a-f]{64}$/);assert.deepEqual(args.p_state.events,[]);
 assert.equal(args.p_hash,[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonicalCommand(command))))].map(x=>x.toString(16).padStart(2,'0')).join(''));
 const repeat=await handleRuntimeRequest(req(body),h.deps);assert.deepEqual(await repeat.json(),result);
 const diff=await handleRuntimeRequest(req({...body,command:{...command,payload:{intent:'accept'}}}),h.deps);assert.equal(diff.status,409);
 assert.equal(h.calls.filter(x=>x[0]==='ifwee_runtime_commit').length,1);
});
test('超限 body 與不支援事件安全拒絕',async()=>{
 const h=harness();const res=await handleRuntimeRequest(req({action:'get',instanceId:'x'.repeat(66000)}),h.deps);assert.equal(res.status,422);
 const bad=await handleRuntimeRequest(req({action:'command',instanceId:instance,command:{operationId:op,instanceId:instance,expectedRevision:0,eventType:'eval',payload:{}}}),h.deps);assert.equal(bad.status,400);assert.equal(h.calls.length,0);
});
