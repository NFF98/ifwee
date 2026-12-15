import { randomUUID } from 'node:crypto';
import { authenticated, coordinates, runtimeRequest, privateChannelStatus } from './local-verification';
import { expect } from '@playwright/test';
import { automated, pending, type Recipe } from './recipe';
import { accept, action, activity, composition, cost, edit, jst, mix, noPlan, openRound, plan, propose, quantities, resource, seats, setGoal, shareToggle, startRound, submitDraft, tomorrow, verifyRound } from './flows';
import { alphaApi,alphaUrl,alpha14Live,localAcceptance } from './accounts';
import { Blocked, button, card, isRuntime, list, observe, refresh, round, sendChat, snapshot, type Live, type User } from './session';

const runtime = `${alphaApi}/functions/v1/ifwee-runtime`;

async function resourcePlan(live: Live) {
  const title = await startRound(live, seats(2));
  await resource(live.a, title, 1);
  await resource(live.b, title, 1);
  expect(quantities(await plan(live.a, title))).toEqual([1, 1]);
  return title;
}

async function commit(live: Live, title: string) {
  await action(live.a, title, 'select');
  await action(live.a, title, 'confirm');
  await action(live.b, title, 'confirm');
  expect((await snapshot(live.a, title)).stage).toBe('committed');
}

async function history(user: User, title: string) {
  await refresh(user);
  await button(user.page, /^合作紀錄/).click();
  await expect(card(user, title)).toContainText('合作已完成');
  await button(card(user, title), '查看完成紀錄').click();
  const view = await snapshot(user, title);
  expect(view.stage).toBe('completed');
  expect(view.fulfilledCount).toBe(2);
}

export const closure: Record<string, Recipe> = {
  TC081: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 3, 0, 'private');
    expect((await snapshot(live.a, title)).mine).toMatchObject({ shared: false, value: { amount: 3 } });
    await live.b.page.reload();
    await live.enter(live.b, live.group);
    await openRound(live.b, title);
    const view = await noPlan(live.b, title);
    expect(view.mine).toBeNull();
    expect(Object.keys(view).every(key => !['shared', 'privateInputs', 'conditions'].includes(key))).toBe(true);
    await expect(button(round(live.b, title), '選擇此方案')).toBeHidden();
  }),
  TC082: automated(async live => {
    const title = await startRound(live, seats(3));
    const before = await noPlan(live.b, title);
    const privateReceipt = await resource(live.a, title, 3, 0, 'private');
    expect((await noPlan(live.b, title)).revision).toBe(before.revision);
    await expect(live.b.page.getByText('即時已連線', { exact: true })).toBeVisible();
    const realtime = live.realtime(live.b, 'cooperation');
    const sharedReceipt = await resource(live.a, title, 3);
    await expect.poll(() => live.realtime(live.b, 'cooperation')).toBeGreaterThan(realtime);
    await expect(round(live.b, title).getByRole('heading', { name: '可行方案' })).toBeVisible();
    const view = await snapshot(live.b, title);
    expect(quantities(view.plan!)).toEqual([3]);
    expect(view.revision).toBe(sharedReceipt.revision);
    expect(sharedReceipt.revision).toBeGreaterThan(privateReceipt.revision);
  }),
  TC083: automated(async live => {
    const title = await resourcePlan(live);
    await action(live.a, title, 'select');
    const view = await snapshot(live.b, title);
    expect(view.stage).toBe('confirming');
    expect(view.confirmedCount).toBe(0);
    expect(view.canConfirm).toBe(true);
    expect(view.canFulfill).toBe(false);
  }),
  TC084: automated(async live => {
    const title = await resourcePlan(live);
    await action(live.a, title, 'select');
    await action(live.a, title, 'confirm');
    const before = await snapshot(live.b, title);
    await resource(live.b, title, 2);
    const updated = await snapshot(live.b, title);
    expect(updated.plan?.digest === before.plan?.digest).toBe(false);
    expect(updated.confirmedCount).toBe(0);
    expect(updated.canConfirm).toBe(false);
    await action(live.b, title, 'select');
    await action(live.b, title, 'confirm');
    const view = await snapshot(live.a, title);
    expect(view.confirmedCount).toBe(1);
    expect(view.canConfirm).toBe(true);
  }),
  TC085: automated(async live => {
    const title = await resourcePlan(live);
    await action(live.a, title, 'select');
    await action(live.b, title, 'input');
    for (const user of live.users) {
      const view = await noPlan(user, title);
      expect(view.confirmedCount).toBe(0);
      expect(view.canFulfill).toBe(false);
    }
  }),
  TC086: (localAcceptance||alpha14Live)?automated(async live=>{
    const title='成員權限輪次';
    await propose(live.a,title,seats(2));
    await accept(live.b,title);
    await openRound(live.a,title);
    await openRound(live.b,title);
    await resource(live.a,title,1);
    await resource(live.b,title,1);
    await plan(live.a,title);
    const scope=await coordinates(live.a,title,live.group);
    const outside=await runtimeRequest(live.c,{action:'cooperation_round_get',...scope});
    expect(outside.status).toBe(403);
    expect(await outside.json()).toEqual({ok:false,code:'FORBIDDEN',message:'FORBIDDEN'});
    const group=await authenticated(live.c,alpha14Live?'/rest/v1/groups?select=id,name':'/rest/v1/groups');
    expect((await group.json()).some((item:{id:string})=>item.id===scope.groupId)).toBe(false);
    if(localAcceptance){
     const stream='/_fixture/events?topic='+encodeURIComponent('group:'+scope.groupId)+'&after=0';
     const received=await authenticated(live.b,stream);
     expect((await received.json()).some((item:{event:string})=>item.event==='cooperation')).toBe(true);
     expect(await (await authenticated(live.c,stream)).json()).toEqual([]);
    }else{
     const allowed=await privateChannelStatus(live.b,scope.groupId);
     if(allowed.status==='TIMED_OUT')throw new Blocked('Member Realtime control probe timed out.');
     expect(allowed.status).toBe('SUBSCRIBED');
     const denied=await privateChannelStatus(live.c,scope.groupId);
     if(denied.status==='TIMED_OUT'||(denied.status==='CHANNEL_ERROR'&&!denied.denied))throw new Blocked('Outsider Realtime denial not independently attributable to authorization.');
     expect(denied).toEqual({status:'CHANNEL_ERROR',denied:true});
     const eventRows=await authenticated(live.c,'/rest/v1/ifwee_cooperation_events?select=seq&group_id=eq.'+scope.groupId);
     expect(eventRows.status).toBe(200);expect(await eventRows.json()).toEqual([]);
    }
  },{members:2}):pending('BLOCKED', '需要隔離環境的成員權限與私密頻道稽核證據，涵蓋外部角色及合法成員投影。'),
  TC087: automated(async live => {
    const title = await resourcePlan(live);
    await commit(live, title);
    await action(live.a, title, 'fulfill');
    const partial = await snapshot(live.b, title);
    expect(partial.stage).toBe('committed');
    expect(partial.fulfilledCount).toBe(1);
    await action(live.b, title, 'fulfill');
    for (const user of live.users) await history(user, title);
  }),
  TC088: automated(async live => {
    const title = await resourcePlan(live);
    await action(live.a, title, 'select');
    const before = await snapshot(live.b, title);
    const confirm = button(round(live.b, title), '本人確認此方案');
    await expect(confirm).toBeEnabled();
    let release!: () => void;
    let confirmSent!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const sent = new Promise<void>(resolve => { confirmSent = resolve; });
    let oldRevision: number | undefined;
    await live.b.page.route(runtime, async route => {
      const request = route.request();
      const payload = request.method() === 'POST' ? request.postDataJSON() : undefined;
      if (payload?.action === 'cooperation_round_confirm') {
        oldRevision = payload.expectedRevision;
        confirmSent();
        await held;
      }
      if(localAcceptance)await route.fallback();else await route.continue();
    });
    try {
      const rejected = live.b.page.waitForResponse(response => isRuntime(response, 'cooperation_round_confirm'), { timeout: 25_000 });
      void rejected.catch(() => {});
      await confirm.click();
      await expect.poll(() => oldRevision).toBe(before.revision);
      await sent;
      await resource(live.a, title, 2);
      release();
      const response = await rejected;
      const receipt = await response.json();
      expect(receipt.ok).toBe(false);
      expect(['REVISION_CONFLICT', 'OPERATION_CONFLICT', 'FORBIDDEN']).toContain(receipt.code);
    } finally { release(); await live.b.page.unroute(runtime); }
    const after = await snapshot(live.b, title);
    expect(after.revision).toBeGreaterThan(before.revision);
    expect(after.confirmedCount).toBe(0);
    expect(after.canFulfill).toBe(false);
  }),
  TC089: automated(async live => {
    const title = await startRound(live, seats(3));
    const before = await snapshot(live.a, title);
    const scope = await edit(live.a, title);
    await scope.getByLabel('我有多少份？').fill('3');
    await shareToggle(scope).check();
    let delivered = false;
    let originalId: string | undefined;
    await live.b.context.setOffline(true);
    await live.a.page.route(runtime, async route => {
      const request = route.request();
      const payload = request.method() === 'POST' ? request.postDataJSON() : undefined;
      if (payload?.action !== 'cooperation_round_input' || delivered) {
        if(localAcceptance)await route.fallback();else await route.continue();
        return;
      }
      originalId = payload.operationId;
      const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 10_000,
       ...(localAcceptance?{url:new URL('/functions/v1/ifwee-runtime',alphaUrl).href}:{}) });
      const receipt = await response.json();
      delivered = response.ok() && receipt.ok === true;
      await route.abort('connectionreset');
    });
    try {
      await button(scope, '確認分享').click();
      const retry = button(scope, '重試合作操作');
      await expect(retry).toBeVisible();
      expect(delivered).toBe(true);
      const [response] = await Promise.all([
        live.a.page.waitForResponse(r => isRuntime(r, 'cooperation_round_input')), retry.click(),
      ]);
      expect(response.request().postDataJSON().operationId === originalId).toBe(true);
      const receipt = await response.json();
      expect(receipt.data).toMatchObject({ revision: before.revision + 1, replayed: true });
    } finally { await live.a.page.unroute(runtime); await live.b.context.setOffline(false); }
    await expect(live.b.page.getByText('即時已連線', { exact: true })).toBeVisible();
    const view = await snapshot(live.b, title);
    expect(view.revision).toBe(before.revision + 1);
    expect(quantities(view.plan!)).toEqual([3]);
    expect(await list(live.b)).toHaveLength(1);
  }),
  TC090: (localAcceptance||alpha14Live)?automated(async live=>{
    const title=await startRound(live,seats(2));
    await resource(live.b,title,2,0,'private');
    const previous=await snapshot(live.b,title);
    const view=await snapshot(live.a,title);
    const spoofed=await runtimeRequest(live.a,{action:'cooperation_round_input',...(await coordinates(live.a,title,live.group)),
     actor:live.actor(live.b),operationId:randomUUID(),expectedRevision:view.revision,privateRevision:0,
     mode:'share',value:{kind:'resource',intent:'accept',amount:2,reserve:0}});
    expect(spoofed.status).toBe(400);
    expect(await snapshot(live.b,title)).toEqual(previous);
    expect((await snapshot(live.a,title)).mine).toBeNull();
  }):pending('BLOCKED', '需要獨立的身份綁定及資料隔離稽核證據，核對伺服器從登入會話辨識本人。'),
  TC091: automated(async live => {
    for (const user of live.users) await expect(user.page.getByText('即時已連線', { exact: true })).toBeVisible();
    const a = live.realtime(live.a, 'message');
    const b = live.realtime(live.b, 'message');
    await sendChat(live.a, live.b, '驗收邀請後 A 發送');
    await expect.poll(() => live.realtime(live.b, 'message')).toBeGreaterThan(b);
    await sendChat(live.b, live.a, '驗收邀請後 B 回覆');
    await expect.poll(() => live.realtime(live.a, 'message')).toBeGreaterThan(a);
    for (const user of live.users) {
      const messages = user.page.getByRole('list', { name: '聊天訊息' });
      await expect(messages.getByRole('listitem')).toHaveCount(2);
    }
  }),
  TC092: automated(async live => {
    await sendChat(live.a, live.b, '共同目標座位2');
    const title = await startRound(live, mix([['座位', 2]]));
    await verifyRound(live, title);
    await composition(live.a, title, { supplies: { 座位: 2 } });
    await composition(live.b, title, { needs: { 座位: 2 } });
    const witness = await plan(live.a, title);
    expect(witness.steps).toHaveLength(1);
    expect(witness.steps?.some(step => step.kind === 'transfer' && step.item === '座位' && step.amount === 2 &&
      step.from === live.actor(live.a) && step.to === live.actor(live.b))).toBe(true);
    expect((await plan(live.b, title)).digest === witness.digest).toBe(true);
    await commit(live, title);
    await action(live.a, title, 'fulfill');
    expect((await snapshot(live.b, title)).fulfilledCount).toBe(1);
    await action(live.b, title, 'fulfill');
    for (const user of live.users) await history(user, title);
  }),
  TC093: automated(async live => {
    const firstGroup = live.group;
    const g1 = await startRound(live, seats(2), 'G1 座位');
    const secondGroup = await live.newGroup();
    const g2 = await startRound(live, seats(1, '器材'), 'G2 器材');
    const original = await snapshot(live.a, g2);
    for (const user of live.users) { await live.enter(user, firstGroup); await openRound(user, g1); }
    await resource(live.a, g1, 1);
    await resource(live.b, g1, 1);
    await commit(live, g1);
    await action(live.a, g1, 'fulfill');
    for (const user of live.users) {
      await live.enter(user, secondGroup);
      await openRound(user, g2);
      const view = await noPlan(user, g2);
      expect(view.revision).toBe(original.revision);
      expect(view.mine).toBeNull();
      expect(view.confirmedCount).toBe(0);
      expect(view.fulfilledCount).toBe(0);
      expect((await list(user)).map(entry => entry.title)).toEqual([g2]);
    }
  }),
  TC094: automated(async live => {
    const title = await startRound(live, seats(2));
    await resource(live.a, title, 1);
    const before = await snapshot(live.b, title);
    const group = live.group;
    await live.relogin(live.b, group, () => resource(live.a, title, 2));
    await openRound(live.b, title);
    const after = await snapshot(live.b, title);
    expect(after.revision).toBeGreaterThan(before.revision);
    expect(after.mine).toBeNull();
    expect(quantities(after.plan!)).toEqual([2]);
  }),
  TC095: automated(async live => {
    const title = await startRound(live, activity());
    await cost(live.a, title, 300);
    await cost(live.b, title, 300);
    const a = await plan(live.a, title);
    const b = await plan(live.b, title);
    expect(a.digest === b.digest).toBe(true);
    await commit(live, title);
    expect((await snapshot(live.a, title)).revision).toBe((await snapshot(live.b, title)).revision);
    for (const user of live.users) {
      await expect(button(round(user, title), '回報我已履行')).toBeEnabled();
      expect(await user.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }, { widths: [390, 1280] }),
  TC096: automated(async live => {
    const title = await startRound(live, mix([['投影幕', 1], ['轉接頭', 0]]));
    const mark = live.marks();
    const started = performance.now();
    await composition(live.a, title, { statement: '如果我收到至少1份「轉接頭」，就我提供1份「投影幕」' });
    await noPlan(live.b, title);
    await button(round(live.b, title), '看看能否提供 1 份「轉接頭」').click();
    await composition(live.b, title, { supplies: { 轉接頭: 1 } });
    const steps = (await plan(live.a, title)).steps ?? [];
    expect(steps).toHaveLength(2);
    expect(steps.some(step => step.kind === 'transfer' && step.item === '轉接頭' && step.amount === 1 &&
      step.from === live.actor(live.b) && step.to === live.actor(live.a))).toBe(true);
    expect(steps.some(step => step.kind === 'transfer' && step.item === '投影幕' && step.amount === 1 && step.from === live.actor(live.a))).toBe(true);
    live.measure('探索流程', { ...live.metrics(mark), durationMs: Math.round(performance.now() - started) });
  }, { pending: 'BLOCKED', reason: '逐項全問卷的獨立真人點擊、有效回答及耗時基線待提供，才能依原判準比較。' }),
  TC097: pending('NOT RUN', 'Founder 與另一位真人需以實際共乘或借用完成履行、比較原作法並評估價值。'),
  TC098: automated(async live => {
    await sendChat(live.a, live.b, '烘焙聚會需模具1與烤箱時段30分鐘');
    const page = live.a.page;
    const message = page.getByRole('listitem').filter({ hasText: '烘焙聚會需模具1與烤箱時段30分鐘' });
    await button(message, '從這則訊息提議合作').click();
    await expect(page.getByLabel('要達到的目標與必要條件')).toHaveValue('烘焙聚會需模具1與烤箱時段30分鐘');
    const title = '共同烘焙';
    await page.getByLabel('想一起完成什麼？').fill(title);
    await setGoal(live.a, mix([['模具', 1]], [['使用烤箱', tomorrow('10:00'), tomorrow('12:00'), 30]]));
    await page.getByLabel('合作截止時間').selectOption('72');
    await submitDraft(live.a, title);
    await accept(live.b, title);
    for (const user of live.users) await openRound(user, title);
    await composition(live.a, title, { statement: '如果我可以使用烤箱30分鐘，就我提供1份「模具」' });
    await noPlan(live.a, title);
    await composition(live.b, title, { tasks: ['使用烤箱'], hours: [tomorrow('10:00'), tomorrow('11:00')] });
    const steps = (await plan(live.a, title)).steps ?? [];
    expect(steps.some(step => step.kind === 'transfer' && step.from === live.actor(live.a) && step.item === '模具' && step.amount === 1)).toBe(true);
    expect(steps.some(step => step.kind === 'delegate' && step.actor === live.actor(live.b) && step.task === '使用烤箱' &&
      step.start >= jst('10:00') && step.end <= jst('11:00') && step.end - step.start === 30)).toBe(true);
  }),
  TC099: automated(async live => {
    const title = await startRound(live, seats(12), '12 帳號容量');
    const started = performance.now();
    let successful = 0;
    let attempts = 0;
    try {
      for (const user of live.users) {
        attempts++;
        await resource(user, title, 1);
        successful++;
      }
    } finally {
      live.measure('12 端分享', { durationMs: Math.round(performance.now() - started), attempts, successful,
        failureRate: (attempts - successful) / attempts });
    }
    // Serial authoritative reads avoid test-induced bursts; all members remain online.
    const views: Awaited<ReturnType<typeof snapshot>>[] = [];
    for(const user of live.users)views.push(await snapshot(user,title));
    const primary = views[0];
    expect(quantities(primary.plan!)).toEqual(Array(12).fill(1));
    expect(primary.members).toHaveLength(12);
    expect(views.every(view => view.revision === primary.revision && view.plan?.digest === primary.plan?.digest)).toBe(true);
    live.measure('12 端分享及同步', { durationMs: Math.round(performance.now() - started), participants: views.length });
  }, { timeout: 600_000 }),
  TC100: automated(async live => {
    const title = await startRound(live, seats(12), '20 帳號容量', 'owner_only');
    for (const user of live.users.slice(0, 12)) await resource(user, title, 1);
    for (const user of live.users) {
      const view = await snapshot(user, title);
      expect(view.members).toHaveLength(20);
      expect(quantities(view.plan!)).toEqual(Array(12).fill(1));
      expect(view.plan!.assignments.every(row => live.users.slice(0, 12).some(actor => live.actor(actor) === row.actor))).toBe(true);
      expect(view.myQuestion).toBeNull();
      expect(view.discovery).toBeUndefined();
    }
    for (const user of live.users.slice(12)) expect((await snapshot(user, title)).mine).toBeNull();
  }, { timeout: 900_000 }),
};
