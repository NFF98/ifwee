// 真正的權威 HTTP handler 與 PostgreSQL，Auth 身分由隔離測試提供。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {handleRuntimeRequest} from '../packages/social-function-runtime/server.ts';

const [container]=process.argv.slice(2);
const i=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=i(1),b=i(2),outsider=i(3),groupId=randomUUID();
const argsJson=value=>`convert_from(decode('${Buffer.from(JSON.stringify(value)).toString('base64')}','base64'),'UTF8')::jsonb`;
const localModule=process.env.IFWEE_ALPHA_TEST_PG_MODULE;

async function sql(query){
 try{
  if(localModule){
   const {default:{Client}}=await import(localModule);
   const client=new Client({host:'127.0.0.1',port:54921,database:'ifwee_alpha',user:'postgres'});
   await client.connect();
   try{
    const response=await client.query(query);
    const last=Array.isArray(response)?response.at(-1):response;
    return last.rows?.[0]?.result??null;
   }finally{await client.end();}
  }
  if(!container)throw Error('PostgreSQL container ID required');
  const result=execFileSync('docker',['exec','-i',container,'psql','-X','-Atq','-v','ON_ERROR_STOP=1','-U','postgres','-d','ifwee_test'],
   {input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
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
async function call(actor,body,expected=200){
 const response=await handleRuntimeRequest(new Request('https://example.test/runtime',{
  method:'POST',headers:{Authorization:`Bearer ${actor}`},body:JSON.stringify({groupId,...body}),
 }),deps);
 const result=await response.json();
 assert.equal(response.status,expected,JSON.stringify(result));
 return expected===200?result.data:result;
}

await sql(`insert into public.profiles(id,display_name) values ('${a}','甲'),('${b}','乙'),('${outsider}','外人') on conflict do nothing;
 insert into public.groups(id,owner_id,name) values ('${groupId}','${a}','Alpha round');
 insert into public.group_members(group_id,user_id,role) values ('${groupId}','${a}','owner'),('${groupId}','${b}','member');`);
try{
 const list=actor=>call(actor,{action:'cooperation_list'});
 const start=async(goal)=>{
  const proposalId=randomUUID();
  const draft={action:'cooperation_propose',proposalId,title:'週末合作',summary:'核對共同目標',
   deadline:Date.now()+3600000,policy:{kind:'proposer_plus_one'},goal};
  await call('a',draft);
  assert.equal((await list('b')).find(p=>p.id===proposalId).roundId,null);
  await call('b',{action:'cooperation_respond',proposalId,operationId:randomUUID(),expectedRevision:0,decision:'accept'});
  const active=(await list('b')).find(p=>p.id===proposalId);
  assert.equal(active.status,'active');
  return {proposalId,roundId:active.roundId};
 };
 const setup=async goal=>{
  const round=await start(goal);
  const command=(actor,action,fields={},expected=200)=>call(actor,{action:`cooperation_round_${action}`,roundId:round.roundId,...fields},expected);
  const get=(actor,expected=200)=>command(actor,'get',{},expected);
  const input=(actor,mode,value,view)=>command(actor,'input',{operationId:randomUUID(),mode,
   expectedRevision:view.revision,privateRevision:view.mine?.privateRevision??0,...(value?{value}:{})});
  const decision=(actor,action,view)=>command(actor,action,{operationId:randomUUID(),expectedRevision:view.revision,digest:view.plan.digest});
  return {round,command,get,input,decision};
 };

 const resource=await setup({kind:'resource',name:'座位',amount:6});
 await resource.get('outsider',403);
 const resourceInput={kind:'resource',intent:'accept',amount:4,reserve:1};
 const first=await resource.get('b');
 await resource.input('a','private',resourceInput,await resource.get('a'));
 assert.deepEqual(await resource.get('b'),first);
 await resource.input('a','share',resourceInput,await resource.get('a'));
 assert.equal((await resource.get('b')).stage,'collecting');
 await resource.input('b','share',{...resourceInput,amount:3,reserve:0},await resource.get('b'));
 const feasible=await resource.get('a');
 assert.equal(feasible.stage,'feasible');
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
}finally{
 await sql(`delete from public.groups where id='${groupId}';`);
}
