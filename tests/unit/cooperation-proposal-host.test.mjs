import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handleRuntimeRequest} from '../../packages/social-function-runtime/server.ts';

const fixtures=JSON.parse(readFileSync(new URL('../../fixtures/alpha-proposals/commands.json',import.meta.url),'utf8'));
const actor='00000000-0000-4000-8000-000000000019';
const send=(body,auth,deps)=>handleRuntimeRequest(new Request('http://localhost/runtime',{
 method:'POST',headers:auth?{Authorization:'Bearer fixture-token'}:{},body:JSON.stringify(body),
}),deps);

test('Alpha 提議使用既有身分邊界，封閉型別與 actor 皆在進入資料庫前驗證',async()=>{
 const calls=[];
 const deps={
  identify:async token=>token==='fixture-token'?actor:null,
  rpc:async (name,args)=>{calls.push({name,args});return args.p_action==='list'?[]:{proposalId:args.p_args.proposalId,revision:0,replayed:false};},
 };
 assert.equal((await send(fixtures.accepted[0],false,deps)).status,401);
 for(const candidate of fixtures.rejected)assert.equal((await send(candidate,true,deps)).status,400);
 assert.equal(calls.length,0);
 for(const candidate of fixtures.accepted)assert.equal((await send(candidate,true,deps)).status,200);
 assert.deepEqual(calls.map(x=>x.args.p_action),['list','propose','respond','cancel']);
 for(const call of calls){
  assert.equal(call.name,'ifwee_cooperation');
  assert.equal(call.args.p_actor,actor);
  assert.equal(Object.hasOwn(call.args.p_args,'actor'),false);
 }
});
