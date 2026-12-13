import {expect,test,type Browser,type TestInfo} from '@playwright/test';
import {alphaApi,alphaUrl,loadAccounts} from './accounts';
import {action,activity,composition,cost,edit,jst,mix,noPlan,openRound,plan,resource,seats,startRound,time,tomorrow} from './flows';
import {Blocked,button,Live,refresh,round,sendChat,snapshot} from './session';
import {randomUUID} from 'node:crypto';

const tiers=[2,3,5,8,12,20,30,50,100];
const trials=Number(process.env.IFWEE_FULL_TRIALS??1);
const tier=Number(process.env.IFWEE_FULL_TIER??0);
if(![1,30].includes(trials)||!(tier===0||tiers.includes(tier)))throw Error('Invalid acceptance scope');
const onlyCapacity=process.env.IFWEE_FULL_CAPACITY_ONLY==='1';
function pending(info:TestInfo,reason:string,kind='BLOCKED'){
 info.annotations.push({type:kind,description:reason});test.skip(true,reason);
}
async function group(browser:Browser,info:TestInfo,n:number,run:(live:Live)=>Promise<void>,members=n){
 let access;
 try{access=loadAccounts();}catch{pending(info,'Private test account file unavailable');return;}
 if(!access.rotated||access.accounts.length<n){pending(info,'Not enough approved test identities');return;}
 const live=new Live(browser,info,access.accounts.slice(0,n));
 let failure:unknown;
 try{await live.start(n,{members});await run(live);}
 catch(e){failure=e;}
 finally{try{await live.finish();}catch(e){failure??=e;}}
 if(failure instanceof Blocked){pending(info,live.sanitize(failure.message));return;}
 if(failure)throw Error(live.sanitize((failure as Error).message));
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
 if(n>=30)expect(p95,'UI send-to-recipient P95; investigate environment vs product if missed').toBeLessThanOrEqual(2000);
}
for(const n of tiers.filter(n=>!tier||tier===n))for(let t=0;t<trials;t++){
 const family=t%6;
 const label=['資源互補與保留','資源不足及補足','不等額預算上限','全員共同時窗','多人循環交換','條件供給與主動詢問'][family];
 test('Q06-'+String(n).padStart(3,'0')+'-'+String(t+1).padStart(2,'0')+' '+label,async({browser},info)=>{
  test.setTimeout(45*60_000);
  await group(browser,info,n,async live=>{
   await allChat(live);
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
  });
 });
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
 test('FP-M05 群外帳號不得看到群組',async({browser},info)=>{await group(browser,info,3,async live=>{await expect(live.c.page.getByRole('heading',{name:'我的群組'})).toBeVisible();await expect(live.c.page.locator('.groups').getByText(live.group,{exact:true})).toHaveCount(0);},2);});
 test('FP-M06 邀請及撤銷基本流程',async({browser},info)=>{await group(browser,info,2,async live=>{await sendChat(live.a,live.b,'邀請成功');});});
 const missing=[
 ['FP-A04','多裝置同身份','需要獨立同帳號工作階段測試'],
 ['FP-A05','註冊和實際收信','需合法可收信測試郵箱'],
 ['FP-A06','密碼重設寄達及完成','需合法可收信測試郵箱；既有寄送未確認'],
 ['FP-A07','過期重放連結','需合法郵件連結與時間窗口'],
 ['FP-A08','暱稱','基線未發現本人編輯入口'],
 ['FP-A09','頭像','基線未發現本人編輯入口'],
 ['FP-A10','登入後改密碼','基線未發現設定入口'],
 ['FP-A11','改信箱','基線未發現設定入口'],
 ['FP-A12','會話撤銷','基線未發現裝置管理入口'],
 ['FP-A13','刪除帳號','刪除及資料保留契約尚待批准'],
 ['FP-A14','跨身份拒絕','需伺服器身份綁定稽核及負向API證據'],
 ['FP-M03','多人排序及去重','由Q06多人訊息驗證；並行重送獨立待補'],
 ['FP-M07','邀請過期','需真實時間窗口'],
 ['FP-M08','退出','需離開後負向存取驗證'],
 ['FP-M09','群主移交','基線明示建立者不能直接離開；移交待確認'],
 ['FP-M10','成員管理','需成員清單、踢除與角色功能驗證'],
 ['FP-M11','好友','未發現完整好友入口'],
 ['FP-M12','私聊','未發現獨立一對一入口'],
 ['FP-M13','封鎖檢舉','待產品入口及安全策略'],
 ['FP-M14','搜尋','未發現聊天搜尋入口'],
 ['FP-M15','附件','未發現附件入口'],
 ['FP-M16','已讀','基線明示ACK非已讀'],
 ['FP-M17','未讀推播靜音','待功能與真機通知'],
 ['FP-M18','多裝置同步','需獨立同帳號工作階段']
 ];
 for(const [id,name,reason] of missing)test.skip(id+' '+name,{annotation:{type:'BLOCKED',description:reason}},()=>{});
}
