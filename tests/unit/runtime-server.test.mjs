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

test('derived creation 由 server 選取已授權的能力、保留 program、驗證聊天參數',async()=>{
 const calls=[];const version=id(9);
 const deps={identify:async()=>actor,rpc:async(name,args)=>{calls.push([name,args]);if(name==='ifwee_runtime_catalog')return{templates:[{id:version,spec:template}]};return{instanceId:instance,revision:0};}};
 const body={action:'create_derived',groupId:group,templateVersionId:version,instanceId:instance,deadline:10000,title:'網球活動',config:{totalCost:1600,minParticipants:2,maxParticipants:4}};
 const good=await handleRuntimeRequest(req(body),deps);assert.equal(good.status,200);
 const spec=calls.at(-1)[1].p_spec;assert.equal(spec.title,'網球活動');assert.equal(spec.ui[0].label,'網球活動');assert.deepEqual(spec.program,template.program);assert.deepEqual(spec.config,body.config);
 assert.equal((await handleRuntimeRequest(req({...body,config:{...body.config,minParticipants:12,maxParticipants:2}}),deps)).status,400);
 assert.equal((await handleRuntimeRequest(req({...body,templateVersionId:id(99)}),deps)).status,404);
 assert.equal((await handleRuntimeRequest(req({...body,program:{eval:[]}}),deps)).status,400);
 assert.equal(calls.filter(x=>x[0]==='ifwee_runtime_create_derived').length,1);
});

test('batch request explicit consent, private text rejection and trusted actor',async()=>{
 const calls=[];const deps={identify:async()=>actor,rpc:async(name,args)=>{calls.push([name,args]);return{requestId:op,status:'queued'};}};
 const body={action:'batch_submit',groupId:group,requestId:op,description:'朋友比賽，每閱讀一頁得一分',consent:true};
 for(const b of [{...body,consent:false},{...body,description:'someone@example.com'},{...body,description:'x'.repeat(2001)},{...body,actor:other},{...body,description:'https://example.com'},{...body,description:'www.example.com'},{...body,description:'123456789'}])assert.equal((await handleRuntimeRequest(req(b),deps)).status,400);
 assert.equal(calls.length,0);assert.equal((await handleRuntimeRequest(req(body),deps)).status,200);
 assert.equal(calls[0][0],'ifwee_batch_submit');assert.equal(calls[0][1].p_actor,actor);assert.match(calls[0][1].p_hash,/^[a-f0-9]{64}$/);
 assert.equal((await handleRuntimeRequest(req({action:'batch_list',groupId:group}),deps)).status,200);
 assert.equal(calls[1][0],'ifwee_batch_list');
});
