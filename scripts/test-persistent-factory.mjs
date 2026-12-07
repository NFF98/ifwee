// Real PostgreSQL + actual HTTP handler, with synthetic Auth subjects. No live Supabase credentials.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewCandidate} from '../packages/batch-factory/card-factory.ts';
import {handleRuntimeRequest} from '../packages/social-function-runtime/server.ts';
const [container]=process.argv.slice(2);
if(!container)throw Error('PostgreSQL container ID required');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),c=id(3),g=id(101),g2=id(102),g3=id(103),sid=id(104),inst=id(105);
function sql(query){
 try{return execFileSync('docker',['exec','-i',container,'psql','-X','-Atq','-v','ON_ERROR_STOP=1','-U','postgres','-d','ifwee_test'],{input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();}
 catch(e){const code=/ERROR:\s+([A-Z_]+)/.exec(String(e.stderr))?.[1];if(code)throw Error(code);throw e;}
}
const j=x=>"convert_from(decode('"+Buffer.from(JSON.stringify(x)).toString('base64')+"','base64'),'UTF8')::jsonb";
const rpc=(actor,action,args)=>JSON.parse(sql("set role service_role; select public.ifwee_graph_factory('"+actor+"'::uuid,'"+action+"',"+j(args)+");"));
sql("insert into public.profiles(id,display_name) values (\'"+a+"\',\'Graph fixture A\'),(\'"+b+"\',\'Graph fixture B\'),(\'"+c+"\',\'Graph fixture C\') on conflict(id) do nothing; insert into public.groups(id,owner_id,name) values ('"+g+"','"+a+"','Graph test A'),('"+g2+"','"+a+"','Graph test B'),('"+g3+"','"+c+"','Graph test C'); insert into public.group_members(group_id,user_id,role) values ('"+g+"','"+a+"','owner'),('"+g+"','"+b+"','member'),('"+g2+"','"+a+"','owner'),('"+g2+"','"+c+"','member'),('"+g3+"','"+c+"','owner');");
const file='fixtures/graph-v02/batch-candidate.json',raw=readFileSync(file),candidate=JSON.parse(raw.toString('utf8'));
assert.match(execFileSync('python',['scripts/validate-batch-schema.py',file],{encoding:'utf8'}),/PASS independent/);
const review=await reviewCandidate(candidate),report={...review,independentSchema:'PASS',sourceSha256:createHash('sha256').update(raw).digest('hex')};
const publish="select ifwee_private.publish_reviewed_graph('"+a+"'::uuid,'"+a+"'::uuid,array['"+g+"'::uuid,'"+g2+"'::uuid],"+j(candidate)+","+j(report)+");";
assert.equal(sql(publish),review.hash);assert.equal(sql(publish),review.hash);
for(const role of ['anon','authenticated','service_role']){
 assert.throws(()=>sql('set role '+role+'; '+publish));
 assert.throws(()=>sql('set role '+role+'; select * from ifwee_private.graph_versions;'));
}
for(const role of ['anon','authenticated'])assert.throws(()=>sql("set role "+role+"; select public.ifwee_graph_factory('"+a+"','context',"+j({groupId:g})+");"));
console.log('PASS reviewed graph registry: manual admin only, service RPC only, no direct table grants');
const deps={identify:async token=>({a,b,c}[token]??null),rpc:async(name,args)=>{
 assert.equal(name,'ifwee_graph_factory');return rpc(args.p_actor,args.p_action,args.p_args);
}};
async function call(actor,body,expected=200){
 const res=await handleRuntimeRequest(new Request('https://example.test/functions/v1/ifwee-runtime',{method:'POST',headers:{Authorization:'Bearer '+actor,'Content-Type':'application/json'},body:JSON.stringify(body)}),deps);
 const out=await res.json();assert.equal(res.status,expected,JSON.stringify(out));
 return expected===200?out.data:out;
}
const req={schemaVersion:'0.2',metricKey:'walk_distance',unit:'km',required:['progress','ranking','total'],forbidden:[],slots:{},deadline:null,unresolved:[]};
const deadline=Date.now()+86400000;
let s=await call('a',{action:'graph_start',groupId:g,sessionId:sid,intent:req});
assert.equal(s.question.kind,'slot');assert.equal(s.revision,0);
await call('b',{action:'graph_session',sessionId:sid},403);
await call('c',{action:'graph_start',groupId:g,sessionId:id(200),intent:req},403);
const answer=(s,value)=>({action:'graph_answer',sessionId:sid,answer:{revision:s.revision,challengeHash:s.hash,questionId:s.question.id,value}});
const old=answer(s,240);s=await call('a',old);assert.equal(s.question.kind,'deadline');
await call('a',old,409);
s=await call('a',answer(s,deadline));assert.equal(s.status,'ready_for_review');assert.equal(s.preview.values.target,240);
assert.ok(s.preview.hash);
assert.ok(!Object.hasOwn(s,'request')&&!Object.hasOwn(s,'plan'));
await call('a',{action:'graph_create',sessionId:sid,instanceId:inst,previewHash:'a'.repeat(64)},409);
const created=await call('a',{action:'graph_create',sessionId:sid,instanceId:inst,previewHash:s.preview.hash});
assert.equal(created.instanceId,inst);
assert.equal((await call('a',{action:'graph_create',sessionId:sid,instanceId:inst,previewHash:s.preview.hash})).instanceId,inst);
await call('a',{action:'graph_create',sessionId:sid,instanceId:id(201),previewHash:s.preview.hash},409);
console.log('PASS real HTTP/SQL session isolation, challenge CAS, explicit preview, idempotent creation');
let snap=await call('b',{action:'graph_get',instanceId:inst});
assert.equal(snap.projection.revision,0);assert.deepEqual(snap.projection.allowedActions,['join']);
assert.ok(!Object.hasOwn(snap,'state')&&!Object.hasOwn(snap,'entries'));
await call('c',{action:'graph_get',instanceId:inst},403);
let revision=0,n=220;
const command=(event,payload)=>({instanceId:inst,expectedRevision:revision,operationId:id(n++),event,payload});
async function act(actor,event,payload){
 const cmd=command(event,payload),out=await call(actor,{action:'graph_command',instanceId:inst,command:cmd});revision=out.revision;return cmd;
}
await act('a','join',{});await act('b','join',{});
await act('a','append_own',{value:120});const last=await act('b','append_own',{value:121});
const replay=await call('b',{action:'graph_command',instanceId:inst,command:last});assert.equal(replay.revision,4);assert.equal(replay.replayed,true);
await call('a',{action:'graph_command',instanceId:inst,command:last},409);
await call('a',{action:'graph_command',instanceId:inst,command:{...command('append_own',{value:3}),expectedRevision:1}},409);
await call('a',{action:'graph_command',instanceId:inst,command:command('append_own',{value:3,actor:b})},400);
snap=await call('a',{action:'graph_get',instanceId:inst});assert.equal(snap.projection.revision,4);
assert.deepEqual(snap.projection.results.find(x=>x.semantic==='progress').value,{current:241,target:240,met:true});
assert.deepEqual((await call('b',{action:'graph_get',instanceId:inst})).projection.results,snap.projection.results);
assert.equal((await call('b',{action:'graph_catalog',groupId:g})).instances.length,1);
assert.equal((await call('a',{action:'graph_catalog',groupId:g2})).instances.length,0);
console.log('PASS real persisted graph transitions, cross-actor/replay/CAS, authoritative shared result');
await call('b',{action:'graph_memory_save',instanceId:inst,scope:'group',slotId:'target',expiresAt:deadline},403);
const personal=await call('b',{action:'graph_memory_save',instanceId:inst,scope:'personal',slotId:'target',expiresAt:deadline});
assert.equal(rpc(a,'context',{groupId:g}).memory.length,0);
assert.equal(rpc(b,'context',{groupId:g}).memory.length,1);
const shared=await call('a',{action:'graph_memory_save',instanceId:inst,scope:'group',slotId:'target',expiresAt:deadline});
assert.equal(rpc(a,'context',{groupId:g}).memory.length,1);
const repeat=await call('a',{action:'graph_start',groupId:g,sessionId:id(250),intent:req});
assert.equal(repeat.question.kind,'deadline');
const other=await call('a',{action:'graph_start',groupId:g2,sessionId:id(251),intent:req});
assert.equal(other.question.kind,'slot');
await call('a',{action:'graph_memory_revoke',memoryId:personal.memoryId},403);
await call('a',{action:'graph_memory_revoke',memoryId:shared.memoryId});
const revoked=await call('a',{action:'graph_start',groupId:g,sessionId:id(252),intent:req});assert.equal(revoked.question.kind,'slot');
await call('a',{action:'graph_answer',sessionId:id(250),answer:{revision:repeat.revision,challengeHash:repeat.hash,questionId:repeat.question.id,value:deadline}},409);
console.log('PASS opt-in memory derived from executed instance, private/group scopes, revocation and stale challenge');
sql("update ifwee_private.graph_versions set status='revoked' where hash='"+review.hash+"';");
await call('a',{action:'graph_get',instanceId:inst},410);
assert.equal((await call('a',{action:'graph_start',groupId:g2,sessionId:id(253),intent:req})).status,'needs_batch');
console.log('PASS immutable version revocation blocks read and reuse; no actual production data touched');
