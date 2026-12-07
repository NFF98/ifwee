// Real HTTP handler + isolated PostgreSQL. Synthetic Auth only.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewCandidate} from '../packages/batch-factory/card-factory.ts';
import {handleRuntimeRequest} from '../packages/social-function-runtime/server.ts';
const [container]=process.argv.slice(2);
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),g=id(301),g2=id(302),job=id(303),job2=id(304),sid=id(305);
const sha=x=>createHash('sha256').update(x).digest('hex');
function sql(query){
 try{return execFileSync('docker',['exec','-i',container,'psql','-X','-Atq','-v','ON_ERROR_STOP=1','-U','postgres','-d','ifwee_test'],{input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();}
 catch(e){const code=/ERROR:\s+([A-Z_]+)/.exec(String(e.stderr))?.[1];if(code)throw Error(code);throw e;}
}
const j=x=>"convert_from(decode('"+Buffer.from(JSON.stringify(x)).toString('base64')+"','base64'),'UTF8')::jsonb";
sql("insert into public.groups(id,owner_id,name) values ('"+g+"','"+a+"','Batch graph A'),('"+g2+"','"+a+"','Batch graph B');insert into public.group_members(group_id,user_id,role) values ('"+g+"','"+a+"','owner'),('"+g+"','"+b+"','member'),('"+g2+"','"+a+"','owner');");
const deps={identify:async token=>({a,b}[token]??null),rpc:async(name,args)=>{
 assert.ok(['ifwee_graph_factory','ifwee_graph_batch'].includes(name));return JSON.parse(sql("set role service_role;select public."+name+"('"+args.p_actor+"'::uuid,'"+args.p_action+"',"+j(args.p_args)+");"));
}};
async function call(actor,body,expected=200){
 const res=await handleRuntimeRequest(new Request('https://example.test/functions/v1/ifwee-runtime',{method:'POST',headers:{Authorization:'Bearer '+actor,'Content-Type':'application/json'},body:JSON.stringify(body)}),deps);
 const result=await res.json();assert.equal(res.status,expected,JSON.stringify(result));
 return expected===200?result.data:result;
}
const description='朋友各自登記讀書頁數，合計目標及個人累計排名。';
const submit=(groupId,requestId,extra={})=>({action:'graph_batch_submit',groupId,requestId,description,consent:true,...extra});
await call('a',submit(g,job,{consent:false}),400);
await call('a',submit(g,job,{description:'user@example.com'}),400);
await call('b',submit(g,job),403);
assert.equal((await call('a',submit(g,job))).status,'queued');
assert.equal((await call('a',submit(g,job))).status,'queued');
await call('a',submit(g,job,{description:'不同規則'}),409);
assert.equal((await call('b',{action:'graph_batch_list',groupId:g})).length,0);
assert.equal((await call('a',{action:'graph_batch_list',groupId:g2})).length,0);
await call('a',{action:'graph_batch_list',groupId:g2,actor:b},400);
await call('a',{action:'graph_start_job',groupId:g,requestId:job,sessionId:sid},409);
for(const role of ['anon','authenticated','service_role']){
 assert.throws(()=>sql('set role '+role+'; select * from ifwee_private.graph_batch_jobs;'));
 assert.throws(()=>sql("set role "+role+"; select ifwee_private.graph_batch_claim('"+job+"');"));
}
console.log('PASS consent, owner scope, private batch queue and idempotency');
const raw=readFileSync('fixtures/factory-holdout/manual-batch.raw.json'),candidate=JSON.parse(raw);
execFileSync('python',['scripts/validate-batch-schema.py','fixtures/factory-holdout/manual-batch.raw.json'],{encoding:'utf8'});
const r=await reviewCandidate(candidate),report={...r,independentSchema:'PASS',sourceSha256:sha(raw),requestSha256:sha(description)};
const claim="select ifwee_private.graph_batch_claim('"+job+"');";
const review="select ifwee_private.graph_batch_review('"+job+"',"+j(candidate)+","+j(report)+");";
const publish="select ifwee_private.graph_batch_publish('"+job+"','"+a+"');";
assert.throws(()=>sql(review));assert.throws(()=>sql(publish));
assert.equal(JSON.parse(sql(claim)).description,description);
assert.throws(()=>sql("select ifwee_private.graph_batch_review('"+job+"',"+j(candidate)+","+j({...report,requestSha256:'a'.repeat(64)})+");"));
assert.equal(sql(review),r.hash);assert.equal((await call('a',{action:'graph_batch_list',groupId:g}))[0].status,'needs_review');
await call('a',{action:'graph_start_job',groupId:g,requestId:job,sessionId:sid},409);
assert.equal(sql(publish),r.hash);assert.equal(sql(publish),r.hash);
let result=await call('a',{action:'graph_batch_list',groupId:g});assert.equal(result[0].status,'published');assert.equal(result[0].candidate.spec.templateKey,candidate.spec.templateKey);
const cat=await call('a',{action:'graph_catalog',groupId:g});assert.ok(cat.capabilities.some(c=>c.hash===r.hash));
assert.ok(!(await call('a',{action:'graph_catalog',groupId:g2})).capabilities.some(c=>c.hash===r.hash));
let session=await call('a',{action:'graph_start_job',groupId:g,requestId:job,sessionId:sid});
assert.equal(session.question.kind,'slot');assert.equal(session.question.id,'page_goal');
await call('b',{action:'graph_start_job',groupId:g,requestId:job,sessionId:id(306)},403);
const answer=(value)=>({action:'graph_answer',sessionId:sid,answer:{revision:session.revision,challengeHash:session.hash,questionId:session.question.id,value}});
session=await call('a',answer(240));session=await call('a',answer(Date.now()+86400000));
assert.equal(session.preview.values.page_goal,240);
const inst=id(307);await call('a',{action:'graph_create',sessionId:sid,instanceId:inst,previewHash:session.preview.hash});
assert.equal((await call('b',{action:'graph_get',instanceId:inst})).projection.results.length,2);
console.log('PASS reviewed AI candidate -> published registry -> same confirmation -> shared graph');
assert.equal((await call('a',submit(g2,job2))).status,'queued');
sql("select ifwee_private.graph_batch_claim('"+job2+"');");
sql("select ifwee_private.graph_batch_review('"+job2+"',"+j(candidate)+","+j(report)+");");
assert.equal(sql("select ifwee_private.graph_batch_publish('"+job2+"','"+a+"');"),r.hash);
assert.ok((await call('a',{action:'graph_catalog',groupId:g2})).capabilities.some(c=>c.hash===r.hash));
assert.equal((await call('a',{action:'graph_catalog',groupId:g2})).instances.length,0);
assert.equal(sql("select count(*) from ifwee_private.graph_versions where hash='"+r.hash+"';"),'1');
console.log('PASS same approved immutable spec reused in second consented group, no state transfer');
await call('a',submit(g,id(308)));
await call('a',submit(g,id(309)),429);
console.log('PASS quota');
