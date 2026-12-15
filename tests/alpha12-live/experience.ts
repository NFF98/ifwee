import { expect, type Locator, type Page } from '@playwright/test';
import {localAcceptance,alpha13Acceptance,alpha14Live,proposalEntry} from './accounts';
import {control,coordinates,registryCases} from './local-verification';
import { automated, pending, type Recipe } from './recipe';
import { action, accept, activity, composition, cost, draft, edit, jst, mix, noPlan, openRound, pickup, plan, propose, quantities, resource, seats, setGoal, shareToggle, startRound, statement, submitDraft, submitInput, tomorrow, verifyRound, type Goal } from './flows';
import { button, card, list, observe, refresh, round, sendChat, snapshot, type Live, type User } from './session';

const suggestion = (user: User) => button(user.page, '預覽合作提議');
const help = (user: User, title: string) => round(user, title).getByRole('region', { name: '自願協助' });
const question = (user: User, title: string) => round(user, title).getByRole('region', { name: '需要你確認' });
const conditionalItems = mix([['投影幕', 1], ['轉接頭', 0], ['備用線', 0]]);
const free = '如果有人免費接送，我就參加';
const projector = (conjunction: string) => `如果我收到至少1份「轉接頭」${conjunction}我取得至少1份「備用線」，就我提供1份「投影幕」`;
const reverseGoal = mix([['投影幕', 1], ['轉接頭', 0]]);
const reversePromise = '如果我收到至少1份「轉接頭」，就我提供1份「投影幕」';

async function pair(live: Live, a: string, b: string) {
  await sendChat(live.a, live.b, a);
  await sendChat(live.b, live.a, b);
}

async function noProposal(live: Live) {
  for (const user of live.users) {
    await expect(button(user.page, proposalEntry)).toBeEnabled();
    expect(await list(user)).toHaveLength(0);
  }
}

async function noHorizontalOverflow(user: User) {
  expect(await user.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function keyboard(page: Page, control: Locator, key = 'Enter') {
  await expect(control).toBeVisible();
  for (let index = 0; index < 90; index++) {
    if (await control.evaluate(element => element === document.activeElement)) {
      await expect(control).toBeFocused();
      await page.keyboard.press(key);
      return;
    }
    await page.keyboard.press('Tab');
  }
  // Retain the original keyboard assertion; report only static control metadata.
  const details=await control.evaluate(element=>({
    tag:element.tagName,
    disabled:element.matches(':disabled')||element.getAttribute('aria-disabled')==='true',
    tabIndex:(element as HTMLElement).tabIndex,
    hidden:!!element.closest('[hidden],[inert]'),
    focused:element===document.activeElement,
  }));
  throw new Error('使用 Tab 無法移至指定控制項。 '+String(control)+' '+JSON.stringify(details));
}

async function unsupported(live: Live, phrase: string, hint: RegExp, goal: Goal = pickup) {
  const title = await startRound(live, goal);
  const scope = await statement(live.b, title, phrase);
  await expect(scope.getByText(hint)).toBeVisible();
  await expect(button(scope, '僅保存給自己')).toBeDisabled();
  expect((await snapshot(live.b, title)).mine).toBeNull();
  await noPlan(live.a, title);
}

export const experience: Record<string, Recipe> = {
  TC001: automated(async live => {
    await pair(live, '今天好冷', '是啊');
    await expect(suggestion(live.a)).toBeHidden();
    await expect(suggestion(live.b)).toBeHidden();
    await noProposal(live);
  }),
  TC002: automated(async live => {
    await pair(live, '週末活動需要6個座位', '一起想辦法');
    if(alpha13Acceptance){
      await expect(suggestion(live.a)).toBeHidden();
      await button(live.a.page,'從這則訊息提議合作').click();
      await button(live.a.page,'預覽分析範圍').click();
      await button(live.a.page,'同意分析選取的訊息').click();
      await button(live.a.page,'使用草稿中的 6 份「座位」').click();
    }else await suggestion(live.a).click();
    await expect(live.a.page.getByLabel('要協調哪一件事？')).toHaveValue('resource');
    await expect(live.a.page.getByLabel('資源名稱')).toHaveValue('座位');
    await expect(live.a.page.getByLabel('需要的總量')).toHaveValue('6');
    expect(await list(live.b)).toHaveLength(0);
  }),
  TC003: automated(async live => {
    const page = live.a.page;
    await draft(live.a, '座位協調', '需要6個座位');
    await button(page, '從描述填入目標').click();
    await button(page, '預覽提議').click();
    await expect(page.getByText('需要 6 份「座位」')).toBeVisible();
    await button(page, '修改提議').click();
    await page.getByLabel('需要的總量').fill('7');
    await button(page, '預覽提議').click();
    await expect(page.getByText('需要 7 份「座位」')).toBeVisible();
    expect(await list(live.b)).toHaveLength(0);
  }),
  TC004: automated(async live => {
    await sendChat(live.a, live.b, '2 人聚餐，總費用600元');
    if(alpha13Acceptance){
      await expect(suggestion(live.a)).toBeHidden();
      await button(live.a.page,'從這則訊息提議合作').click();
      await button(live.a.page,'預覽分析範圍').click();
      await button(live.a.page,'同意分析選取的訊息').click();
      await button(live.a.page,'使用草稿中的 2 人、總費用 600 元').click();
    }else await suggestion(live.a).click();
    await expect(live.a.page.getByLabel('要協調哪一件事？')).toHaveValue('activity');
    await expect(live.a.page.getByLabel('全部費用（整數）')).toHaveValue('600');
    await expect(live.a.page.getByLabel('最少參與人數')).toHaveValue('2');
  }),
  TC005: automated(async live => {
    await sendChat(live.a, live.b, '兩人需30分鐘共同討論');
    await draft(live.a, '共同討論', '兩人需30分鐘共同討論');
    await setGoal(live.a, { kind: 'meeting', start: tomorrow('10:00'), end: tomorrow('12:00'), duration: 30 });
    await live.a.page.getByLabel('合作截止時間').selectOption('72');
    await button(live.a.page, '預覽提議').click();
    await expect(live.a.page.getByText(/全員一起安排 30 分鐘/)).toBeVisible();
  }),
  TC006: automated(async live => {
    await propose(live.a, '尚待同意', seats(2));
    const b = await live.relogin(live.b, live.group);
    await expect(card(b, '尚待同意')).toContainText('等待同意');
    const entries = await list(b);
    expect(entries.map(entry => ({ status: entry.status, active: Boolean(entry.roundId) }))).toEqual([{ status: 'pending', active: false }]);
    await sendChat(b, live.a, '先繼續聊天');
  }),
  TC007: automated(async live => {
    const title = await startRound(live, seats(2));
    await verifyRound(live, title);
    for (const user of live.users) await expect(round(user, title)).toContainText('共同需要 2 份「座位」');
  }),
  TC008: automated(async live => {
    await pair(live, '不要辦聚餐了，只是聊天', '了解');
    for (const user of live.users) await expect(suggestion(user)).toBeHidden();
    await noProposal(live);
  }),
  TC009: automated(async live => {
    await pair(live, '我有3個座位', '明天要買5本書');
    for (const user of live.users) {
      await expect(suggestion(user)).toBeHidden();
      expect(await list(user)).toHaveLength(0);
    }
  }),
  TC010: automated(async live => {
    await pair(live, '需要2個帳篷，也要安排30分鐘會議', '同意');
    const page = live.a.page;
    const meetingOption = button(page, /30\s*分鐘.*會議|會議.*30\s*分鐘/);
    const tentOption = button(page, /2\s*(份|個).*帳篷|帳篷.*2\s*(份|個)/);
    const combined = page.getByText(/帳篷.*(?:與|並且|及).*30\s*分鐘.*會議/, { exact: false })
      .filter({ hasNot: page.getByRole('button', { name: '從這則訊息提議合作' }) });
    // A raw chat message is never treated as a system proposal.
    const recommendation = page.locator('.chat .notice').filter({ has: suggestion(live.a) });
    if(alpha13Acceptance){
      await expect(suggestion(live.a)).toBeHidden();
      await button(page,'從這則訊息提議合作').click();
      await setGoal(live.a,seats(2,'帳篷'));
    }else{
      await expect(meetingOption.or(recommendation.locator(combined)).first()).toBeVisible();
      if (await tentOption.isVisible()) await tentOption.click();
      else await suggestion(live.a).click();
    }
    await expect(page.getByLabel('要協調哪一件事？')).toHaveValue('resource');
    await expect(page.getByLabel('資源名稱')).toHaveValue('帳篷');
    await expect(page.getByLabel('需要的總量')).toHaveValue('2');
    await page.getByLabel('想一起完成什麼？').fill('只協調帳篷');
    await submitDraft(live.a, '只協調帳篷');
    await accept(live.b, '只協調帳篷');
    await openRound(live.a, '只協調帳篷');
    const view = await snapshot(live.a, '只協調帳篷');
    expect(view.goal).toEqual({ kind: 'resource', name: '帳篷', amount: 2 });
    expect(await list(live.a)).toHaveLength(1);
  }),
  TC011: automated(async live => {
    const title = await startRound(live, pickup);
    const scope = await statement(live.b, title, free);
    await expect(scope.getByRole('group', { name: '符合下列條件，我願意參加' })).toContainText('我收到至少 1 份「免費接送」');
    await submitInput(live.b, title, true);
    expect((await snapshot(live.a, title)).mine).toBeNull();
    await edit(live.b, title);
    await submitInput(live.b, title);
    expect((await snapshot(live.b, title)).mine).toMatchObject({ shared: true, value: { condition: { participation: true, alternatives: [[{ item: 0, count: 1 }]] } } });
    await noPlan(live.a, title);
  }),
  TC012: automated(async live => {
    const title = await startRound(live, activity());
    const scope = await statement(live.a, title, '若我的分攤不超過300元，我就參加');
    await expect(scope.getByLabel('我最多願意分攤多少？')).toHaveValue('300');
    await submitInput(live.a, title);
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ intent: 'conditional', maxCost: 300 });
    await cost(live.b, title, 300);
    expect(quantities(await plan(live.b, title))).toEqual([300, 300]);
  }),
  TC013: automated(async live => {
    const title = await startRound(live, conditionalItems);
    await composition(live.a, title, { statement: projector('或') });
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ condition: { alternatives: [[{ item: 1, count: 1 }], [{ item: 2, count: 1 }]] } });
    await composition(live.b, title, { supplies: { 備用線: 1 } });
    expect((await plan(live.b, title)).steps).toEqual(expect.arrayContaining([expect.objectContaining({ item: '備用線', amount: 1 }), expect.objectContaining({ item: '投影幕', amount: 1 })]));
  }),
  TC014: automated(async live => {
    const title = await startRound(live, conditionalItems);
    await composition(live.a, title, { statement: projector('且') });
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ condition: { alternatives: [[{ item: 1, count: 1 }, { item: 2, count: 1 }]] } });
    await composition(live.b, title, { supplies: { 轉接頭: 1 } });
    await noPlan(live.b, title);
    await composition(live.b, title, { supplies: { 備用線: 1 } });
    expect((await plan(live.b, title)).steps).toHaveLength(3);
  }),
  TC015: automated(async live => {
    const title = await startRound(live, seats(2));
    await live.a.page.bringToFront();
    await (await edit(live.a, title)).getByLabel('我有多少份？').fill('4');
    await round(live.a, title).getByLabel('我要為自己保留多少份？').fill('2');
    await submitInput(live.a, title);
    expect(quantities(await plan(live.a, title))).toEqual([2]);
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ amount: 4, reserve: 2 });
  }),
  TC016: automated(live => unsupported(live, '我可能有投影幕', /無法辨識|多種解讀/, mix([['投影幕', 1]]))),
  TC017: automated(async live => {
    const title = await startRound(live, mix([['投影幕', 2]]));
    const text = '我提供1份「投影幕」';
    const scope = await statement(live.a, title, text);
    await expect(scope.getByLabel(/什麼情況下你願意/)).toHaveValue(text);
    const amount = scope.getByRole('group', { name: '投影幕', exact: true }).getByLabel('我有多少？');
    await expect(amount).toHaveValue('1');
    await amount.fill('2');
    await submitInput(live.a, title);
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ supplies: [{ item: 0, count: 2 }] });
  }),
  TC018: automated(async live => {
    const title = await startRound(live, pickup);
    const scope = await statement(live.b, title, '要是不用付車錢而且有人載我，我才願意出席');
    const accepted = scope.getByRole('group', { name: '符合下列條件才願意參加' });
    const refusal = scope.getByText(/無法辨識|無法驗證|多種解讀/);
    await expect(accepted.or(refusal)).toBeVisible();
    if (await refusal.isVisible()) {
      await expect(button(scope, '僅保存給自己')).toBeDisabled();
      throw new Error('安全拒答通過，語意改寫未被正確理解。');
    }
    await expect(accepted).toContainText('我收到至少 1 份「免費接送」');
    await submitInput(live.b, title);
    expect((await snapshot(live.b, title)).mine?.value).toMatchObject({ condition: { implication: 'necessary', participation: true, alternatives: [[{ item: 0, count: 1 }]] } });
  }),
  TC019: automated(live => unsupported(live, '就算有人免費接送，我也不參加', /無法辨識|多種解讀|請修改/)),
  TC020: automated(live => unsupported(live, '免費接送而且餐費不超過200元才參加', /無法驗證|無法辨識|多種解讀/)),
  TC021: automated(async live => {
    const title = await startRound(live, seats(2));
    await noPlan(live.b, title);
    await expect(button(help(live.b, title), '看看能否提供 2 份')).toBeVisible();
    expect((await snapshot(live.b, title)).mine).toBeNull();
  }),
  TC022: automated(async live => {
    const title = await startRound(live, reverseGoal);
    await composition(live.a, title, { statement: reversePromise });
    await noPlan(live.b, title);
    await expect(button(help(live.b, title), '看看能否提供 1 份「轉接頭」')).toBeVisible();
    await expect(button(help(live.b, title), /投影幕/)).toBeHidden();
  }),
  TC023: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 3);
    expect(quantities(await plan(live.b, title))).toEqual([3]);
    await expect(help(live.b, title)).toBeHidden();
    await expect(question(live.b, title)).toBeHidden();
  }),
  TC024: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 1);
    await resource(live.b, title, 2, 0, 'conditional');
    await action(live.b, title, 'answer');
    await live.b.page.reload();
    await live.enter(live.b, live.group);
    await openRound(live.b, title);
    const after = await noPlan(live.b, title);
    expect(after.myQuestion).toBeNull();
    expect(after.mine?.value).toMatchObject({ intent: 'decline' });
    await expect(question(live.b, title)).toBeHidden();
  }),
  TC025: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 1);
    await resource(live.b, title, 2, 0, 'conditional');
    await action(live.b, title, 'defer');
    expect((await noPlan(live.b, title)).mine?.value).toMatchObject({ intent: 'conditional' });
    expect(JSON.stringify(await noPlan(live.a, title))).not.toContain('deferredRevision');
    await expect(round(live.a, title).getByText(/暫不回答|私人原因/)).toBeHidden();
  }),
  TC026: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 1);
    await resource(live.b, title, 2, 0, 'conditional', false);
    expect((await noPlan(live.b, title)).myQuestion).toBeNull();
    const scope = await edit(live.b, title);
    await shareToggle(scope).check();
    await scope.getByRole('checkbox', { name: '只有當答案影響方案時問我' }).check();
    await scope.getByLabel(/從何時起可以問我/).fill(tomorrow('10:00'));
    await scope.getByLabel(/最晚何時可以問我/).fill(tomorrow('11:00'));
    await submitInput(live.b, title);
    const outside=await noPlan(live.b,title);
    expect(outside.myQuestion).toBeNull();
    if(alpha14Live){
     // Preserve the original tomorrow 10–11 outside-window assertion.
     // Repeat the same boundary law with a short, real server-clock window.
     // No test clock, server clock override, simulated passage or fake PASS.
     const serverNow=outside.inquiryRefresh?.serverNow;
     expect(typeof serverNow).toBe('number');
     const begin=Math.ceil((serverNow!+45_000)/60_000)*60_000,end=begin+60_000;
     const field=async(ms:number)=>live.b.page.evaluate(time=>{
      const d=new Date(time);return new Date(time-d.getTimezoneOffset()*60_000).toISOString().slice(0,16);
     },ms);
     const next=await edit(live.b,title);
     await shareToggle(next).check();
     await next.getByRole('checkbox',{name:'只有當答案影響方案時問我'}).check();
     await next.getByLabel(/從何時起可以問我/).fill(await field(begin));
     await next.getByLabel(/最晚何時可以問我/).fill(await field(end));
     await submitInput(live.b,title);
     const pre=await noPlan(live.b,title);
     expect(pre.myQuestion).toBeNull();expect(pre.inquiryRefresh?.at).toBe(begin);
     expect(pre.inquiryRefresh!.serverNow).toBeLessThan(begin);
     await new Promise(resolve=>setTimeout(resolve,begin-pre.inquiryRefresh!.serverNow+1500));
     const inside=await snapshot(live.b,title);
     expect(inside.myQuestion).toMatchObject({amount:2});
     await expect(question(live.b,title)).toBeVisible();
     expect((await snapshot(live.a,title)).myQuestion).toBeNull();
     expect(inside.inquiryRefresh?.at).toBe(end);
     expect(inside.inquiryRefresh!.serverNow).toBeLessThan(end);
     await new Promise(resolve=>setTimeout(resolve,end-inside.inquiryRefresh!.serverNow+1500));
     expect((await snapshot(live.b,title)).myQuestion).toBeNull();
     await expect(question(live.b,title)).toBeHidden();
     live.measure('real server inquiry window',{begin,end,before:pre.inquiryRefresh!.serverNow,inside:inside.inquiryRefresh!.serverNow});
    }
    if(localAcceptance){
     const {roundId}=await coordinates(live.b,title,live.group);
     try{
      await control('clock',{roundId,now:jst('10:30')*60_000});
      expect((await snapshot(live.b,title)).myQuestion).toMatchObject({amount:2});
      await expect(question(live.b,title)).toBeVisible();
      await control('clock',{roundId,now:jst('11:00')*60_000});
      expect((await snapshot(live.b,title)).myQuestion).toBeNull();
      await expect(question(live.b,title)).toBeHidden();
     }finally{await control('clock',{roundId,now:Date.now()});}
    }
  }, localAcceptance?{}:alpha14Live?{timeout:300_000}:{ pending: 'BLOCKED', reason: '完成未授權與窗前檢查後，仍需依伺服器真實時間核對明日 10–11 點窗內與窗後。' }),
  TC027: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 1);
    await noPlan(live.b, title);
    await expect(button(help(live.b, title), '看看能否提供 2 份')).toBeVisible();
    await resource(live.b, title, 2);
    expect(quantities(await plan(live.a, title))).toEqual([1, 2]);
    await expect(help(live.a, title)).toBeHidden();
    await verifyRound(live, title);
  }),
  TC028: automated(async live => {
    const title = await startRound(live, reverseGoal);
    await composition(live.a, title, { statement: reversePromise });
    await composition(live.b, title, { needs: { 投影幕: 1 } });
    await expect(button(help(live.b, title), '看看能否提供 1 份「轉接頭」')).toBeVisible();
    await button(help(live.b, title), '看看能否提供 1 份「轉接頭」').click();
    await expect(round(live.b, title).getByRole('group', { name: '投影幕', exact: true }).getByLabel('我個人另外需要多少？')).toHaveValue('1');
    await composition(live.b, title, { supplies: { 轉接頭: 1 } });
    expect((await snapshot(live.b, title)).mine?.value).toMatchObject({ needs: [{ item: 0, count: 1 }] });
    expect((await plan(live.b, title)).steps).toHaveLength(2);
  }),
  TC029: automated(async live => {
    const title = await startRound(live, seats(3));
    await resource(live.a, title, 1);
    await resource(live.b, title, 2, 0, 'conditional');
    await action(live.b, title, 'defer');
    await noPlan(live.c, title);
    await expect(button(help(live.c, title), '看看能否提供 2 份')).toBeVisible();
    await resource(live.c, title, 2);
    expect(quantities(await plan(live.c, title))).toEqual([1, 2]);
    expect((await snapshot(live.b, title)).myQuestion).toBeNull();
  }),
  TC030: automated(async live => {
    const title = await startRound(live, mix([['幕', 1], ['線', 0], ['插頭', 0]]));
    await composition(live.a, title, { statement: '如果我收到至少1份「線」，就我提供1份「幕」' });
    await composition(live.b, title, { statement: '如果我收到至少1份「插頭」，就我提供1份「線」' });
    const mark = live.marks();
    await noPlan(live.c, title);
    const entry = button(help(live.c, title), '看看能否提供 1 份「插頭」');
    await expect(help(live.c, title).getByRole('button', { name: /^看看能否提供/ })).toHaveCount(1);
    await entry.click();
    await composition(live.c, title, { supplies: { 插頭: 1 } });
    expect((await plan(live.c, title)).steps).toHaveLength(3);
    expect(live.metrics(mark)).toMatchObject({ discoveryClicks: 1, answerClicks: 0 });
  }),
  TC031: automated(async live => {
    await pair(live, '你好，手機畫面驗收', '我收到訊息了');
    await propose(live.a, '手機提議', seats(2));
    await refresh(live.b);
    await expect(button(card(live.b, '手機提議'), '同意開始合作')).toBeEnabled();
    for (const user of live.users) await noHorizontalOverflow(user);
    await accept(live.b, '手機提議');
  }, { widths: [360, 360] }),
  TC032: automated(async live => {
    const title = await startRound(live, pickup);
    const scope = await statement(live.b, title, free);
    await expect(scope.getByLabel(/什麼情況下你願意/)).toHaveValue(free);
    await expect(scope.getByRole('group', { name: '符合下列條件，我願意參加' })).toBeVisible();
    await expect(button(scope, '使用資源與時段欄位')).toHaveAttribute('aria-expanded', 'false');
    await expect(scope.getByLabel('我有多少？')).toBeHidden();
  }),
  TC033: automated(async live => {
    const title = await startRound(live, seats(2));
    const scope = await edit(live.a, title);
    await scope.getByLabel('我有多少份？').fill('2');
    await expect(shareToggle(scope)).not.toBeChecked();
    await expect(button(scope, '僅保存給自己')).toBeEnabled();
    await shareToggle(scope).check();
    await expect(button(scope, '確認分享')).toBeEnabled();
    expect((await snapshot(live.a, title)).mine).toBeNull();
  }),
  TC034: automated(live => unsupported(live, '或許可以找人幫忙', /無法辨識.*欄位/)),
  TC035: automated(async live => {
    const title = await startRound(live, seats(2));
    const scope = await edit(live.a, title);
    await scope.getByLabel('我有多少份？').fill('2');
    const reserve = scope.getByLabel('我要為自己保留多少份？');
    await shareToggle(scope).check();
    const revision = (await snapshot(live.a, title)).revision;
    for (const invalid of ['3', '-1']) {
      await reserve.fill(invalid);
      await button(scope, '確認分享').click();
      expect(await reserve.evaluate((field: HTMLInputElement) => field.validity.valid)).toBe(false);
      expect((await snapshot(live.a, title)).revision).toBe(revision);
    }
    await reserve.fill('1');
    await submitInput(live.a, title);
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ amount: 2, reserve: 1 });
  }),
  TC036: automated(async live => {
    const title = await startRound(live, seats(2));
    await resource(live.a, title, 2, 0, 'private');
    const before = await snapshot(live.a, title);
    await button(card(live.a, title), '收起合作').click();
    await sendChat(live.a, live.b, '合作收起仍可聊天');
    await openRound(live.a, title);
    const after = await snapshot(live.a, title);
    expect(after.revision).toBe(before.revision);
    expect(after.mine).toEqual(before.mine);
  }),
  TC037: automated(async live => {
    const title = await startRound(live, seats(2));
    await resource(live.a, title, 1);
    await resource(live.b, title, 1);
    await plan(live.a, title);
    await plan(live.b, title);
    await action(live.a, title, 'select');
    expect((await snapshot(live.b, title)).stage).toBe('confirming');
    await action(live.a, title, 'confirm');
    expect((await snapshot(live.b, title)).canConfirm).toBe(true);
    await action(live.b, title, 'confirm');
    expect((await snapshot(live.a, title)).stage).toBe('committed');
    await expect(button(round(live.a, title), '回報我已履行')).toBeVisible();
    await expect(card(live.a, title).getByText('合作已完成')).toBeHidden();
  }),
  TC038: automated(async live => {
    const name = '本次聚會需要使用的超長資源名稱壓力測試組';
    expect([...name]).toHaveLength(20);
    const title = await startRound(live, mix([[name, 1], ['耗材', 0]]));
    const text = `如果我收到至少1份「耗材」，就我提供1份「${name}」`;
    const scope = await statement(live.a, title, text);
    await expect(scope.getByLabel(/什麼情況下你願意/)).toHaveValue(text);
    await expect(scope.getByRole('group', { name: '至少符合下列一組條件' })).toContainText('我收到至少 1 份「耗材」');
    await noHorizontalOverflow(live.a);
    await submitInput(live.a, title);
    await composition(live.b, title, { supplies: { 耗材: 1 } });
    await plan(live.a, title);
    await action(live.a, title, 'select');
    await action(live.a, title, 'confirm');
    await noHorizontalOverflow(live.a);
  }, { widths: [320, 320] }),
  TC039: automated(async live => {
    const { page } = live.a;
    const title = '鍵盤操作';
    await keyboard(page, button(page, proposalEntry));
    await draft(live.a, title, '需要兩個座位', true);
    await setGoal(live.a, seats(2));
    await keyboard(page, button(page, '預覽提議'));
    await keyboard(page, button(page, '送出提議'));
    await refresh(live.b);
    await keyboard(live.b.page, button(card(live.b, title), '同意開始合作'));
    await refresh(live.a);
    await keyboard(page, button(card(live.a, title), '打開合作'));
    const scope = round(live.a, title);
    await keyboard(page, button(scope, '填寫我的條件'));
    await scope.getByLabel('我有多少份？').fill('2');
    await keyboard(page, button(scope, '僅保存給自己'));
    await expect.poll(async () => (await snapshot(live.a, title)).mine?.shared).toBe(false);
    await keyboard(page, button(scope, '填寫我的條件'));
    await keyboard(page, shareToggle(scope), 'Space');
    await keyboard(page, button(scope, '確認分享'));
    await expect(button(scope, '撤回我的分享')).toBeVisible();
    await keyboard(page, button(scope, '撤回我的分享'));
    await expect(button(scope, '撤回我的分享')).toBeHidden();
    await noPlan(live.a, title);
  }, { widths: [390, 390], pending: 'NOT RUN', reason: '鍵盤自動化完成後仍需以真人讀屏查核控制名稱、焦點順序及狀態播報。' }),
  TC040: automated(async live => {
    await startRound(live, seats(2), '座位輪次');
    await startRound(live, seats(1, '器材'), '器材輪次');
    const other = await snapshot(live.a, '器材輪次');
    await openRound(live.a, '座位輪次');
    await resource(live.a, '座位輪次', 2);
    await plan(live.a, '座位輪次');
    await openRound(live.a, '器材輪次');
    expect(await snapshot(live.a, '器材輪次')).toEqual(other);
    await button(card(live.a, '器材輪次'), '收起合作').click();
    await sendChat(live.a, live.b, '兩個輪次仍可聊天');
  }),
  TC041: localAcceptance?automated(async live=>{
    const original=await startRound(live,pickup);
    const first=(await snapshot(live.a,original)).knowledgeVersion;
    expect(first?.sourceHash).toMatch(/^[a-f0-9]{64}$/);
    await live.newGroup();
    const second=await startRound(live,pickup);
    expect((await snapshot(live.b,second)).knowledgeVersion).toEqual(first);
  }):pending('BLOCKED', '需要有版本及來源雜湊的隔離已批准規則，並能唯讀核對兩輪引用的版本。'),
  TC042: automated(async live => {
    await draft(live.a, '不支援的需求', '借用錄音室但須有人代管設備');
    await button(live.a.page, '找不到合適的做法？提出新需求').click();
    await live.a.page.getByLabel('新功能規則').fill('借用錄音室但須有人代管設備');
    await live.a.page.getByRole('checkbox', { name: /同意送出上述去識別規則/ }).check();
    const outcome = await observe<{ status: string }>(live.a, 'graph_batch_submit', () => button(live.a.page, '提交新玩法申請').click());
    expect(outcome.status).toBe('queued');
    await expect(live.a.page.getByText('需求已送達，等待人工處理，尚未發布。')).toBeVisible();
    await expect(live.a.page.getByText('等待人工 AI 批次', { exact: true })).toBeVisible();
  }, alpha14Live?{accountOffset:10}:{}),
  TC043: localAcceptance?automated(registryCases.unapproved):pending('BLOCKED', '需要經核准的隔離待審候選與 Registry 唯讀證據，才能核對拒絕及既有合作無變更。'),
  TC044: localAcceptance?automated(registryCases.ordinary):pending('BLOCKED', '需要隔離待審候選與已配置審批角色的測試界面。'),
  TC045: localAcceptance?automated(registryCases.hashes):pending('BLOCKED', '需要具有明示審批權的隔離角色、合法測試候選與 Registry 雜湊查核途徑。'),
  TC046: localAcceptance?automated(registryCases.versions):pending('BLOCKED', '需要隔離 v1、v2 已批准版本及既有輪次，並能查驗版本引用與舊承諾。'),
  TC047: automated(async live => {
    const title = await startRound(live, pickup);
    await pair(live, '這是驗收聊天', '收到');
    const scope = await statement(live.b, title, free);
    await expect(scope.getByRole('group', { name: '符合下列條件，我願意參加' })).toBeVisible();
    await submitInput(live.b, title);
    await composition(live.a, title, { supplies: { 免費接送: 1 } });
    expect((await plan(live.b, title)).steps).toEqual(expect.arrayContaining([expect.objectContaining({ item: '免費接送', amount: 1 })]));
    if(localAcceptance)expect(await control('outbound')).toEqual({outsideRequests:0});
  }, localAcceptance?{}:{ pending: 'BLOCKED', reason: '瀏覽器限制外部網路，仍需獨立的 Alpha 服務端出站依賴證據。' }),
  TC048: localAcceptance?automated(registryCases.malformed):pending('BLOCKED', '需要隔離批次候選驗證流程及唯讀 Registry；這輪的產品群組無候選驗證權限。'),
  TC049: localAcceptance?automated(registryCases.revocation):pending('BLOCKED', '需要可撤銷的隔離 v1、舊輪次、核准撤銷權及版本策略查核。'),
  TC050: pending('BLOCKED', '需要隔離工廠生成與驗證環境，再由人員核對四種需求都有被表達或明示不支援。'),
};
