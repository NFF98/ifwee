// 使用隔離 PostgreSQL 與真正的 HTTP handler，Auth 身分由測試提供。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {handleRuntimeRequest} from '../packages/social-function-runtime/server.ts';
import {reviewTypedCandidate} from '../packages/batch-factory/typed-factory.ts';

const [container]=process.argv.slice(2);
if(!container)throw Error('PostgreSQL container ID required');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),outsider=id(3),g=id(401),g2=id(402),instanceId=id(403);
function sql(query){
 try{return execFileSync('docker',['exec','-i',container,'psql','-X','-Atq','-v','ON_ERROR_STOP=1','-U','postgres','-d','ifwee_test'],{input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();}
 catch(e){const code=/ERROR:\s+([A-Z_]+)/.exec(String(e.stderr))?.[1];if(code)throw Error(code);throw e;}
}
const j=value=>`convert_from(decode('${Buffer.from(JSON.stringify(value)).toString('base64')}','base64'),'UTF8')::jsonb`;
const fixture=path=>JSON.parse(readFileSync(new URL(`../fixtures/typed-factory/${path}`,import.meta.url),'utf8'));
const spec=fixture('common-choice.json'), cases=fixture('common-choice.oracle.json');
const {hash}=await reviewTypedCandidate(spec,cases);
const reviewSha=createHash('sha256').update(JSON.stringify(cases)).digest('hex');
const labels={title:'共同選項測試',inputs:{a:'我的首選',b:'我的可選項'},outputs:{r:'共同選項'},options:{option:{x:'游泳',y:'羽球',z:'跑步'}},units:{}};
sql(`insert into public.profiles(id,display_name) values ('${a}','Typed A'),('${b}','Typed B'),('${outsider}','Typed C') on conflict(id) do nothing;
 insert into public.groups(id,owner_id,name) values ('${g}','${a}','Typed group A'),('${g2}','${outsider}','Typed group B');
 insert into public.group_members(group_id,user_id,role) values ('${g}','${a}','owner'),('${g}','${b}','member'),('${g2}','${outsider}','owner');
 insert into ifwee_private.typed_versions(hash,spec,labels,reviewed_outputs,reviewed_by,privacy_review_sha) values ('${hash}',${j(spec)},${j(labels)},array['r'],'${a}','${reviewSha}');
 insert into ifwee_private.typed_grants(group_id,version_hash) values ('${g}','${hash}');`);

const tables=['typed_versions','typed_grants','typed_instances','typed_operations'];
assert.equal(sql(`select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='ifwee_private' and c.relname in (${tables.map(t=>`'${t}'`).join(',')}) and c.relrowsecurity;`),'4');
for(const role of ['anon','authenticated','service_role'])for(const table of tables){
 assert.equal(sql(`select has_table_privilege('${role}','ifwee_private.${table}','SELECT,INSERT,UPDATE,DELETE');`),'f');
}
for(const role of ['anon','authenticated']){
 assert.equal(sql(`select has_function_privilege('${role}','public.ifwee_typed_runtime(uuid,text,jsonb)','EXECUTE');`),'f');
}
const deps={identify:async token=>({a,b,outsider}[token]??null),rpc:async(name,args)=>{
 assert.equal(name,'ifwee_typed_runtime');
 assert.match(args.p_actor,/^[a-f0-9-]{36}$/);
 assert.ok(['catalog','prepare','create','load','commit'].includes(args.p_action));
 return JSON.parse(sql(`set role service_role; select public.ifwee_typed_runtime('${args.p_actor}','${args.p_action}',${j(args.p_args)});`));
}};
async function call(actor,body,expected=200){
 const response=await handleRuntimeRequest(new Request('https://example.test/runtime',{
  method:'POST',headers:{Authorization:`Bearer ${actor}`,'Content-Type':'application/json'},body:JSON.stringify(body),
 }),deps);
 const result=await response.json();
 assert.equal(response.status,expected,JSON.stringify(result));
 return expected===200?result.data:result;
}
const get={action:'typed_get',instanceId};
const create={action:'typed_create',instanceId,groupId:g,hash,owners:{a,b},deadline:Date.now()+3600000,confirmed:true};
const submit=(portId,operation,expectedRevision,options,consentToGroupResult=false)=>({action:'typed_command',instanceId,command:{
 portId,operationId:id(operation),expectedRevision,consentToGroupResult,value:{kind:'set',value:options},
}});
await call('none',get,401);
assert.equal((await call('a',{action:'typed_catalog',groupId:g})).templates.length,1);
assert.equal((await call('outsider',{action:'typed_catalog',groupId:g2})).templates.length,0);
await call('b',create,403);
await call('a',{...create,confirmed:false},400);
await call('a',{...create,owners:{a,b:outsider}},400);
assert.equal((await call('a',create)).revision,0);
assert.equal((await call('a',create)).instanceId,instanceId);
await call('outsider',get,403);
await call('a',submit('b',407,0,['x']),403);

const left=submit('a',410,0,['x','y'],true);
const right=submit('b',411,0,['y','z']);
const competing=await Promise.allSettled([call('a',left),call('b',right)]);
assert.equal(competing.filter(result=>result.status==='fulfilled').length,1);
assert.match(String(competing.find(result=>result.status==='rejected')?.reason),/REVISION_CONFLICT/);
if(competing[0].status==='fulfilled')await call('b',submit('b',412,1,['y','z']));
else await call('a',submit('a',412,1,['x','y'],true));

const before=await call('a',get);
assert.equal(before.revision,2);
assert.deepEqual(before.own.map(port=>port.id),['a']);
assert.match(JSON.stringify(before.wire),/尚無可公開的共同結果/);
assert.doesNotMatch(JSON.stringify(before.wire),/羽球|游泳|跑步/);
const optIn=submit('b',413,2,['y','z'],true);
assert.deepEqual(await call('b',optIn),{revision:3,replayed:false});
assert.deepEqual(await call('b',optIn),{revision:3,replayed:true});
await call('b',{...optIn,command:{...optIn.command,value:{kind:'set',value:['z']}}},409);
await call('a',optIn,409);
const aAfter=await call('a',get),bAfter=await call('b',get);
assert.deepEqual(aAfter.wire,bAfter.wire);
assert.match(JSON.stringify(aAfter.wire),/羽球/);
assert.doesNotMatch(JSON.stringify(aAfter.wire),/游泳|跑步/);
const revoke={action:'typed_command',instanceId,command:{operationId:id(414),portId:'b',expectedRevision:3,withdrawSharing:true}};
assert.equal((await call('b',revoke)).revision,4);
assert.deepEqual(await call('b',optIn),{revision:3,replayed:true});
assert.match(JSON.stringify((await call('a',get)).wire),/尚無可公開的共同結果/);
assert.equal(sql(`select count(*) from ifwee_private.typed_operations where instance_id='${instanceId}';`),'4');
assert.equal(sql(`select count(*) from realtime.messages where payload->>'instanceId'='${instanceId}' and payload-array['instanceId','revision']='{}'::jsonb;`),'5');

sql(`update public.group_members set status='left' where group_id='${g}' and user_id='${b}';
 update public.group_members set status='active' where group_id='${g}' and user_id='${b}';`);
await call('a',get,403);
await call('b',optIn,403);
assert.equal((await call('a',{action:'typed_catalog',groupId:g})).instances.length,0);
console.log('PASS 型別化 Runtime PostgreSQL 授權、CAS、重放、撤回、重入群組與 A2UI 安全投影');
