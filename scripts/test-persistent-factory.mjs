// Real PostgreSQL + actual HTTP handler, with synthetic Auth subjects. No live Supabase credentials.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
assert.deepEqual(snap.memoryOptions,[]);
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
assert.deepEqual(snap.memoryOptions,[{slotId:'target',value:240,unit:'km',label:'共同目標',scopes:['personal','group']}]);
assert.deepEqual((await call('b',{action:'graph_get',instanceId:inst})).memoryOptions[0].scopes,['personal']);
const personal=await call('b',{action:'graph_memory_save',instanceId:inst,scope:'personal',slotId:'target',expiresAt:deadline});
assert.deepEqual(await call('a',{action:'graph_memory_list',groupId:g}),[]);
const own=await call('b',{action:'graph_memory_list',groupId:g});assert.equal(own.length,1);assert.equal(own[0].memoryId,personal.memoryId);assert.equal(own[0].canRevoke,true);assert.equal(own[0].value,240);
assert.ok(!Object.hasOwn(own[0],'ownerId')&&!Object.hasOwn(own[0],'approvedBy'));
await call('c',{action:'graph_memory_list',groupId:g},403);
assert.equal(rpc(a,'context',{groupId:g}).memory.length,0);
assert.equal(rpc(b,'context',{groupId:g}).memory.length,1);
const shared=await call('a',{action:'graph_memory_save',instanceId:inst,scope:'group',slotId:'target',expiresAt:deadline});
assert.equal(rpc(a,'context',{groupId:g}).memory.length,1);
assert.deepEqual(await call('a',{action:'graph_memory_list',groupId:g2}),[]);
assert.equal((await call('b',{action:'graph_memory_list',groupId:g})).find(m=>m.scope==='group').canRevoke,false);
const repeat=await call('a',{action:'graph_start',groupId:g,sessionId:id(250),intent:req});
assert.equal(repeat.question.kind,'deadline');
let editable=await call('a',{action:'graph_start',groupId:g,sessionId:id(254),intent:req});
editable=await call('a',{action:'graph_answer',sessionId:id(254),answer:{revision:editable.revision,challengeHash:editable.hash,questionId:editable.question.id,value:deadline}});
assert.equal(editable.preview.sources.target,'memory');const oldPreview=editable.preview.hash;
const revisionRequest={action:'graph_revise_slot',sessionId:id(254),revision:editable.revision,challengeHash:editable.hash,slotId:'target',value:360};
await call('b',revisionRequest,403);await call('a',{...revisionRequest,value:0},400);
editable=await call('a',revisionRequest);assert.equal(editable.preview.values.target,360);assert.equal(editable.preview.sources.target,'explicit');assert.notEqual(editable.preview.hash,oldPreview);
await call('a',revisionRequest,409);await call('a',{action:'graph_create',sessionId:id(254),instanceId:id(255),previewHash:oldPreview},409);
assert.equal((await call('a',{action:'graph_memory_list',groupId:g}))[0].value,240);
const other=await call('a',{action:'graph_start',groupId:g2,sessionId:id(251),intent:req});
assert.equal(other.question.kind,'slot');
await call('a',{action:'graph_memory_revoke',memoryId:personal.memoryId},403);
await call('a',{action:'graph_memory_revoke',memoryId:shared.memoryId});
assert.deepEqual(await call('a',{action:'graph_memory_list',groupId:g}),[]);
const revoked=await call('a',{action:'graph_start',groupId:g,sessionId:id(252),intent:req});assert.equal(revoked.question.kind,'slot');
await call('a',{action:'graph_answer',sessionId:id(250),answer:{revision:repeat.revision,challengeHash:repeat.hash,questionId:repeat.question.id,value:deadline}},409);
console.log('PASS opt-in memory derived from executed instance, private/group scopes, revocation and stale challenge');

const scratch=mkdtempSync(join(tmpdir(),'ifwee-graph-review-'));
async function publishFixture(raw,owner,group){
 const file=join(scratch,raw.spec.templateKey+'.json'),bytes=JSON.stringify(raw);
 writeFileSync(file,bytes);
 assert.match(execFileSync('python',['scripts/validate-batch-schema.py',file],{encoding:'utf8'}),/PASS independent/);
 const receipt={...await reviewCandidate(raw),independentSchema:'PASS',sourceSha256:createHash('sha256').update(bytes).digest('hex')};
 assert.equal(sql("select ifwee_private.publish_reviewed_graph('"+owner+"','"+a+"',array['"+group+"'::uuid],"+j(raw)+","+j(receipt)+");"),receipt.hash);
 return receipt.hash;
}

const rankIntent={...req,required:['ranking'],forbidden:['total','progress'],deadline};
const customStart=await call('a',{action:'graph_start',groupId:g2,sessionId:id(330),intent:rankIntent});
assert.equal(customStart.status,'needs_batch');
assert.equal(customStart.preview,null);
assert.deepEqual(customStart.customization.candidate.spec.results.map(result=>result.semantic),['ranking']);
assert.equal(customStart.customization.sourceHash,review.hash);
assert.deepEqual(customStart.customization.candidate.spec.slots,[]);
await call('a',{action:'graph_create',sessionId:id(330),instanceId:id(331),previewHash:customStart.customization.candidateHash},400);
await call('a',{action:'graph_start_reviewed',groupId:g2,sessionId:id(332),hash:customStart.customization.candidateHash},410);
const reviewedCustom=await publishFixture(customStart.customization.candidate,a,g2);
assert.equal(reviewedCustom,customStart.customization.candidateHash);
const readyCustom=await call('a',{action:'graph_start',groupId:g2,sessionId:id(333),intent:rankIntent});
assert.equal(readyCustom.status,'ready_for_review');
await call('a',{action:'graph_create',sessionId:id(333),instanceId:id(334),previewHash:readyCustom.preview.hash});
const customSnapshot=await call('c',{action:'graph_get',instanceId:id(334)});
assert.deepEqual(customSnapshot.projection.results.map(result=>result.semantic),['ranking']);
await call('b',{action:'graph_get',instanceId:id(334)},403);
const unsupported=await call('a',{action:'graph_start',groupId:g2,sessionId:id(335),intent:{...rankIntent,unit:'min'}});
assert.equal(unsupported.status,'needs_batch');
assert.equal(unsupported.customization,undefined);
console.log('PASS Phase B.1 reviewed customization: explicit review required, exact output after synthetic publication, no cross-group access');

const limits=[10,20,30,40,50];
for(const limit of limits){
 const spec={...structuredClone(candidate.spec),templateKey:'minimax_'+limit,metric:{...candidate.spec.metric,maxValue:limit}};
 await publishFixture({metricKey:'minimax_probe',spec},c,g3);
}
const rounds=[];
for(const [index,limit] of limits.entries()){
 const sessionId=id(350+index),intent={...req,metricKey:'minimax_probe',slots:{target:10},deadline};
 let state=await call('c',{action:'graph_start',groupId:g3,sessionId,intent});
 assert.equal(state.revision,0);
 assert.match(state.question.label,/申報 11 km/);
 let count=0;
 while(state.question){
  assert.equal(state.question.kind,'rule');
  const witness=Number(/申報 (\d+) km/.exec(state.question.label)?.[1]);
  const value=limit>=witness?'accept':'reject';
  assert.ok(Number.isSafeInteger(witness));
  const answer={action:'graph_answer',sessionId,answer:{revision:state.revision,challengeHash:state.hash,questionId:state.question.id,value}};
  const previous=state;
  state=await call('c',answer);
  assert.equal(state.revision,previous.revision+1);
  assert.notEqual(state.hash,previous.hash);
  if(index===0&&count===0)await call('c',answer,409);
  assert.ok(++count<=3);
 }
 assert.equal(state.status,'ready_for_review');
 assert.equal(state.preview.summary.metric.maxValue,limit);
 if(index===0)await call('c',{action:'graph_create',sessionId,instanceId:id(380),previewHash:state.preview.hash});
 rounds.push(count);
}
assert.deepEqual(rounds,[1,3,3,3,3]);
console.log('ROBUST_CONFIRMATION_JSON '+JSON.stringify({limits,rounds,worstCase:Math.max(...rounds),explicitFinalConfirmation:true,directMenuOptions:limits.length,directMenuProxyCost:4,minimaxProxyWorstCost:3}));

sql("update ifwee_private.graph_versions set status='revoked' where hash='"+review.hash+"';");
await call('a',{action:'graph_get',instanceId:inst},410);
assert.equal((await call('a',{action:'graph_start',groupId:g2,sessionId:id(253),intent:req})).status,'needs_batch');
console.log('PASS immutable version revocation blocks read and reuse; no actual production data touched');
