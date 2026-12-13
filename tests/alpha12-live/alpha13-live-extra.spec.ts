import {expect,test,type Browser,type TestInfo} from '@playwright/test';
import {alpha13Live,alphaApi,loadAccounts} from './accounts';
import {action,plan,resource,seats,startRound} from './flows';
import {button,card,Live,list,observe,refresh,round,sendChat,snapshot} from './session';

async function pair(browser:Browser,info:TestInfo,run:(live:Live)=>Promise<void>){
 const access=loadAccounts();
 if(!access.rotated||access.accounts.length<2){info.annotations.push({type:'BLOCKED',description:'缺隔離帳號'});test.skip(true,'缺隔離帳號');return;}
 const live=new Live(browser,info,access.accounts.slice(0,2));
 let failure:unknown;
 try{await live.start(2);await run(live);}catch(error){failure=error;}
 finally{try{await live.finish();}catch(error){failure??=error;}}
 if(failure)throw new Error(live.sanitize((failure as Error).message));
}
test.skip(!alpha13Live,'僅真實 Alpha 1.3 專案執行');
test('A13-003 明示授權及撤回私人草稿',async({browser},info)=>{
 await pair(browser,info,async live=>{
  const page=live.a.page;
  const calls:string[]=[];
  page.on('request',request=>{
   if(request.url()!==alphaApi+'/functions/v1/ifwee-runtime'||request.method()!=='POST')return;
   try{const action=request.postDataJSON()?.action;if(typeof action==='string')calls.push(action);}catch{}
  });
  await sendChat(live.a,live.b,'需要6個座位');
  await expect(button(page,'預覽合作提議')).toBeHidden();
  expect(calls.filter(x=>x.includes('analysis'))).toHaveLength(0);
  await button(page,'從這則訊息提議合作').click();
  await button(page,'預覽分析範圍').click();
  expect(calls.filter(x=>x.includes('analysis'))).toHaveLength(0);
  await button(page,'同意分析選取的訊息').click();
  await expect(button(page,'使用草稿中的 6 份「座位」')).toBeVisible();
  expect(await list(live.b)).toHaveLength(0);
  await observe(live.a,'cooperation_analysis_revoke',()=>button(page,'撤回分析授權').click());
  await expect(button(page,'使用草稿中的 6 份「座位」')).toBeHidden();
  await expect.poll(()=>calls.some(x=>x.includes('analysis')&&x.includes('revoke'))).toBe(true);
  expect(await list(live.b)).toHaveLength(0);
  // UI and dispatch only; server revocation/expiry proof remains separate ODC evidence.
 });
});
async function committed(live:Live){
 const title=await startRound(live,seats(2));
 await resource(live.a,title,1);
 await resource(live.b,title,1);
 await plan(live.a,title);
 await action(live.a,title,'select');
 await action(live.a,title,'confirm');
 await action(live.b,title,'confirm');
 expect((await snapshot(live.a,title)).stage).toBe('committed');
 return title;
}
test('A13-004 履行爭議不得宣告成功或打賞',async({browser},info)=>{
 await pair(browser,info,async live=>{
  const title=await committed(live);
  await action(live.a,title,'fulfill');
  await refresh(live.b);
  await observe(live.b,'cooperation_round_dispute',()=>button(round(live.b,title),'提出履行異議').click());
  for(const user of live.users){
   const view=await snapshot(user,title);
   expect(view.stage).toBe('disputed');
   expect(view.reward).not.toBe('available');
   await expect(button(round(user,title),'留下打賞意願')).toBeHidden();
  }
 });
});
test('A13-005 成功後才能留下打賞意願',async({browser},info)=>{
 await pair(browser,info,async live=>{
  const title=await committed(live);
  await expect(button(round(live.a,title),'留下打賞意願')).toBeHidden();
  await action(live.a,title,'fulfill');
  await expect(button(round(live.a,title),'留下打賞意願')).toBeHidden();
  await action(live.b,title,'fulfill');
  await refresh(live.a);
  await button(live.a.page,/^合作紀錄/).click();
  await button(card(live.a,title),'查看完成紀錄').click();
  const view=await snapshot(live.a,title);
  expect(view.stage).toBe('completed');
  expect(view.reward).toBe('available');
  await observe(live.a,'cooperation_round_reward',()=>button(round(live.a,title),'留下打賞意願').click());
  expect((await snapshot(live.a,title)).reward).toBe('recorded');
  await expect(round(live.a,title).getByText('已記錄你的打賞意願，沒有扣款。')).toBeVisible();
  // Intent only. Actual no-payment assertion requires server-side receipt/audit.
 });
});
