import test from 'node:test';
import assert from 'node:assert/strict';
import {readUplObservation} from '../alpha12-live/upl-observation.ts';
const groupId='00000000-0000-4000-8000-000000000001',roundId='00000000-0000-4000-8000-000000000002';
const list='cooperation_list',round='cooperation_round_get';
const payload={action:list,groupId,syncVersion:2,after:{seq:3,rosterRevision:'1'}};
const headers={authorization:'Bearer fixture-only',apikey:'fixture-public','x-ifwee-upl':'2','x-unrelated':'must-not-forward'};
const delta={kind:'delta',version:1,fromSeq:3,seq:4,rosterRevision:'1',rows:[]};
const snapshot={kind:'snapshot',version:1,seq:4,rows:[{id:'visible-to-actor'}]};
function fixture(reply=snapshot,opts={}){
 const records=[],posts=[];let disposed=0;
 const hooks={headers:async()=>opts.headers??headers,
  post:async(p,h)=>{posts.push([p,h]);if(opts.transport)throw Error('network');return {status:()=>opts.status??200,ok:()=>!opts.status,json:async()=>({ok:!opts.status,data:reply}),dispose:async()=>{disposed++;}};},
  record:(...x)=>records.push(x)};
 return {hooks,records,posts,disposed:()=>disposed};
}
test('legacy arrays and UI snapshots are returned without any oracle requests',async()=>{
 const f=fixture(),legacy=[{id:'old'}];
 assert.equal(await readUplObservation(legacy,{action:list},list,f.hooks),legacy);
 assert.deepEqual(await readUplObservation(snapshot,{...payload,after:null},list,f.hooks),snapshot.rows);
 assert.equal(f.posts.length,0);
});
test('list delta uses same authorization, scope and mandatory deployed protocol; counts and disposes exactly one oracle',async()=>{
 const f=fixture();
 assert.deepEqual(await readUplObservation(delta,payload,list,f.hooks),snapshot.rows);
 assert.deepEqual(f.posts,[[{action:list,groupId,syncVersion:2,after:null},{authorization:headers.authorization,apikey:headers.apikey,'content-type':'application/json','x-ifwee-upl':'2'}]]);
 assert.deepEqual(f.records,[['attempt'],['response',200]]);assert.equal(f.disposed(),1);
});
test('round delta preserves actor scope and returns full round view',async()=>{
 const d={kind:'delta',version:2,fromSeq:3,fromRevision:1,common:{revision:2},actor:{mine:null},stream:{seq:4,rosterRevision:'1'}};
 const view={revision:2,stream:{seq:4},mine:null};
 const f=fixture({kind:'snapshot',version:2,view});
 assert.equal(await readUplObservation(d,{action:round,groupId,roundId,syncVersion:2,after:{seq:3,revision:1,rosterRevision:'1'}},round,f.hooks),view);
 assert.equal(f.posts[0][0].roundId,roundId);
});
test('invalid cursor, invalid scope, malformed envelope and missing protocol/auth fail closed before dispatch',async()=>{
 for(const [data,body,options] of [[{...delta,fromSeq:2},payload,{}],[delta,{...payload,groupId:'bad'},{}],[{...delta,rows:{}},payload,{}],[delta,payload,{headers:{...headers,'x-ifwee-upl':'1'}}],[delta,payload,{headers:{...headers,authorization:''}}]]){
  const f=fixture(snapshot,options);
  await assert.rejects(()=>readUplObservation(data,body,list,f.hooks));assert.equal(f.posts.length,0);
 }
});
test('stale oracle response, HTTP 403/429 and transport failure cannot pass or be hidden from accounting',async()=>{
 for(const [reply,options] of [[{...snapshot,seq:2},{}],[snapshot,{status:403}],[snapshot,{status:429}],[snapshot,{transport:true}]]){
  const f=fixture(reply,options);
  await assert.rejects(()=>readUplObservation(delta,payload,list,f.hooks));assert.equal(f.posts.length,1);
  assert.equal(f.records[0][0],'attempt');assert.equal(f.records[1][0],options.transport?'transport-failed':'response');
  assert.equal(f.disposed(),options.transport?0:1);
 }
});
