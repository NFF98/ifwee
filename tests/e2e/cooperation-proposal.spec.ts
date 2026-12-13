import {expect, test, type BrowserContext} from '@playwright/test';

test('兩個手機尺寸瀏覽器在正式聊天畫面送出提議、明示同意與繼續聊天', async ({browser}) => {
 const groupId = '00000000-0000-4000-8000-000000000021';
 const alice = '00000000-0000-4000-8000-000000000022';
 const bob = '00000000-0000-4000-8000-000000000023';
 let proposal: {id:string;title:string;summary:string;deadline:number} | undefined;
 let accepted = false;
 let revision=1;
 const mine=new Map();
 const participants=new Set<string>();
 const confirmed=new Set<string>();
 const fulfilled=new Set<string>();
 const rewards=new Set<string>();
 let analysisRequests=0;
 let selected=false;
 const messages: Array<{id:string;author_id:string;seq:number;body:string;created_at:string}> = [];
 const origin = 'http://127.0.0.1:4176';
 const headers = {
  'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS',
  'access-control-allow-headers':'apikey, authorization, content-type, x-client-info, x-supabase-api-version',
 };

 async function connect(context: BrowserContext, actor: string) {
  const session = {
   access_token: `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({sub:actor,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.fixture`,
   token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'browser-fixture',
   user:{id:actor,aud:'authenticated',role:'authenticated',email:'alpha@example.test',app_metadata:{},user_metadata:{},created_at:'2026-12-09T00:00:00Z'},
  };
  await context.addInitScript(value => localStorage.setItem('sb-alpha-browser-auth-token',JSON.stringify(value)),session);
  await context.routeWebSocket('wss://alpha-browser.test/**',ws=>ws.close());
  await context.route('https://alpha-browser.test/**', async route => {
   const request = route.request();
   const path = new URL(request.url()).pathname;
   const reply = (json:unknown) => route.fulfill({status:200,json,headers});
   if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(path==='/auth/v1/user')return reply(session.user);
   if(path==='/rest/v1/groups')return reply([{id:groupId,name:'週末朋友',owner_id:alice,created_at:'2026-12-09T00:00:00Z'}]);
   if(path==='/rest/v1/rpc/ifwee_list_messages'){
    const {p_after_seq}=request.postDataJSON();
    return reply({messages:messages.filter(row=>row.seq>p_after_seq),nextCursor:messages.length,hasMore:false});
   }
   if(path==='/rest/v1/rpc/ifwee_send_message'){
    const body=request.postDataJSON();
    const row={id:body.p_client_message_id,author_id:actor,seq:messages.length+1,body:body.p_body,created_at:new Date().toISOString()};
    messages.push(row);
    return reply({messageId:row.id,seq:row.seq,createdAt:row.created_at});
   }
   if(path==='/functions/v1/ifwee-runtime'){
    const body=request.postDataJSON();
    const api=(data:unknown)=>reply({ok:true,data});
    if(typeof body.action==='string'&&body.action.includes('analysis'))analysisRequests++;
    if(body.action==='cooperation_propose' && actor===alice){
     proposal={id:body.proposalId,title:body.title,summary:body.summary,deadline:body.deadline};
     return api({proposalId:proposal.id,revision:0,replayed:false});
    }
    if(body.action==='cooperation_respond' && actor===bob && proposal && body.decision==='accept' && body.expectedRevision===0){
     accepted=true;
     return api({proposalId:proposal.id,revision:1,replayed:false});
    }
    if(body.action==='cooperation_list')return api(proposal?[{
     ...proposal,policy:{kind:'proposer_plus_one'},policyVersion:1,status:fulfilled.size===2?'completed':accepted?'active':'pending',
     revision:accepted?revision:0,roundId:accepted?'round-fixture':null,myVote:actor===alice||accepted?'accept':null,
     eligibleCount:2,requiredCount:2,acceptCount:accepted?2:1,
     allowedActions:actor===alice?['cancel']:accepted?[]:['accept','decline'],
    }]:[]);
    if(body.action==='cooperation_round_get'&&proposal){
     const stage=fulfilled.size===2?'completed':confirmed.size===2?'committed':selected?'confirming':participants.size===2?'feasible':'collecting';
     return api({goal:{kind:'resource',name:'座位',amount:6},title:proposal.title,revision,deadline:proposal.deadline,stage,
      members:[{id:alice,name:'甲'},{id:bob,name:'乙'}],mine:mine.get(actor)??null,
      plan:participants.size===2?{digest:'a'.repeat(64),participants:[alice,bob],assignments:[{actor:alice,amount:3},{actor:bob,amount:3}]}:null,
      confirmedCount:confirmed.size,fulfilledCount:fulfilled.size,myQuestion:null,
      reward:stage==='completed'?(rewards.has(actor)?'recorded':'available'):null,
      discovery:stage==='collecting'&&!participants.has(actor)?{kind:'resource',suggestedAmount:6-3*participants.size}:undefined,
      canSelect:stage==='feasible',canConfirm:stage==='confirming'&&!confirmed.has(actor),canFulfill:stage==='committed'&&!fulfilled.has(actor),
     });
    }
    if(body.action==='cooperation_round_input'){
     const prior=mine.get(actor);
     mine.set(actor,{value:body.value,shared:body.mode==='share',privateRevision:(prior?.privateRevision??0)+1});
     if(body.mode==='share'){participants.add(actor);revision++;}
     return api({revision,replayed:false});
    }
    if(body.action==='cooperation_round_select'){
     selected=true;
     return api({revision:++revision,replayed:false});
    }
    if(body.action==='cooperation_round_confirm'){
     confirmed.add(actor);
     return api({revision:++revision,replayed:false});
    }
    if(body.action==='cooperation_round_fulfill'){
     fulfilled.add(actor);
     return api({revision:++revision,replayed:false});
    }
    if(body.action==='cooperation_round_reward' && fulfilled.size===2){
     rewards.add(actor);
     return api({revision,replayed:false});
    }
    if(body.action==='catalog')return api({instances:[],templates:[]});
    if(body.action==='graph_catalog')return api({instances:[],capabilities:[],canSubmit:false});
    if(body.action==='typed_catalog')return api({instances:[],templates:[],members:[],canCreate:false});
   }
   return route.fulfill({status:404,headers});
  });
  const page=await context.newPage();
  await page.goto(origin);
  await page.getByRole('button',{name:/週末朋友/}).click();
  return page;
 }

 const aContext=await browser.newContext({viewport:{width:390,height:844}});
 const bContext=await browser.newContext({viewport:{width:360,height:800}});
 try {
  const a=await connect(aContext,alice);
  const b=await connect(bContext,bob);
  await a.getByRole('textbox',{name:'訊息',exact:true}).fill('週末要一起出門嗎？');
  await a.getByRole('button',{name:'送出',exact:true}).click();
  await expect(a.getByText('週末要一起出門嗎？')).toBeVisible();
  await expect(a.getByText('可以提議：',{exact:false})).toHaveCount(0);
  expect(analysisRequests).toBe(0);
  await a.getByRole('button',{name:'選取訊息',exact:true}).click();
  await a.getByRole('checkbox',{name:'選取這則訊息'}).check();
  await a.getByRole('button',{name:'以選取的訊息喬一下'}).click();
  await expect(a.getByLabel('要達到的目標與必要條件')).toHaveValue('週末要一起出門嗎？');
  await a.getByLabel('想一起完成什麼？').fill('安排週末接送');
  await a.getByLabel('要達到的目標與必要條件').fill('需要６個座位');
  await a.getByRole('button',{name:'從描述填入目標'}).click();
  await expect(a.getByLabel('資源名稱')).toHaveValue('座位');
  await expect(a.getByLabel('需要的總量')).toHaveValue('6');
  await a.getByRole('button',{name:'預覽提議'}).click();
  await expect(a.getByText('送出即表示你本人同意開始合作。')).toBeVisible();
  await a.getByRole('button',{name:'送出提議'}).click();
  await expect(a.getByText(/等待同意/)).toBeVisible();
  await b.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(b.getByRole('heading',{name:'安排週末接送'})).toBeVisible();
  await b.getByRole('button',{name:'稍後決定'}).click();
  await expect(b.getByRole('button',{name:'同意開始合作'})).toHaveCount(0);
  expect(accepted).toBe(false);
  await b.getByRole('textbox',{name:'訊息',exact:true}).fill('我先確認一下時間。');
  await b.getByRole('button',{name:'送出',exact:true}).click();
  await expect(b.getByText('我先確認一下時間。')).toBeVisible();
  await b.getByRole('button',{name:'重新查看提議'}).click();
  await b.getByRole('button',{name:'同意開始合作'}).click();
  await expect(b.getByText(/合作已開始/)).toBeVisible();
  await a.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(a.getByText(/合作已開始/)).toBeVisible();
  await expect(a.getByText('我先確認一下時間。')).toBeVisible();
  for(const [index,page] of [a,b].entries()){
   await page.getByRole('button',{name:'打開合作'}).click();
   const suggested=6-index*3;
   await page.getByRole('button',{name:`看看能否提供 ${suggested} 份`}).click();
   await expect(page.getByLabel('我有多少份？')).toHaveValue(String(suggested));
   await expect(page.getByRole('checkbox',{name:'分享這次填寫的條件，供群組產生方案'})).not.toBeChecked();
   await page.getByLabel('我有多少份？').fill('3');
   await page.getByRole('checkbox',{name:'分享這次填寫的條件，供群組產生方案'}).check();
   await page.getByRole('button',{name:'確認分享'}).click();
  }
  await b.getByRole('button',{name:'選擇此方案'}).click();
  await b.getByRole('button',{name:'本人確認此方案'}).click();
  await a.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await a.getByRole('button',{name:'本人確認此方案'}).click();
  await a.getByRole('button',{name:'回報我已履行'}).click();
  await b.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await b.getByRole('button',{name:'回報我已履行'}).click();
  const history=b.getByRole('button',{name:/合作紀錄/});
  await expect(history).toBeVisible();
  await history.click();
  await expect(b.getByText('合作已完成')).toBeVisible();
  await b.getByRole('button',{name:'查看完成紀錄'}).click();
  await expect(b.getByText('所有受影響的成員均已回報履行。')).toBeVisible();
  await expect(b.getByText(/這裡不會扣款/)).toBeVisible();
  await b.getByRole('button',{name:'留下打賞意願'}).click();
  await expect(b.getByText('已記錄你的打賞意願，沒有扣款。')).toBeVisible();
  expect(rewards).toEqual(new Set([bob]));
  for(const page of [a,b])expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 } finally {
  await Promise.all([aContext.close(),bContext.close()]);
 }
});
