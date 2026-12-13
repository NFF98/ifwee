import {expect,test,type Browser,type TestInfo} from '@playwright/test';
import {loadAccounts} from './accounts';
import {action,composition,edit,mix,noPlan,plan,resource,seats,startRound,submitInput,tomorrow} from './flows';
import {button,Live,list,observe,refresh,round,sendChat,snapshot} from './session';

async function withGroup(browser:Browser,info:TestInfo,run:(live:Live)=>Promise<void>,count=3){
 const access=loadAccounts();
 if(!access.rotated||access.accounts.length<count){info.annotations.push({type:'BLOCKED',description:'缺少已輪替的隔離測試帳號'});test.skip(true,'缺少隔離測試帳號');return;}
 const live=new Live(browser,info,access.accounts.slice(0,count));
 let failure:unknown;
 try{await live.start(count);await run(live);}catch(error){failure=error;}
 finally{try{await live.finish();}catch(error){failure??=error;}}
 if(failure)throw new Error(live.sanitize((failure as Error).message));
}

test('A13-001 兩位成員分別確認資源與工作，選案後仍須各自承諾',async ({browser},info)=>{
 await withGroup(browser,info,async live=>{
  const title=await startRound(live,mix([['急救箱',1]],[['溪岸點交',tomorrow('10:00'),tomorrow('10:30'),30]]),'溪岸志工交接');
  const porter=await edit(live.b,title);
  await porter.getByLabel('需要時可以問我').selectOption('resource:0');
  await porter.getByLabel('最多可詢問多少份？').fill('2');
  await submitInput(live.b,title,true);
  await noPlan(live.a,title);
  expect((await snapshot(live.b,title)).compositionQuestion).toBeUndefined();

  await (await edit(live.b,title)).getByLabel('需要時可以問我').selectOption('resource:0');
  await submitInput(live.b,title);
  const coordinator=await edit(live.c,title);
  await coordinator.getByLabel('需要時可以問我').selectOption('task:0');
  await submitInput(live.c,title);
  const target=async()=>{
   for(const user of [live.b,live.c]){
    if((await snapshot(user,title)).compositionQuestion)return user;
   }
  };
  const first=await target();
  expect(first).toBeDefined();
  const answer=async(user:typeof live.b)=>{
   await refresh(user);
   const question=round(user,title).getByRole('region',{name:'合作條件詢問'});
   const reply=button(question,user===live.b?'我可以提供 1 份':'我可以處理');
   await observe(user,'cooperation_round_answer',()=>reply.click());
  };
  await answer(first!);
  await noPlan(live.a,title);
  expect((await snapshot(live.a,title)).compositionQuestion).toBeUndefined();
  const last=await target();
  expect(last).toBe(first===live.b?live.c:live.b);
  await answer(last!);

  const candidate=await plan(live.a,title);
  expect(candidate.steps).toHaveLength(2);
  expect(candidate.steps?.some(step=>step.kind==='delegate'&&step.actor===live.actor(live.c))).toBe(true);
  await action(live.a,title,'select');
  for(const user of [live.a,live.b])await action(user,title,'confirm');
  expect((await snapshot(live.a,title)).stage).toBe('confirming');
  await action(live.c,title,'confirm');
  expect((await snapshot(live.a,title)).stage).toBe('committed');
 });
});

test('A13-002 不同成員負擔的不可支配分配可選，撤回後不再出現',async ({browser},info)=>{
 await withGroup(browser,info,async live=>{
  const title=await startRound(live,{kind:'composition',items:[['備用投影機',1]],tradeoffs:true},'社區放映備援分配');
  await composition(live.b,title,{supplies:{備用投影機:1}});
  await composition(live.c,title,{supplies:{備用投影機:1}});
  const view=await snapshot(live.a,title);
  expect(view.frontierComplete).toBe(true);
  expect(view.alternatives).toHaveLength(1);
  const second=view.alternatives?.[0]?.plan;
  expect(second?.digest).not.toBe(view.plan?.digest);
  expect(second?.participants).not.toEqual(view.plan?.participants);
  await observe(live.a,'cooperation_round_select',()=>button(round(live.a,title),'選擇分配 2').click());
  const selected=await snapshot(live.a,title);
  expect(selected.plan?.digest).toBe(second?.digest);
  const contributor=second?.participants.includes(live.actor(live.b))?live.b:live.c;
  await expect.poll(async()=> (await snapshot(contributor,title)).revision).toBe(selected.revision);
  await expect(button(round(contributor,title),'本人確認此方案')).toBeVisible();
  await action(contributor,title,'input');
  const revised=await snapshot(live.a,title);
  expect(revised.stage).toBe('feasible');
  expect(revised.alternatives).toEqual([]);
  expect(revised.plan?.participants.includes(live.actor(contributor))).toBe(false);
 });
});
