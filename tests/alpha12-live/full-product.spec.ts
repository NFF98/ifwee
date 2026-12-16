import {expect,test,type Browser,type TestInfo,type Page} from '@playwright/test';
import {alphaApi,alphaUrl,loadAccounts,alpha14Live} from './accounts';
import {action,activity,composition,cost,edit,jst,mix,noPlan,openRound,plan,resource,seats,startRound,time,tomorrow} from './flows';
import {Blocked,button,Live,list,refresh,round,sendChat,snapshot,type User} from './session';
import {randomUUID} from 'node:crypto';

const tiers=alpha14Live?[2,3,5,8,12,20,30]:[2,3,5,8,12,20,30,50,100];
const trials=Number(process.env.IFWEE_FULL_TRIALS??1);
const tier=Number(process.env.IFWEE_FULL_TIER??0);
if(![1,30].includes(trials)||!(tier===0||tiers.includes(tier)))throw Error('Invalid acceptance scope');
const onlyCapacity=process.env.IFWEE_FULL_CAPACITY_ONLY==='1';
const modulesOnly=process.env.IFWEE_ALPHA14_MODULES_ONLY==='1';
function pending(info:TestInfo,reason:string,kind='BLOCKED'){
 info.annotations.push({type:kind,description:reason});test.skip(true,reason);
}
class OccupiedFriendPair extends Error {}
async function group(browser:Browser,info:TestInfo,n:number,run:(live:Live)=>Promise<void>,members=n,offset=0,recordOwner=true){
 let access;
 try{access=loadAccounts();}catch{pending(info,'Private test account file unavailable');return;}
 if(!access.rotated||access.accounts.length<n+offset){pending(info,'Not enough approved test identities');return;}
 const live=new Live(browser,info,access.accounts.slice(offset,offset+n));
 let failure:unknown;
 try{await live.start(n,{members,recordOwner});await run(live);}
 catch(e){failure=e;}
 finally{try{await live.finish();}catch(e){if(failure instanceof OccupiedFriendPair)failure=e;else failure??=e;}}
 if(failure instanceof OccupiedFriendPair)throw failure;
 if(failure instanceof Blocked){pending(info,live.sanitize(failure.message));return;}
 if(failure)throw Error(live.sanitize((failure as Error).message));
}
// Only a pre-mutation occupied QA fixture may select another approved pair.
// Product assertion, timeout, service or cleanup failures are never retried.
async function friendGroup(browser:Browser,info:TestInfo,n:number,run:(live:Live)=>Promise<void>,members:number,preferred:number){
 let access;
 try{access=loadAccounts();}catch{pending(info,'Private test account file unavailable');return;}
 if(!access.rotated){pending(info,'Unapproved QA credentials');return;}
 const others=Array.from({length:Math.max(0,access.accounts.length-20-n+1)},(_,i)=>i+20)
  .filter(i=>![20,23,27,preferred].includes(i));
 // Rotate fallback order across runs; never alter or delete an existing relationship.
 const shift=others.length?parseInt(randomUUID().slice(0,8),16)%others.length:0;
 const offsets=[preferred,...others.slice(shift),...others.slice(0,shift)].filter(i=>i+n<=access.accounts.length).slice(0,4);
 for(const offset of offsets){
  try{await group(browser,info,n,run,members,offset);return;}
  catch(error){if(!(error instanceof OccupiedFriendPair))throw error;}
 }
 pending(info,'QA_PAIR_OCCUPIED: approved fresh relationship fixture exhausted; no product assertion waived.');
}
async function verifyAll(live:Live,title:string,n:number){
 const first=await snapshot(live.a,title);
 const actors=live.users.map(u=>live.actor(u)).sort();
 expect(first.members.map(m=>m.id).sort()).toEqual(actors);
 for(const u of live.users){
  const v=await snapshot(u,title);
  expect(v.members.map(m=>m.id).sort()).toEqual(actors);
  expect(v.mine?.shared,'Each distinct actor shared their own input').toBe(true);
  expect(v.revision).toBe(first.revision);
  expect(v.plan?.digest).toBe(first.plan?.digest);
  expect(v.stage).toBe(first.stage);
 }
 live.measure('all distinct shared inputs and synchronized views',{members:n,shared:n,verified:n});
 return first;
}
async function verifyCommit(live:Live,title:string){
 const witness=await plan(live.a,title);
 expect(new Set(witness.participants).size).toBe(witness.participants.length);
 expect(witness.participants.length).toBe(live.users.length);
 const people=live.users.filter(u=>witness.participants.includes(live.actor(u)));
 await action(live.a,title,'select');
 for(const [i,u] of people.entries()){
  await action(u,title,'confirm');
  const v=await snapshot(live.a,title);
  expect(v.confirmedCount).toBe(i+1);
  expect(v.stage).toBe(i===people.length-1?'committed':'confirming');
  expect(v.plan?.digest).toBe(witness.digest);
 }
 for(const [i,u] of people.entries()){
  await action(u,title,'fulfill');
  // Last report can move the card into history; verify history separately below.
  if(i<people.length-1){
   const v=await snapshot(live.a,title);
   expect(v.stage).toBe('committed');expect(v.fulfilledCount).toBe(i+1);
  }
 }
 for(const u of live.users){
  await refresh(u);
  await button(u.page,/^合作紀錄/).click();
  await expect(u.page.getByRole('article').filter({has:u.page.getByRole('heading',{name:title,exact:true})})).toContainText('合作已完成');
  await button(u.page.getByRole('article').filter({has:u.page.getByRole('heading',{name:title,exact:true})}),'查看完成紀錄').click();
  const v=await snapshot(u,title);
  expect(v.stage).toBe('completed');expect(v.fulfilledCount).toBe(people.length);
  expect(v.plan?.digest).toBe(witness.digest);
 }
 live.measure('same-version digital commitments and self-reported fulfillment',{participants:people.length,confirmed:people.length,fulfilled:people.length});
}
async function allChat(live:Live){
 const n=live.users.length,stamp=randomUUID().slice(0,8),texts=live.users.map((_,i)=>'QA-'+stamp+'-'+String(i+1).padStart(3,'0')+' 群體訊息');
 for(const u of live.users)await expect(u.page.getByText('即時已連線',{exact:true})).toBeVisible();
 const timings:number[]=[];
 for(let i=0;i<n;i++){
  const u=live.users[i],receiver=live.users[(i+1)%n];
  await u.page.getByRole('textbox',{name:'訊息',exact:true}).fill(texts[i]);
  const started=performance.now();
  await button(u.page,'送出').click();
  await expect(receiver.page.getByRole('list',{name:'聊天訊息'}).getByText(texts[i],{exact:true})).toBeVisible();
  timings.push(Math.round(performance.now()-started));
  await expect(u.page.getByRole('list',{name:'聊天訊息'}).getByText(texts[i],{exact:true})).toBeVisible();
 }
 for(const u of live.users){
  const list=u.page.getByRole('list',{name:'聊天訊息'}).locator('li > p');
  await expect(list).toHaveText(texts);
 }
 const sorted=[...timings].sort((a,b)=>a-b);
 const p95=sorted[Math.ceil(n*.95)-1];
 live.measure('all member sends and all receiver ordered histories',{participants:n,sent:n,receivers:n,latencySamples:n,p95UiSendMs:p95});
 return p95;
}
for(const n of tiers.filter(n=>!modulesOnly&&(!tier||tier===n)))for(let t=0;t<trials;t++){
 const family=t%6;
 const label=['資源互補與保留','資源不足及補足','不等額預算上限','全員共同時窗','多人循環交換','條件供給與主動詢問'][family];
 test('Q06-'+String(n).padStart(3,'0')+'-'+String(t+1).padStart(2,'0')+' '+label,async({browser},info)=>{
  test.setTimeout(45*60_000);
  await group(browser,info,n,async live=>{
   const networkStart=live.marks();
   const chatP95=await allChat(live);
   const title='群體驗收 '+n+' '+(t+1);
   const repeat=Math.floor(t/6);
   const caps=live.users.map((_,i)=>1+((i+1)*(t+3)+repeat)%7);
   const sum=caps.reduce((a,b)=>a+b,0);
   if(family===0||family===1){
    const target=sum+(family===1?1:0);
    await startRound(live,seats(target,'器材'),title,'owner_only');
    for(const [i,u] of live.users.entries())await resource(u,title,caps[i]+1,1);
    if(family===1){
     await noPlan(live.a,title);
     await verifyAll(live,title,n);
     caps[0]++;
     await resource(live.a,title,caps[0]+1,1);
    }
    const p=await plan(live.a,title);
    expect(p.assignments.length).toBe(n);
    for(const [i,u] of live.users.entries())expect(p.assignments.find(x=>x.actor===live.actor(u))?.amount).toBe(caps[i]);
    expect(p.assignments.reduce((a,b)=>a+b.amount,0)).toBe(target);
   }else if(family===2){
    const bounds=caps.map(x=>100*x);
    await startRound(live,{kind:'activity',min:n,max:n,cost:bounds.reduce((a,b)=>a+b,0),unequal:true},title,'owner_only');
    for(const [i,u] of live.users.entries())await cost(u,title,bounds[i]);
    const p=await plan(live.a,title);
    expect(p.assignments.length).toBe(n);
    for(const [i,u] of live.users.entries())expect(p.assignments.find(x=>x.actor===live.actor(u))?.amount).toBe(bounds[i]);
   }else if(family===3){
    const hours=live.users.map((_,i)=>i%2===0?['10:00','12:00']:['11:00','13:00']);
    const duration=15+repeat*5;
    await startRound(live,{kind:'meeting',start:tomorrow('10:00'),end:tomorrow('13:00'),duration},title,'owner_only');
    for(const [i,u] of live.users.entries())await time(u,title,tomorrow(hours[i][0]),tomorrow(hours[i][1]));
    const p=await plan(live.a,title);
    expect(p.scheduled).toBeDefined();
    expect(p.scheduled!.start).toBeGreaterThanOrEqual(jst('11:00'));
    expect(p.scheduled!.end).toBeLessThanOrEqual(jst('12:00'));
    expect(p.scheduled!.end-p.scheduled!.start).toBe(duration);
   }else if(family===4){
    const left=Math.floor(n/2),right=n-left;
    const units=1+repeat;
    const data=live.users.map((_,i)=>({s:i<left?'書':'球',d:i<left?'球':'書',count:units*(i===0?1+right-left:1)}));
    await startRound(live,mix([['書',0],['球',0]]),title,'owner_only');
    for(const [i,u] of live.users.entries())await composition(u,title,{supplies:{[data[i].s]:{count:data[i].count,divisible:true}},needs:{[data[i].d]:data[i].count}});
    const p=await plan(live.a,title),steps=p.steps??[];
    const transfers=steps.filter(x=>x.kind==='transfer');
    for(const [i,u] of live.users.entries()){
     const id=live.actor(u),d=data[i];
     expect(transfers.filter(x=>x.from===id&&x.item===d.s&&x.to!==id).reduce((a,b)=>a+b.amount,0)).toBe(d.count);
     expect(transfers.filter(x=>x.to===id&&x.item===d.d&&x.from!==id).reduce((a,b)=>a+b.amount,0)).toBe(d.count);
    }
    expect(transfers.every(x=>x.from!==x.to&&x.amount>0)).toBe(true);
   }else{
    // Every contributor is essential; only the last actor is unknown and has authorized a question.
    await startRound(live,seats(sum,'補給'),title,'owner_only');
    const unknownIndex=(n-1+repeat)%n;
    for(const [i,u] of live.users.entries())await resource(u,title,caps[i],0,i===unknownIndex?'conditional':'share');
    const last=live.users[unknownIndex];
    await noPlan(live.a,title);
    const view=await snapshot(last,title);
    expect(view.myQuestion).not.toBeNull();
    for(const u of live.users.filter(u=>u!==last))expect((await snapshot(u,title)).myQuestion).toBeNull();
    // Resource inquiry exact button is asserted independently of any engine internals.
    const scope=round(last,title);
    await refresh(last);
    const answer=scope.getByRole('button',{name:'我可以提供 '+caps[unknownIndex]+' 份',exact:true});
    if(await answer.count()!==1)throw Error('Authorized resource inquiry affirmative action not uniquely available');
    await answer.click();
    await expect.poll(async()=> (await snapshot(live.a,title)).stage).toBe('feasible');
    const p=await plan(live.a,title);
    for(const [i,u] of live.users.entries())expect(p.assignments.find(x=>x.actor===live.actor(u))?.amount).toBe(caps[i]);
   }
   await verifyAll(live,title,n);
   await verifyCommit(live,title);
   live.measure('full APP network request counts',live.networkCounts(networkStart));
   if(n>=30)expect(chatP95,'UI send-to-recipient P95; investigate environment vs product if missed').toBeLessThanOrEqual(2000);
  });
 });
}

async function localSession(user:User){
 const state=await user.context.storageState();
 const token=state.origins.flatMap(o=>o.localStorage).find(x=>/^sb-.+-auth-token$/.test(x.name));
 if(!token)throw Error('Real browser session unavailable');
 const auth=JSON.parse(token.value);
 if(typeof auth.access_token!=='string')throw Error('Real session token unavailable');
 return auth.access_token as string;
}
let observedUplChat=false;
async function alphaKey(owner:User){
 const [r]=await Promise.all([owner.page.waitForResponse(r=>[alphaApi+'/rest/v1/rpc/ifwee_list_messages',alphaApi+'/rest/v1/rpc/ifwee_upl_chat_list_v2'].includes(r.url())&&r.ok()),refresh(owner)]);
 observedUplChat=r.url().endsWith('/ifwee_upl_chat_list_v2');
 const key=(await r.request().allHeaders()).apikey;
 if(!key)throw Error('Public API key unavailable from actual APP request');
 return key;
}
async function api(user:User,key:string,path:string,body?:Record<string,unknown>){
 const u=new URL(path,alphaApi);
 if(u.origin!==alphaApi)throw Error('Alpha-only request required');
 const token=await localSession(user);
 // Use the authenticated APP browser's network path, not a second Node transport.
 // Credentials stay in memory; only return response status and parsed body to assertions.
 let result:{status:number;ok:boolean;data:unknown};
 try{
  result=await user.page.evaluate(async ({url,key,token,body,upl})=>{
   const response=await fetch(url,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(20000),headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',...(upl?{'X-IFWEE-UPL':'2'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   return {status:response.status,ok:response.ok,data:await response.json().catch(()=>null)};
  },{url:u.href,key,token,body,upl:observedUplChat&&u.pathname==='/functions/v1/ifwee-runtime'});
 }catch{throw new Blocked('Authenticated browser API request did not return an observable response; transport/CORS/service diagnosis required.');}
 if(result.status===429||result.status>=500)throw new Blocked('Authenticated browser API returned HTTP '+result.status+'; service or quota investigation required.');
 // Negative legacy-path assertions alone are vacuous after cutover. For the
 // existing unauthorized probes, additionally assert the real v2 contract.
 if(observedUplChat&&body&&[401,403].includes(result.status)){
  const actor=(await user.context.storageState()).origins.flatMap(o=>o.localStorage).find(x=>/^sb-.+-auth-token$/.test(x.name));
  const id=actor?JSON.parse(actor.value).user?.id:undefined;
  if(typeof id!=='string')throw Error('Authenticated actor unavailable for UPL negative probe');
  const replacements:Record<string,string>={'/rest/v1/rpc/ifwee_list_messages':'/rest/v1/rpc/ifwee_upl_chat_list_v2','/rest/v1/rpc/ifwee_send_message':'/rest/v1/rpc/ifwee_upl_chat_send_v2','/rest/v1/rpc/ifwee_search_messages':'/rest/v1/rpc/ifwee_upl_chat_search'};
  const v2=replacements[path];
  if(v2){const extra=await api(user,key,v2,{...body,p_actor:id,...(path.endsWith('ifwee_search_messages')?{}:{p_trace:randomUUID()})});expect([401,403]).toContain(extra.status);expect(extra.ok).toBe(false);}
 }
 return {status:result.status,ok:result.ok,json:async()=>result.data};
}
async function groupId(live:Live,key:string){
 const path='/rest/v1/groups?select=id&name='+encodeURIComponent('eq.'+live.group);
 const r=await api(live.a,key,path);expect(r.status).toBe(200);
 const rows=await r.json() as {id:string}[];expect(rows.length).toBe(1);return rows[0].id;
}
async function otherDevice(browser:Browser,live:Live,run:(page:Page)=>Promise<void>,suppressRealtime=false){
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.href.startsWith(alphaUrl)||u.origin===alphaApi?r.continue():r.abort();});
  await context.routeWebSocket(u=>suppressRealtime||u.origin!==alphaApi.replace('https:','wss:'),s=>s.close());
  const page=await context.newPage();await page.goto(alphaUrl);
  await page.locator('#email').waitFor();
  await page.evaluate(({email,password})=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!;for(const [id,v] of [['email',email],['password',password]]){const input=document.getElementById(id) as HTMLInputElement;set.call(input,v);input.dispatchEvent(new Event('input',{bubbles:true}));}},{email:live.a.account.email,password:live.a.account.password});
  const [response]=await Promise.all([page.waitForResponse(r=>r.url().startsWith(alphaApi+'/auth/v1/token?grant_type=password')),button(page,'登入').click()]);
  expect(response.ok()).toBe(true);
  expect((await response.json()).user.id===live.actor(live.a)).toBe(true);
  await expect(page.getByRole('heading',{name:'我的群組'})).toBeVisible();
  await page.locator('.groups .group-row').filter({hasText:live.group}).click();
  await expect(page.getByRole('heading',{name:live.group,exact:true})).toBeVisible();
  await run(page);
 }finally{await context.close();}
}

if(!onlyCapacity){
 test('FP-A01 真實帳號登入',async({browser},info)=>{await group(browser,info,2,async live=>{expect(live.actor(live.a)).not.toBe(live.actor(live.b));});});
 test('FP-A02 錯誤密碼拒絕',async({browser},info)=>{
  const a=loadAccounts();if(!a.rotated)return pending(info,'Unapproved credentials');
  const context=await browser.newContext({serviceWorkers:'block'});
  try{
   await context.route('**/*',r=>{const u=new URL(r.request().url());return u.href.startsWith(alphaUrl)||u.origin===alphaApi?r.continue():r.abort();});
   const page=await context.newPage();await page.goto(alphaUrl);
   await page.locator('#email').waitFor();
   await page.evaluate(({email,password})=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!;for(const [id,v] of [['email',email],['password',password]]){const input=document.getElementById(id) as HTMLInputElement;set.call(input,v);input.dispatchEvent(new Event('input',{bubbles:true}));}},{email:a.accounts[0].email,password:'Wrong!'+randomUUID()});
   const [response]=await Promise.all([page.waitForResponse(r=>r.url().startsWith(alphaApi+'/auth/v1/token?grant_type=password')),button(page,'登入').click()]);
   expect(response.status()).toBe(400);await expect(page.getByRole('heading',{name:'歡迎回來'})).toBeVisible();
  }finally{await context.close();}
 });
 test('FP-A03 登出後重新登入',async({browser},info)=>{await group(browser,info,2,async live=>{const id=live.actor(live.a),g=live.group;const u=await live.relogin(live.a,g);expect(live.actor(u)).toBe(id);});});
 test('FP-M01 群組文字與 Unicode',async({browser},info)=>{await group(browser,info,2,async live=>{await sendChat(live.a,live.b,'中文／日本語／emoji 🧪');});});
 test('FP-M02 空白訊息不得提交',async({browser},info)=>{await group(browser,info,2,async live=>{await live.a.page.getByRole('textbox',{name:'訊息',exact:true}).fill('   ');await expect(button(live.a.page,'送出')).toBeDisabled();});});
 test('FP-M04 離線重連補回',async({browser},info)=>{await group(browser,info,2,async live=>{await live.b.context.setOffline(true);try{await live.a.page.getByRole('textbox',{name:'訊息',exact:true}).fill('離線期間');await button(live.a.page,'送出').click();await expect(live.a.page.getByRole('list',{name:'聊天訊息'}).getByText('離線期間')).toBeVisible();}finally{await live.b.context.setOffline(false);}await expect(live.b.page.getByRole('list',{name:'聊天訊息'}).getByText('離線期間')).toBeVisible({timeout:30000});});});
 test('FP-M05 群外帳號不得看到群組',async({browser},info)=>{await group(browser,info,3,async live=>{await expect(live.c.page.getByRole('heading',{name:'我的群組'})).toBeVisible();await expect(live.c.page.locator('.groups').getByText(live.group,{exact:true})).toHaveCount(0);const key=await alphaKey(live.a),id=await groupId(live,key);const r=await api(live.c,key,'/rest/v1/groups?select=id&id=eq.'+id);expect(r.status).toBe(200);expect(await r.json()).toEqual([]);const denied=await api(live.c,key,'/rest/v1/rpc/ifwee_list_messages',{p_group_id:id,p_after_seq:0,p_limit:10});expect([401,403]).toContain(denied.status);expect(denied.ok).toBe(false);},2);});
 test('FP-M06 邀請及撤銷基本流程',async({browser},info)=>{await group(browser,info,2,async live=>{await sendChat(live.a,live.b,'邀請成功');});});
 test('FP-A04 多裝置獨立工作階段同一身份',async({browser},info)=>{await group(browser,info,2,async live=>{await otherDevice(browser,live,async page=>{await expect(page.getByRole('heading',{name:live.group,exact:true})).toBeVisible();});});});
 test('FP-A14 真實身份注入不得覆寫他人私存',async({browser},info)=>{await group(browser,info,2,async live=>{
  const title=await startRound(live,seats(2),'身份隔離驗收');
  await resource(live.b,title,2,0,'private');
  const old=await snapshot(live.b,title),view=await snapshot(live.a,title),key=await alphaKey(live.a),id=await groupId(live,key);
  const proposal=(await list(live.a)).find(p=>p.title===title);
  expect(Boolean(proposal?.roundId)).toBe(true);
  const r=await api(live.a,key,'/functions/v1/ifwee-runtime',{action:'cooperation_round_input',groupId:id,roundId:proposal!.roundId,actor:live.actor(live.b),operationId:randomUUID(),expectedRevision:view.revision,privateRevision:0,mode:'share',value:{kind:'resource',intent:'accept',amount:2,reserve:0}});
  expect(r.status).toBe(400);
  expect((await snapshot(live.b,title)).mine).toEqual(old.mine);
  expect((await snapshot(live.a,title)).mine).toBeNull();
 });});
 test('FP-M03 三人並行訊息順序及重試去重',async({browser},info)=>{await group(browser,info,3,async live=>{
  const texts=['並行甲','並行乙','並行丙'];
  await Promise.all(live.users.map((u,i)=>u.page.getByRole('textbox',{name:'訊息',exact:true}).fill(texts[i])));
  await Promise.all(live.users.map(u=>button(u.page,'送出').click()));
  const history=(u:User)=>u.page.getByRole('list',{name:'聊天訊息'}).locator('li > p');
  for(const u of live.users)await expect(history(u)).toHaveCount(3);
  const order=await history(live.a).allTextContents();expect([...order].sort()).toEqual([...texts].sort());
  for(const u of live.users)await expect(history(u)).toHaveText(order);
  const url=(u:URL)=>[alphaApi+'/rest/v1/rpc/ifwee_send_message',alphaApi+'/rest/v1/rpc/ifwee_upl_chat_send_v2'].includes(u.href);
  const listUrl=(u:URL)=>[alphaApi+'/rest/v1/rpc/ifwee_list_messages',alphaApi+'/rest/v1/rpc/ifwee_upl_chat_list_v2'].includes(u.href);
  // Existing real 3-member delivery above remains unmodified. On a second
  // authenticated device, deliberately lose both delivery evidence paths
  // (write ACK and own CDC/history) so the UI retry is deterministic.
  await otherDevice(browser,live,async page=>{
   const deviceHistory=page.getByRole('list',{name:'聊天訊息'}).locator('li > p');
   await expect(deviceHistory).toHaveText(order);
   let firstId:string|undefined;let delivered=false;
   const blockRead=async(r:import('@playwright/test').Route)=>r.abort('connectionreset');
   await page.route(listUrl,blockRead);
   await page.route(url,async r=>{
    if(delivered)return r.continue();
    firstId=r.request().postDataJSON()?.p_client_message_id;
    const result=await r.fetch({maxRetries:0,maxRedirects:0,timeout:10000});
    if(!result.ok())return r.fulfill({response:result});
    delivered=true;await r.abort('connectionreset');
   });
   try{
    await page.getByRole('textbox',{name:'訊息',exact:true}).fill('ACK遺失重試');
    await button(page,'送出').click();
    const retry=button(page,'以相同識別碼重試');
    await expect(retry).toBeEnabled();expect(delivered).toBe(true);expect(Boolean(firstId)).toBe(true);
    const [r]=await Promise.all([page.waitForResponse(r=>url(new URL(r.url()))&&r.ok()),retry.click()]);
    expect(r.request().postDataJSON()?.p_client_message_id===firstId).toBe(true);
    // The same-ID retry has returned. Restore the deliberately lost delivery
    // path before asserting its authorized history projection.
    await page.unroute(listUrl,blockRead);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(deviceHistory).toHaveText([...order,'ACK遺失重試']);
    for(const u of live.users)await expect(history(u)).toHaveText([...order,'ACK遺失重試']);
   }finally{await page.unroute(url);await page.unroute(listUrl,blockRead);}
  },true);
 });});
 test('FP-M08 退出後群組及新訊息拒絕',async({browser},info)=>{await group(browser,info,2,async live=>{
  const key=await alphaKey(live.a),id=await groupId(live,key);
  await button(live.b.page,'設定').click();live.b.page.once('dialog',d=>d.accept());
  await button(live.b.page,'離開群組').click();
  await expect(live.b.page.getByRole('heading',{name:'我的群組'})).toBeVisible();
  await expect(live.b.page.locator('.groups').getByText(live.group,{exact:true})).toHaveCount(0);
  const r=await api(live.b,key,'/rest/v1/groups?select=id&id=eq.'+id);expect(r.status).toBe(200);expect(await r.json()).toEqual([]);
  const denied=await api(live.b,key,'/rest/v1/rpc/ifwee_list_messages',{p_group_id:id,p_after_seq:0,p_limit:10});expect([401,403]).toContain(denied.status);expect(denied.ok).toBe(false);
 });});
 test('FP-M18 同帳號多裝置同步',async({browser},info)=>{await group(browser,info,2,async live=>{await otherDevice(browser,live,async page=>{
  await sendChat(live.a,live.b,'第一裝置訊息');
  await expect(page.getByRole('list',{name:'聊天訊息'}).getByText('第一裝置訊息',{exact:true})).toBeVisible();
  await page.getByRole('textbox',{name:'訊息',exact:true}).fill('第二裝置訊息');await button(page,'送出').click();
  await expect(live.a.page.getByRole('list',{name:'聊天訊息'}).getByText('第二裝置訊息',{exact:true})).toBeVisible();
  await expect(live.b.page.getByRole('list',{name:'聊天訊息'}).getByText('第二裝置訊息',{exact:true})).toBeVisible();
 });});});

 if(alpha14Live){
  test('FP-A08 本人暱稱更新及重新載入',async({browser},info)=>{await group(browser,info,2,async live=>{
   const page=live.a.page;await button(page,'‹ 群組').click();await button(page,'我的帳號').click();
   const input=page.getByLabel('暱稱');await expect(input).toBeEnabled();const old=await input.inputValue();const name='QA-'+randomUUID().slice(0,8);
   try{await input.fill(name);await button(page,'儲存暱稱').click();await expect(page.getByText('暱稱已更新。',{exact:true})).toBeVisible();
    await page.reload();await button(page,'我的帳號').click();await expect(page.getByLabel('暱稱')).toHaveValue(name);
   }finally{await page.getByLabel('暱稱').fill(old);await button(page,'儲存暱稱').click();await expect(page.getByText('暱稱已更新。',{exact:true})).toBeVisible();}
  });});
  test('FP-M09 群主移交雙方同意及權限變更',async({browser},info)=>{await group(browser,info,2,async live=>{
   const a=live.a.page,b=live.b.page;await button(a,'設定').click();await button(b,'設定').click();
   const row=(page:Page,id:string)=>page.locator('li').filter({hasText:id.slice(0,8)});
   await expect(row(a,live.actor(live.a))).toContainText('群主');await expect(row(a,live.actor(live.b))).toContainText('成員');
   a.once('dialog',d=>d.accept());await button(row(a,live.actor(live.b)),'提出移交').click();
   await expect(a.getByText(/已提出移交/)).toBeVisible();
   await button(b,'更新成員').click();b.once('dialog',d=>d.accept());await button(b,'接受群主移交').click();
   await expect(row(b,live.actor(live.b))).toContainText('群主');await button(a,'更新成員').click();await expect(row(a,live.actor(live.a))).toContainText('成員');
   await b.reload();await live.enter(live.b,live.group);await button(b,'設定').click();await expect(button(b,'建立 24 小時邀請連結')).toBeVisible();
  });});
  test('FP-M10 成員移除與存取撤銷',async({browser},info)=>{await group(browser,info,3,async live=>{
   const a=live.a.page,b=live.b.page,c=live.c.page;const key=await alphaKey(live.a),id=await groupId(live,key);
   // Non-owner must not be able to remove another member via the actual authenticated API.
   const forbidden=await api(live.b,key,'/rest/v1/rpc/ifwee_group_governance',{p_group:id,p_action:'remove',p_target:live.actor(live.c)});
   expect([401,403]).toContain(forbidden.status);
   await button(a,'設定').click();const row=a.locator('li').filter({hasText:live.actor(live.b).slice(0,8)});
   a.once('dialog',d=>d.accept());await button(row,'移除成員').click();await expect(row).toHaveCount(0);
   const denied=await api(live.b,key,'/rest/v1/rpc/ifwee_list_messages',{p_group_id:id,p_after_seq:0,p_limit:10});expect([401,403]).toContain(denied.status);
   await button(a,'返回聊天').click();await sendChat(live.a,live.c,'移除後剩餘成員仍可收訊');
   await b.reload();await expect(b.getByRole('heading',{name:'我的群組'})).toBeVisible();await expect(b.locator('.groups .group-row').filter({hasText:live.group})).toHaveCount(0);
  });});
  test('FP-M14 群內搜尋與群外拒絕',async({browser},info)=>{await group(browser,info,3,async live=>{
   const key=await alphaKey(live.a),id=await groupId(live,key);const text='QA-search-'+randomUUID().slice(0,8);await sendChat(live.a,live.b,text);
   const page=live.b.page;await page.getByText(/搜尋訊息與未讀設定/).click();await page.getByLabel('搜尋這個群組的訊息').fill(text);
   await button(page,'搜尋').click();await expect(page.locator('details[open]').getByText(text,{exact:true})).toBeVisible();
   const denied=await api(live.c,key,'/rest/v1/rpc/ifwee_search_messages',{p_group:id,p_query:text,p_before:9007199254740992});expect([401,403]).toContain(denied.status);
  },2);});
  test('A14-001 30／31名成員並行加入及權威上限',async({browser},info)=>{
   test.setTimeout(45*60_000);
   await group(browser,info,31,async live=>{
    const a=live.a.page;await button(a,'設定').click();const guests=live.users.slice(29);
    // Invite URLs are credentials. Keep the owner in the real, unrecorded
    // browser context; never disable the masking on recorded contexts.
    expect(a.video()).toBeNull();
    const roster=a.locator('section').filter({has:a.getByRole('heading',{name:'成員',exact:true})}).locator('ul.groups > li');
    await expect(roster).toHaveCount(29);
    const invite=a.locator('#invite-link');
    try{
     await button(a,'建立 24 小時邀請連結').click();
     await expect(invite).toBeVisible();
     const link=new URL(await invite.inputValue());const token=link.hash.slice('#invite='.length);live.rememberSecret(token);
     expect(/^[a-f0-9]{64}$/.test(token)).toBe(true);
     for(const guest of guests){await guest.page.evaluate(t=>{location.hash='invite='+t;},token);await expect(button(guest.page,'確認加入')).toBeVisible();}
     const outcomes=await Promise.all(guests.map(async guest=>{
      const [response]=await Promise.all([guest.page.waitForResponse(r=>r.url()===alphaApi+'/rest/v1/rpc/ifwee_redeem_invite'),button(guest.page,'確認加入').click()]);
      return {guest,ok:response.ok(),status:response.status(),limit:!response.ok()&&String((await response.json().catch(()=>null))?.message??'').includes('GROUP_MEMBER_LIMIT')};
     }));
     expect(outcomes.filter(o=>o.ok)).toHaveLength(1);expect(outcomes.filter(o=>o.limit)).toHaveLength(1);
     const winner=outcomes.find(o=>o.ok)!.guest,loser=outcomes.find(o=>!o.ok)!.guest;
     await expect(winner.page.getByRole('heading',{name:live.group,exact:true})).toBeVisible();
     await expect(loser.page.getByText(/個人群組最多 30 位有效成員/)).toBeVisible();
     await button(a,'更新成員').click();await expect(a.locator('section').filter({has:a.getByRole('heading',{name:'成員',exact:true})}).locator('ul.groups > li')).toHaveCount(30);
     live.measure('race-safe active membership limit',{prior:29,attempted:2,accepted:1,rejected:1,finalMembers:30});
    }finally{
     const revoke=button(a,'撤銷此邀請');
     if(await revoke.isVisible()){await revoke.click();await expect(invite).toBeHidden();}
    }
   },29,0,false);
  });
  test('A14-002 真實並行訊息配送及讀取放大量',async({browser},info)=>{await group(browser,info,3,async live=>{
   for(const u of live.users)await expect(u.page.getByText('即時已連線',{exact:true})).toBeVisible();
   await new Promise(resolve=>setTimeout(resolve,1500));
   const texts=live.users.map((_,i)=>'QA-burst-'+i+'-'+randomUUID().slice(0,8));
   for(const [i,u] of live.users.entries())await u.page.getByRole('textbox',{name:'訊息',exact:true}).fill(texts[i]);
   const mark=live.marks(),begin=performance.now();
   await Promise.all(live.users.map(u=>button(u.page,'送出').click()));
   for(const u of live.users)for(const text of texts)await expect(u.page.getByRole('list',{name:'聊天訊息'}).getByText(text,{exact:true})).toHaveCount(1);
   const first=await live.a.page.getByRole('list',{name:'聊天訊息'}).locator('li > p').allTextContents();
   expect([...first].sort()).toEqual([...texts].sort());
   for(const u of live.users)await expect(u.page.getByRole('list',{name:'聊天訊息'}).locator('li > p')).toHaveText(first);
   const count=live.networkCounts(mark);live.measure('burst delivery and actual browser read amplification',{...count,members:3,messages:3,elapsedMs:Math.round(performance.now()-begin)});
   expect(count.chatWrites).toBe(3);expect(count.serviceErrors).toBe(0);expect(count.rateLimited).toBe(0);
   expect(count.chatReads,'No one full-list read per receiver per message during this controlled burst').toBeLessThan(9);
  });});
  test('A14-003 部分成員分享，未分享者不承諾',async({browser},info)=>{await group(browser,info,3,async live=>{
   const title=await startRound(live,seats(2,'器材'),'部分成員','owner_only');await resource(live.a,title,1);await resource(live.b,title,1);
   const p=await plan(live.a,title);expect(p.assignments.map(a=>a.actor).sort()).toEqual([live.actor(live.a),live.actor(live.b)].sort());
   expect(p.participants.includes(live.actor(live.c))).toBe(false);
   const v=await snapshot(live.c,title);expect(v.mine?.shared??false).toBe(false);expect(v.canConfirm).toBe(false);
   await action(live.a,title,'select');await action(live.a,title,'confirm');await action(live.b,title,'confirm');
   expect((await snapshot(live.a,title)).stage).toBe('committed');expect((await snapshot(live.c,title)).canFulfill).toBe(false);
  });});
  // Two separate end-to-end cases for functionality already deployed.
  // Dedicated synthetic QA pairs only; existing contact history is preserved.
  async function freshFriendPair(live:Live){
   const a=live.a.page,b=live.b.page,aid=live.actor(live.a),bid=live.actor(live.b);
   const row=(page:Page,id:string)=>page.locator('li').filter({hasText:id.slice(0,8)});
   for(const page of [a,b]){
    await button(page,'‹ 群組').click();await button(page,'好友').click();
    await expect(page.getByRole('heading',{name:'好友',exact:true})).toBeVisible();await button(page,'更新好友').click();
   }
   if(await row(a,bid).count()||await row(b,aid).count())throw new OccupiedFriendPair('Dedicated QA pair already has friendship history; an unused pair is required.');
   await a.getByLabel('對方的成員識別碼').fill(bid);await button(a,'送出好友邀請').click();
   await expect(row(a,bid)).toContainText('等待對方回覆');
   await button(b,'更新好友').click();await expect(row(b,aid)).toContainText('收到好友邀請');
   await expect(button(row(a,bid),'開啟私聊')).toHaveCount(0);
   await button(row(b,aid),'接受').click();await expect(button(row(b,aid),'開啟私聊')).toBeVisible();
   await button(a,'更新好友').click();await expect(button(row(a,bid),'開啟私聊')).toBeVisible();
   return {a,b,aid,bid,row};
  }
  test('FP-M11 好友邀請及雙方同意',async({browser},info)=>{await friendGroup(browser,info,2,async live=>{
   const {a,b,aid,bid,row}=await freshFriendPair(live);
   await a.reload();await b.reload();
   for(const page of [a,b]){await button(page,'好友').click();await button(page,'更新好友').click();}
   await expect(button(row(a,bid),'開啟私聊')).toBeVisible();
   await expect(button(row(b,aid),'開啟私聊')).toBeVisible();
  },2,20);});
  test('FP-M12 私聊雙向訊息、唯一對話及群外拒絕',async({browser},info)=>{await friendGroup(browser,info,3,async live=>{
   const key=await alphaKey(live.a);
   const {a,b,aid,bid,row}=await freshFriendPair(live);
   const open=async(page:Page,id:string)=>{
    const [r]=await Promise.all([page.waitForResponse(r=>r.url()===alphaApi+'/rest/v1/rpc/ifwee_friendship'&&r.request().postDataJSON()?.p_action==='direct'),button(row(page,id),'開啟私聊').click()]);
    expect(r.ok()).toBe(true);const data=await r.json();
    expect(typeof data.groupId).toBe('string');await expect(page.getByRole('heading',{name:'私聊',exact:true})).toBeVisible();
    return data.groupId as string;
   };
   const direct=await open(a,bid);expect(await open(b,aid)).toBe(direct);
   await sendChat(live.a,live.b,'QA-direct-'+randomUUID().slice(0,8));
   await sendChat(live.b,live.a,'QA-reply-'+randomUUID().slice(0,8));
   const denied=await api(live.c,key,'/rest/v1/rpc/ifwee_list_messages',{p_group_id:direct,p_after_seq:0,p_limit:10});expect([401,403]).toContain(denied.status);
   await button(a,'好友').click();await button(a,'更新好友').click();
   expect(await open(a,bid)).toBe(direct);
  },3,23);});

  test('A14-004 好友邀請、本人同意、私聊唯一及封鎖後拒絕',async({browser},info)=>{await friendGroup(browser,info,3,async live=>{
   const key=await alphaKey(live.a),a=live.a.page,b=live.b.page;
   const aid=live.actor(live.a),bid=live.actor(live.b);
   for(const page of [a,b]){await button(page,'‹ 群組').click();await button(page,'好友').click();await expect(page.getByRole('heading',{name:'好友',exact:true})).toBeVisible();await button(page,'更新好友').click();}
   const row=(page:Page,id:string)=>page.locator('li').filter({hasText:id.slice(0,8)});
   if(await row(a,bid).count()||await row(b,aid).count())throw new OccupiedFriendPair('Dedicated QA pair already has friendship history; fresh-invite gate requires an unused pair.');
   await a.getByLabel('對方的成員識別碼').fill(bid);await button(a,'送出好友邀請').click();
   await expect(row(a,bid)).toContainText('等待對方回覆');
   await button(b,'更新好友').click();await expect(row(b,aid)).toContainText('收到好友邀請');
   expect((await api(live.a,key,'/rest/v1/rpc/ifwee_friendship',{p_target:bid,p_action:'accept'})).ok).toBe(false);
   await button(row(b,aid),'接受').click();await expect(button(row(b,aid),'開啟私聊')).toBeVisible();
   await button(a,'更新好友').click();
   const open=async(page:Page,id:string)=>{
    const [response]=await Promise.all([page.waitForResponse(r=>r.url()===alphaApi+'/rest/v1/rpc/ifwee_friendship'&&r.request().postDataJSON()?.p_action==='direct'),button(row(page,id),'開啟私聊').click()]);
    expect(response.ok()).toBe(true);const data=await response.json();expect(typeof data.groupId).toBe('string');
    await expect(page.getByRole('heading',{name:'私聊',exact:true})).toBeVisible();return data.groupId as string;
   };
   const direct=await open(a,bid);expect(await open(b,aid)).toBe(direct);
   const text='QA-direct-'+randomUUID().slice(0,8);await sendChat(live.a,live.b,text);
   const denied=await api(live.c,key,'/rest/v1/rpc/ifwee_list_messages',{p_group_id:direct,p_after_seq:0,p_limit:10});expect([401,403]).toContain(denied.status);
   const invite=await api(live.a,key,'/rest/v1/rpc/ifwee_create_invite',{p_group_id:direct,p_expires_hours:24});expect(invite.ok).toBe(false);
   await button(a,'好友').click();await expect(button(row(a,bid),'封鎖')).toBeVisible();a.once('dialog',d=>d.accept());await button(row(a,bid),'封鎖').click();await expect(button(row(a,bid),'查看私聊歷史')).toBeVisible();
   const write=await api(live.b,key,'/rest/v1/rpc/ifwee_send_message',{p_group_id:direct,p_client_message_id:randomUUID(),p_body:'QA-blocked-write'});
   expect(write.ok).toBe(false);await button(row(a,bid),'查看私聊歷史').click();await expect(a.getByRole('list',{name:'聊天訊息'}).getByText(text,{exact:true})).toBeVisible();
   // Test-owned QA relationship is retained for evidence; no real account or contact is changed.
  },3,27);});
  test('A14-005 本人已讀游標、未讀提醒與靜音持久化',async({browser},info)=>{await group(browser,info,2,async live=>{
   await sendChat(live.a,live.b,'QA-unread-'+randomUUID().slice(0,8));
   const page=live.b.page;await page.getByText(/搜尋訊息與未讀設定/).click();
   await expect(button(page,'將已顯示的訊息標為已讀')).toBeEnabled();
   await button(page,'將已顯示的訊息標為已讀').click();await expect(button(page,'將已顯示的訊息標為已讀')).toBeDisabled();
   await button(page,'靜音未讀提醒').click();await expect(button(page,'顯示未讀提醒')).toBeVisible();
   await page.reload();await live.enter(live.b,live.group);await page.getByText(/搜尋訊息與未讀設定/).click();
   await expect(button(page,'顯示未讀提醒')).toBeVisible();await expect(button(page,'將已顯示的訊息標為已讀')).toBeDisabled();
   await button(page,'顯示未讀提醒').click();await expect(button(page,'靜音未讀提醒')).toBeVisible();
  });});

 }

 const missing=[
 ['FP-A05','註冊和實際收信','需合法可收信測試郵箱'],
 ['FP-A06','密碼重設寄達及完成','需合法可收信測試郵箱；既有寄送未確認'],
 ['FP-A07','過期重放連結','需合法郵件連結與時間窗口'],
 ['FP-A08','暱稱','基線未發現本人編輯入口'],
 ['FP-A09','頭像','基線未發現本人編輯入口'],
 ['FP-A10','登入後改密碼','基線未發現設定入口'],
 ['FP-A11','改信箱','基線未發現設定入口'],
 ['FP-A12','會話撤銷','基線未發現裝置管理入口'],
 ['FP-A13','刪除帳號','刪除及資料保留契約尚待批准'],
 ['FP-M07','邀請過期','需真實時間窗口'],
 ['FP-M09','群主移交','基線明示建立者不能直接離開；移交待確認'],
 ['FP-M10','成員管理','需成員清單、踢除與角色功能驗證'],
 ['FP-M11','好友','未發現完整好友入口'],
 ['FP-M12','私聊','未發現獨立一對一入口'],
 ['FP-M13','封鎖檢舉','待產品入口及安全策略'],
 ['FP-M14','搜尋','未發現聊天搜尋入口'],
 ['FP-M15','附件','未發現附件入口'],
 ['FP-M16','已讀','基線明示ACK非已讀'],
 ['FP-M17','未讀推播靜音','待功能與真機通知'],
 ];
 for(const [id,name,reason] of missing){if(alpha14Live&&['FP-A08','FP-M09','FP-M10','FP-M11','FP-M12','FP-M14'].includes(id))continue;test.skip(id+' '+name,{annotation:{type:'BLOCKED',description:alpha14Live?'Alpha 1.4 尚須獨立驗證完整功能或外部證據：'+name:reason}},()=>{});}
}
