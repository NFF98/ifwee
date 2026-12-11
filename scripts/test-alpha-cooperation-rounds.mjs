// 真正的權威 HTTP handler 與 PostgreSQL，Auth 身分由隔離測試提供。
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {compilePromise} from '../packages/cooperation-intelligence/promise-semantics.ts';
import {handleRuntimeRequest} from '../packages/social-function-runtime/server.ts';

const [container]=process.argv.slice(2);
const i=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=i(1),b=i(2),outsider=i(3),groupId=randomUUID();
const secondGroupId=randomUUID();
const registryVersions=Array.from({length:3},()=>randomUUID());
const argsJson=value=>`convert_from(decode('${Buffer.from(JSON.stringify(value)).toString('base64')}','base64'),'UTF8')::jsonb`;
const localModule=process.env.IFWEE_ALPHA_TEST_PG_MODULE;

function psql(query){
 return new Promise((resolve,reject)=>{
  const proc=spawn('docker',['exec','-i',container,'psql','-X','-Atq','-v','ON_ERROR_STOP=1','-U','postgres','-d','ifwee_test']);
  let output='',stderr='';
  proc.stdout.setEncoding('utf8').on('data',data=>{output+=data;});
  proc.stderr.setEncoding('utf8').on('data',data=>{stderr+=data;});
  proc.on('error',reject);
  proc.on('close',code=>code===0?resolve(output.trim()):reject(Object.assign(Error('PostgreSQL test command failed'),{stderr})));
  proc.stdin.on('error',reject);
  proc.stdin.end(query);
 });
}
async function sql(query){
 try{
  if(localModule){
   const {default:{Client}}=await import(localModule);
   const client=new Client({host:'127.0.0.1',port:54921,database:process.env.IFWEE_ALPHA_TEST_PG_DATABASE??'ifwee_alpha',user:'postgres'});
   await client.connect();
   try{
    const response=await client.query(query);
    const last=Array.isArray(response)?response.at(-1):response;
    return last.rows?.[0]?.result??null;
   }finally{await client.end();}
  }
  if(!container)throw Error('PostgreSQL container ID required');
  const result=await psql(query);
  return result?JSON.parse(result):null;
 }catch(error){
  if(error.code==='42501')throw Error('FORBIDDEN');
  const code=/ERROR:\s+([A-Z_]+)/.exec(String(error.stderr))?.[1];
  if(code)throw Error(code);
  throw error;
 }
}
const deps={
 identify:async token=>({a,b,outsider}[token]??null),
 rpc:async(name,args)=>{
  assert.ok(['ifwee_cooperation','ifwee_cooperation_round'].includes(name));
  assert.match(args.p_actor,/^[a-f0-9-]{36}$/);
  assert.match(args.p_action,/^[a-z]+$/);
  return sql(`set role service_role; select public.${name}('${args.p_actor}','${args.p_action}',${argsJson(args.p_args)}) as result;`);
 },
};
async function call(actor,body,expected=200, group=groupId){
 const response=await handleRuntimeRequest(new Request('https://example.test/runtime',{
  method:'POST',headers:{Authorization:`Bearer ${actor}`},body:JSON.stringify({groupId:group,...body}),
 }),deps);
 const result=await response.json();
 assert.equal(response.status,expected,JSON.stringify(result));
 return expected===200?result.data:result;
}

await sql(`insert into public.profiles(id,display_name) values ('${a}','甲'),('${b}','乙'),('${outsider}','外人') on conflict do nothing;
 insert into public.groups(id,owner_id,name) values ('${groupId}','${a}','Alpha round'),('${secondGroupId}','${a}','Alpha reuse');
 insert into public.group_members(group_id,user_id,role) values ('${groupId}','${a}','owner'),('${groupId}','${b}','member'),
  ('${secondGroupId}','${a}','owner'),('${secondGroupId}','${b}','member');`);
try{
 const list=(actor,group)=>call(actor,{action:'cooperation_list'},200,group);
 const start=async(goal,group)=>{
  const proposalId=randomUUID();
  const draft={action:'cooperation_propose',proposalId,title:'週末合作',summary:'核對共同目標',
   deadline:Date.now()+3*3600000,policy:{kind:'proposer_plus_one'},goal};
  await call('a',draft,200,group);
  assert.equal((await list('b',group)).find(p=>p.id===proposalId).roundId,null);
  await call('b',{action:'cooperation_respond',proposalId,operationId:randomUUID(),expectedRevision:0,decision:'accept'},200,group);
  const active=(await list('b',group)).find(p=>p.id===proposalId);
  assert.equal(active.status,'active');
  return {proposalId,roundId:active.roundId};
 };
 const setup=async (goal,group=groupId)=>{
  const round=await start(goal,group);
  const command=(actor,action,fields={},expected=200)=>call(actor,{action:`cooperation_round_${action}`,roundId:round.roundId,...fields},expected,group);
  const get=(actor,expected=200)=>command(actor,'get',{},expected);
  const input=(actor,mode,value,view)=>command(actor,'input',{operationId:randomUUID(),mode,
   expectedRevision:view.revision,privateRevision:view.mine?.privateRevision??0,...(value?{value}:{})});
  const decision=(actor,action,view)=>command(actor,action,{operationId:randomUUID(),expectedRevision:view.revision,digest:view.plan.digest});
  return {round,command,get,input,decision};
 };

 const profileHash='a'.repeat(64);
 const verificationHash='b'.repeat(64);
 const registeredGoal={kind:'resource',name:'備品',amount:2};
 async function registerPolicy(index,openOptions){
  const spec={semanticVersion:'ifwee-promise-zh-Hant-1',maxQuestions:4,questionCost:2,openOptions,minRemainingMinutes:5};
  const versionId=registryVersions[index];
  await sql(`insert into ifwee_private.cooperation_discovery_versions(id,goal_kind,version,spec,source_hash)
   values('${versionId}','resource',${9001+index},${argsJson(spec)},'${profileHash}');`);
  return versionId;
 }
 async function approvePolicy(versionId){
  await sql(`select ifwee_private.approve_cooperation_discovery(id,source_hash,content_hash,'${verificationHash}','SQL 測試身分')
   from ifwee_private.cooperation_discovery_versions where id='${versionId}'; select 'null'::jsonb as result;`);
 }
 const versionOne=await registerPolicy(0,0);
 const pendingRegistryRound=await setup(registeredGoal);
 assert.equal((await pendingRegistryRound.get('b')).discovery?.suggestedAmount,2);
 assert.equal(await sql(`select to_jsonb(has_function_privilege('service_role',
  'ifwee_private.approve_cooperation_discovery(uuid,text,text,text,text)','EXECUTE')) as result;`),false);
 await assert.rejects(sql(`select ifwee_private.approve_cooperation_discovery('${versionOne}','${'0'.repeat(64)}',
  '${'0'.repeat(64)}','${verificationHash}','SQL 測試身分');`),/INVALID_INPUT/);
 await approvePolicy(versionOne);
 await assert.rejects(sql(`update ifwee_private.cooperation_discovery_versions set version=9999 where id='${versionOne}';`),
  /TEMPLATE_IMMUTABLE/);
 assert.equal((await pendingRegistryRound.get('b')).discovery?.suggestedAmount,2);
 const paused=await setup(registeredGoal);
 assert.equal((await paused.get('b')).discovery,undefined);
 const versionTwo=await registerPolicy(1,1);
 await approvePolicy(versionTwo);
 assert.equal((await paused.get('b')).discovery,undefined);
 const running=await setup(registeredGoal);
 assert.equal((await running.get('b')).discovery?.suggestedAmount,2);
 await sql(`update ifwee_private.cooperation_discovery_approvals set revoked_at=now() where version_id='${versionTwo}';
  delete from ifwee_private.cooperation_discovery_channels where version_id='${versionTwo}';`);
 assert.equal((await running.get('b')).discovery,undefined);
 await running.get('outsider',403);
 console.log('PASS Alpha discovery registry: draft isolation, hash validation, privileged approval, pinned policy, revocation');

 const resource=await setup({kind:'resource',name:'座位',amount:6});
 await resource.get('outsider',403);
 const resourceInput={kind:'resource',intent:'accept',amount:4,reserve:1};
 const first=await resource.get('b');
 assert.deepEqual(first.discovery,{kind:'resource',suggestedAmount:6});
 await resource.input('a','private',resourceInput,await resource.get('a'));
 assert.deepEqual(await resource.get('b'),first);
 await resource.input('a','share',resourceInput,await resource.get('a'));
 assert.equal((await resource.get('b')).stage,'collecting');
 await resource.input('b','share',{...resourceInput,intent:'conditional',amount:3,reserve:0,allowQuestion:false},await resource.get('b'));
 assert.equal((await resource.get('a')).stage,'conditional');
 assert.equal((await resource.get('b')).myQuestion,null);
 await resource.input('b','share',{...resourceInput,intent:'conditional',amount:3,reserve:0,allowQuestion:true,
  questionNotBefore:Date.now()+60000},await resource.get('b'));
 assert.equal((await resource.get('b')).myQuestion,null);
 await resource.input('b','share',{...resourceInput,intent:'conditional',amount:3,reserve:0,allowQuestion:true,
  questionNotAfter:Date.now()-60000},await resource.get('b'));
 assert.equal((await resource.get('b')).myQuestion,null);
 await resource.input('b','share',{...resourceInput,intent:'conditional',amount:3,reserve:0,allowQuestion:true},await resource.get('b'));
 assert.equal((await resource.get('a')).myQuestion,null);
 assert.deepEqual((await resource.get('b')).myQuestion,{amount:3,reserve:0});
 await resource.input('b','private',{...resourceInput,amount:90,reserve:0},await resource.get('b'));
 assert.deepEqual((await resource.get('b')).myQuestion,{amount:3,reserve:0});
 const beforeDefer=await resource.get('a');
 const bView=await resource.get('b');
 const defer={operationId:randomUUID(),expectedRevision:bView.revision,privateRevision:bView.mine.privateRevision};
 await resource.command('b','defer',defer);
 assert.equal((await resource.get('b')).myQuestion,null);
 assert.deepEqual(await resource.get('a'),beforeDefer);
 assert.equal((await resource.command('b','defer',defer)).replayed,true);
 await resource.command('a','answer',{...defer,operationId:randomUUID(),answer:true,privateRevision:beforeDefer.mine.privateRevision},403);
 await resource.input('b','share',{...resourceInput,intent:'conditional',amount:3,reserve:0,allowQuestion:true},await resource.get('b'));
 const beforeAnswer=await resource.get('b');
 assert.deepEqual(beforeAnswer.myQuestion,{amount:3,reserve:0});
 const reply={operationId:randomUUID(),expectedRevision:beforeAnswer.revision,privateRevision:beforeAnswer.mine.privateRevision,answer:true};
 await resource.command('b','answer',reply);
 assert.equal((await resource.command('b','answer',reply)).replayed,true);
 await resource.command('b','answer',{...reply,answer:false},409);
 const feasible=await resource.get('a');
 assert.equal(feasible.stage,'feasible');
 assert.equal(feasible.discovery,undefined);
 assert.equal(feasible.plan.assignments.reduce((sum,line)=>sum+line.amount,0),6);
 const selection={operationId:randomUUID(),expectedRevision:feasible.revision,digest:feasible.plan.digest};
 await resource.command('a','select',selection);
 assert.equal((await resource.command('a','select',selection)).replayed,true);
 await resource.decision('a','confirm',await resource.get('a'));
 await resource.command('b','confirm',{...selection,operationId:randomUUID()},409);
 const beforeWithdraw=await resource.get('b');
 await resource.input('b','withdraw',undefined,beforeWithdraw);
 await resource.command('b','confirm',{operationId:randomUUID(),expectedRevision:beforeWithdraw.revision,digest:feasible.plan.digest},409);
 assert.equal((await resource.get('a')).plan,null);
 await resource.input('b','share',{...resourceInput,amount:3,reserve:0},await resource.get('b'));
 await resource.decision('a','select',await resource.get('a'));
 await resource.decision('a','confirm',await resource.get('a'));
 assert.equal((await resource.get('b')).stage,'confirming');
 await resource.decision('b','confirm',await resource.get('b'));
 assert.equal((await resource.get('b')).stage,'committed');
 await resource.decision('a','fulfill',await resource.get('a'));
 const last=await resource.get('b');
 const fulfillment={operationId:randomUUID(),expectedRevision:last.revision,digest:last.plan.digest};
 await resource.command('b','fulfill',fulfillment);
 assert.equal((await resource.command('b','fulfill',fulfillment)).replayed,true);
 assert.equal((await resource.get('a')).stage,'completed');
 assert.equal((await list('a')).find(p=>p.id===resource.round.proposalId).status,'completed');
 console.log('PASS Alpha resource round: private input, share, multi-step calculation, versioned consent, revoke, fulfillment, history');

 const alternate=await setup({kind:'resource',name:'用品',amount:1});
 const questionOptIn={kind:'resource',intent:'conditional',amount:1,reserve:0,allowQuestion:true};
 await alternate.input('a','share',questionOptIn,await alternate.get('a'));
 await alternate.input('b','share',questionOptIn,await alternate.get('b'));
 const firstActor=(await alternate.get('a')).myQuestion?'a':'b';
 const otherActor=firstActor==='a'?'b':'a';
 const asked=await alternate.get(firstActor);
 assert.ok(asked.myQuestion);
 const waiting=await alternate.get(otherActor);
 assert.equal(waiting.myQuestion,null);
 await alternate.command(firstActor,'defer',{operationId:randomUUID(),expectedRevision:asked.revision,
  privateRevision:asked.mine.privateRevision});
 const fallback=await alternate.get(otherActor);
 assert.ok(fallback.myQuestion);
 assert.deepEqual({...fallback,myQuestion:null},waiting);
 assert.equal((await alternate.get(firstActor)).myQuestion,null);
 await alternate.command(otherActor,'answer',{operationId:randomUUID(),expectedRevision:fallback.revision,
  privateRevision:fallback.mine.privateRevision,answer:false});
 assert.equal((await alternate.get('a')).plan,null);
 console.log('PASS Alpha inquiry availability and private deferral: eligible alternative, no assumed resource or group revision');

 const promises=await setup({kind:'composition',items:[
  {label:'器材',count:1,equivalentTo:null},{label:'耗材',count:0,equivalentTo:null}],tasks:[]});
 const part=item=>({item,count:1,reserve:0,divisible:false,acceptEquivalent:false});
 const provide=item=>({kind:'composition',supplies:[part(item)],needs:[],time:null});
 const provisional={...provide(0),condition:{version:'ifwee-promise-zh-Hant-1',alternatives:[[{item:1,count:1}]]}};
 const zero=await promises.get('a');
 assert.deepEqual(zero.discovery.options,[{item:0,count:1}]);
 await promises.input('b','private',provisional,await promises.get('b'));
 assert.deepEqual(await promises.get('a'),zero);
 await promises.input('b','share',provisional,await promises.get('b'));
 const missing=await promises.get('a');
 assert.equal(missing.plan,null);
 assert.deepEqual(missing.discovery.options,[{item:1,count:1}]);
 await promises.input('a','share',provide(1),missing);
 const mixedPlan=await promises.get('b');
 assert.equal(mixedPlan.stage,'feasible');
 assert.deepEqual(new Set(mixedPlan.plan.steps.map(step=>step.item)),new Set(['器材','耗材']));
 assert.equal(mixedPlan.discovery,undefined);
 await promises.decision('b','select',mixedPlan);
 await promises.decision('b','confirm',await promises.get('b'));
 await promises.decision('a','confirm',await promises.get('a'));
 await promises.decision('b','fulfill',await promises.get('b'));
 await promises.decision('a','fulfill',await promises.get('a'));
 assert.equal((await promises.get('b')).stage,'completed');
 console.log('PASS Alpha conditional discovery: no facts, private input, complementary repair, stopped exploration, commitments and completion');

 // Voluntary complementary supply from the demand side, without changing
 // the existing demand or exposing a private draft.
 const reverse=await setup({kind:'composition',items:[
  {label:'轉接頭',count:0,equivalentTo:null},{label:'延長線',count:0,equivalentTo:null}],tasks:[]});
 const needOnly={kind:'composition',supplies:[],needs:[{item:0,count:1,acceptReplacement:false}],time:null};
 const complement={...provide(0),needs:[{item:1,count:1,acceptReplacement:false}]};
 await reverse.input('a','share',needOnly,await reverse.get('a'));
 await reverse.input('b','share',complement,await reverse.get('b'));
 const invite=await reverse.get('a');
 assert.equal(invite.plan,null);
 assert.deepEqual(invite.discovery?.options,[{item:1,count:1}]);
 assert.equal((await reverse.get('b')).discovery,undefined);
 const otherBefore=await reverse.get('b');
 const extended={...needOnly,supplies:[part(1)]};
 await reverse.input('a','private',extended,invite);
 assert.deepEqual(await reverse.get('b'),otherBefore);
 assert.equal((await reverse.get('a')).plan,null);
 await reverse.input('a','share',extended,await reverse.get('a'));
 const repaired=await reverse.get('b');
 assert.equal(repaired.stage,'feasible');
 assert.deepEqual(new Set(repaired.plan.steps.map(step=>step.item)),new Set(['轉接頭','延長線']));
 assert.equal((await reverse.get('a')).discovery,undefined);
 console.log('PASS Alpha reverse discovery: preserved demand, private noninterference, explicit shared supply, stop after witness');

 const candidateBytes=readFileSync(new URL('../batches/alpha12-free-pickup-knowledge.raw.json',import.meta.url));
 const {spec:knowledge}=JSON.parse(candidateBytes);
 const knowledgeId=registryVersions[2];
 const pickupGoal={kind:'composition',items:[{label:'車站接送',count:0,equivalentTo:null,service:'free-pickup'}],tasks:[]};
 const preApproval=await setup(pickupGoal);
 await sql(`insert into ifwee_private.cooperation_discovery_versions(id,goal_kind,version,spec,source_hash)
  values('${knowledgeId}','composition',9001,${argsJson(knowledge)},'${createHash('sha256').update(candidateBytes).digest('hex')}');`);
 assert.equal((await preApproval.get('a')).promiseKnowledge,undefined);
 await approvePolicy(knowledgeId);
 assert.equal((await preApproval.get('a')).promiseKnowledge,undefined);
 for(const group of [groupId,secondGroupId]){
  const pickup=await setup(pickupGoal,group);
  const mine=await pickup.get('a');
  assert.deepEqual(mine.promiseKnowledge,{semantic:knowledge.bundle.semantic,interaction:knowledge.bundle.interaction});
  const parsed=compilePromise('若有同伴免費載我一程，我就參加',mine.goal.items,mine.promiseKnowledge.semantic);
  assert.equal(parsed.status,'understood');
  const participation={kind:'composition',supplies:[],needs:[],time:null,
   condition:{version:parsed.spec.semanticVersion,participation:true,alternatives:[[{item:0,count:1}]]}};
  await pickup.input('a','share',participation,mine);
  const invitation=await pickup.get('b');
  assert.deepEqual(invitation.discovery?.options,[{item:0,count:1}]);
  assert.equal(invitation.plan,null);
  await pickup.input('b','share',provide(0),invitation);
  const witness=await pickup.get('a');
  assert.deepEqual(witness.plan.steps,[{kind:'transfer',from:b,to:a,item:'車站接送',amount:1}]);
  await pickup.decision('a','select',witness);
  await pickup.decision('a','confirm',await pickup.get('a'));
  assert.equal((await pickup.get('b')).stage,'confirming');
  await pickup.decision('b','confirm',await pickup.get('b'));
  assert.equal((await pickup.get('a')).stage,'committed');
  await call('a',{action:'cooperation_round_get',roundId:pickup.round.roundId},403,group===groupId?secondGroupId:groupId);
 }
 await sql(`update ifwee_private.cooperation_discovery_approvals set revoked_at=now() where version_id='${knowledgeId}';`);
 assert.equal((await setup(pickupGoal).then(round=>round.get('a'))).promiseKnowledge,undefined);
 console.log('PASS Alpha approved knowledge: cross-group reuse, hard free pickup, same-version confirmation, revocation');

 const activity=await setup({kind:'activity',totalCost:101,minParticipants:2,maxParticipants:2});
 await activity.input('a','share',{kind:'activity',intent:'conditional',maxCost:51,minParticipants:2,requiredMemberId:b},await activity.get('a'));
 await activity.input('b','share',{kind:'activity',intent:'accept'},await activity.get('b'));
 const actual=await activity.get('a');
 assert.equal(actual.stage,'feasible');
 assert.deepEqual(actual.plan.assignments,[{actor:a,amount:51},{actor:b,amount:50}]);
 await activity.decision('a','select',actual);
 await activity.decision('a','confirm',await activity.get('a'));
 await activity.decision('b','confirm',await activity.get('b'));
 await activity.decision('a','fulfill',await activity.get('a'));
 await activity.decision('b','fulfill',await activity.get('b'));
 assert.equal((await activity.get('a')).stage,'completed');
 console.log('PASS Alpha activity round: same endpoint and persistence, exact integer shares and required participant');

 const minute=Math.ceil(Date.now()/60000);
 const meeting=await setup({kind:'meeting',start:minute+15,end:minute+120,duration:30});
 await meeting.input('a','share',{kind:'meeting',intent:'accept',start:minute+30,end:minute+100},await meeting.get('a'));
 assert.equal((await meeting.get('a')).stage,'collecting');
 await meeting.input('b','share',{kind:'meeting',intent:'accept',start:minute+45,end:minute+90},await meeting.get('b'));
 const schedule=await meeting.get('a');
 assert.equal(schedule.stage,'feasible');
 assert.deepEqual(schedule.plan.scheduled,{start:minute+45,end:minute+75});
 assert.deepEqual(schedule.plan.participants,[a,b]);
 await meeting.decision('b','select',schedule);
 await meeting.decision('a','confirm',await meeting.get('a'));
 await meeting.decision('b','confirm',await meeting.get('b'));
 const committed=await meeting.get('b');
 assert.equal(committed.canFulfill,false);
 await meeting.command('a','fulfill',{operationId:randomUUID(),expectedRevision:committed.revision,digest:committed.plan.digest},403);
 console.log('PASS Alpha meeting round: common time, all participants and transaction rejects premature completion');

 const taskRound=await setup({kind:'composition',items:[],tasks:[
  {label:'會前測試設備',start:minute+15,end:minute+30,duration:5},
 ]});
 const taskQuestion=await taskRound.get('b');
 assert.deepEqual(taskQuestion.discovery,{kind:'composition',options:[],tasks:[0]});
 assert.equal(taskQuestion.plan,null);
 await taskRound.input('b','share',{kind:'composition',supplies:[],needs:[],time:{start:minute+15,end:minute+25,skills:[0]}},taskQuestion);
 assert.equal((await taskRound.get('b')).stage,'feasible');
 assert.equal((await taskRound.get('a')).discovery,undefined);
 console.log('PASS Alpha task discovery: counterfactual option, explicit skills and time, stop after witness');

 const bundle=await setup({kind:'composition',items:[
  {label:'座位',count:2,equivalentTo:null},{label:'備用相機',count:0,equivalentTo:2},{label:'指定相機',count:1,equivalentTo:null},
 ],tasks:[{label:'先做場地準備',start:minute+15,end:minute+20,duration:5}]});
 await bundle.input('a','share',{kind:'composition',supplies:[
  {item:0,count:2,reserve:0,divisible:true,acceptEquivalent:false},
 ],needs:[],time:{start:minute+15,end:minute+20,skills:[0]}},await bundle.get('a'));
 assert.equal((await bundle.get('a')).stage,'collecting');
 const spare={item:1,count:1,reserve:0,divisible:true,acceptEquivalent:false};
 await bundle.input('b','share',{kind:'composition',supplies:[spare],needs:[],time:null},await bundle.get('b'));
 assert.equal((await bundle.get('a')).stage,'bounded-infeasible');
 await bundle.input('b','share',{kind:'composition',supplies:[{...spare,acceptEquivalent:true}],needs:[],time:null},await bundle.get('b'));
 const mixed=await bundle.get('a');
 assert.equal(mixed.stage,'feasible');
 assert.deepEqual(new Set(mixed.plan.steps.map(step=>step.kind)),new Set(['transfer','substitute','delegate']));
 assert.ok(mixed.plan.steps.some(step=>step.kind==='substitute'&&step.replacementFor==='指定相機'));
 await bundle.decision('b','select',mixed);
 await bundle.decision('a','confirm',await bundle.get('a'));
 await bundle.decision('b','confirm',await bundle.get('b'));
 assert.equal((await bundle.get('b')).stage,'committed');
 console.log('PASS Alpha composition round: three capabilities, explicit authorization, typed witness and same-version confirmations');

 await sql(`insert into public.group_members(group_id,user_id,role) values ('${groupId}','${outsider}','member');`);
 const exchange=await setup({kind:'composition',items:['相機','外套','平板'].map(label=>({label,count:0,equivalentTo:null})),tasks:[]});
 for(const [index,actor] of ['a','b','outsider'].entries()){
  await exchange.input(actor,'share',{kind:'composition',supplies:[
   {item:index,count:1,reserve:0,divisible:false,acceptEquivalent:false},
  ],needs:[{item:(index+2)%3,count:1,acceptReplacement:false}],time:null},await exchange.get(actor));
 }
 const exchangeView=await exchange.get('a');
 assert.equal(exchangeView.stage,'feasible');
 assert.deepEqual(exchangeView.plan.participants,[a,b,outsider]);
 assert.equal(exchangeView.plan.steps.length,3);
 await exchange.decision('a','select',exchangeView);
 const concurrent=await exchange.get('a');
 const competing=await Promise.allSettled(['a','b'].map(actor=>exchange.decision(actor,'confirm',concurrent)));
 assert.equal(competing.filter(result=>result.status==='fulfilled').length,1);
 assert.match(String(competing.find(result=>result.status==='rejected')?.reason),/REVISION_CONFLICT/);
 const retry=competing[0].status==='fulfilled'?'b':'a';
 await exchange.decision(retry,'confirm',await exchange.get(retry));
 assert.equal((await exchange.get('b')).stage,'confirming');
 await exchange.decision('outsider','confirm',await exchange.get('outsider'));
 assert.equal((await exchange.get('a')).stage,'committed');
 console.log('PASS Alpha exchange: three-party cycle synthesized from inputs and committed only after every affected actor confirms');
}finally{
 await sql(`delete from public.groups where id in ('${groupId}','${secondGroupId}');
  delete from ifwee_private.cooperation_discovery_channels where version_id in ('${registryVersions.join("','")}');
  delete from ifwee_private.cooperation_discovery_approvals where version_id in ('${registryVersions.join("','")}');
  delete from ifwee_private.cooperation_discovery_versions where id in ('${registryVersions.join("','")}');`);
}
