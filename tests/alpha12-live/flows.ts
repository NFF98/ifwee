import { expect, type Locator } from '@playwright/test';
import {proposalEntry} from './accounts';
import type { RoundView } from '../../packages/social-function-runtime/cooperation-round-host';
import { button, card, list, observe, refresh, round, snapshot, type Live, type User } from './session';

export type Goal =
  | { kind: 'resource'; name: string; amount: number }
  | { kind: 'activity'; cost: number; min: number; max?: number; unequal?:boolean }
  | { kind: 'meeting'; start: string; end: string; duration: number }
  | { kind: 'composition'; items: Item[]; tasks?: Task[]; tradeoffs?:boolean };
type Item = [label: string, amount: number, equivalentTo?: number | 'pickup'];
type Task = [label: string, start: string, end: string, duration: number];
type Receipt = { revision: number; replayed: boolean };
export const seats = (amount: number, name = '座位'): Goal => ({ kind: 'resource', name, amount });
export const activity = (min = 2, cost = 600): Goal => ({ kind: 'activity', cost, min, max: Math.max(2, min) });
export const mix = (items: Item[], tasks?: Task[]): Goal => ({ kind: 'composition', items, tasks });
export const pickup = mix([['免費接送', 0, 'pickup']]);

export function tomorrow(hour: string, zone = 'Asia/Tokyo') {
  const day = new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE', { timeZone: zone });
  return `${day}T${hour}`;
}
export const jst = (hour: string) => Date.parse(`${tomorrow(hour)}+09:00`) / 60_000;

export async function draft(user: User, title: string, summary: string, alreadyOpen = false) {
  if (!alreadyOpen) await button(user.page, proposalEntry).click();
  await user.page.getByLabel('想一起完成什麼？').fill(title);
  await user.page.getByLabel('要達到的目標與必要條件').fill(summary);
}

export async function setGoal(user: User, goal: Goal) {
  const { page } = user;
  await page.getByLabel('要協調哪一件事？').selectOption(goal.kind);
  if (goal.kind === 'resource') {
    await page.getByLabel('資源名稱').fill(goal.name);
    await page.getByLabel('需要的總量').fill(String(goal.amount));
  } else if (goal.kind === 'activity') {
    await page.getByLabel('全部費用（整數）').fill(String(goal.cost));
    await page.getByLabel('最少參與人數').fill(String(goal.min));
    await page.getByLabel('最多參與人數').fill(String(goal.max ?? 200));
    if(goal.unequal)await page.getByRole('checkbox',{name:'允許依本人上限調整各自分攤'}).check();
  } else if (goal.kind === 'meeting') {
    await page.getByLabel('最早可開始').fill(goal.start);
    await page.getByLabel('最晚需結束').fill(goal.end);
    await page.getByLabel('需要多久（分鐘）').fill(String(goal.duration));
  } else {
    if(goal.tradeoffs)await page.getByRole('checkbox',{name:'比較不同的可行分配'}).check();
    for (const [index, [label, count, alternative]] of goal.items.entries()) {
      await button(page, '加入資源').click();
      const field = page.getByRole('group', { name: `資源 ${index + 1}`, exact: true });
      await field.getByLabel('名稱', { exact: true }).fill(label);
      await field.getByLabel('群組所需數量').fill(String(count));
      if (alternative === 'pickup') await field.getByRole('checkbox', { name: /免費接送/ }).check();
    }
    for (const [index, item] of goal.items.entries()) {
      if (typeof item[2] === 'number') {
        await page.getByRole('group', { name: `資源 ${index + 1}`, exact: true })
          .getByLabel('也可以等量替代哪一項資源？').selectOption(String(item[2]));
      }
    }
    for (const [index, [label, start, end, duration]] of (goal.tasks ?? []).entries()) {
      await button(page, '加入工作').click();
      const field = page.getByRole('group', { name: `待分配的工作 ${index + 1}`, exact: true });
      await field.getByLabel('工作名稱').fill(label);
      await field.getByLabel('最早開始').fill(start);
      await field.getByLabel('最晚結束').fill(end);
      await field.getByLabel('所需分鐘').fill(String(duration));
    }
  }
}

export async function submitDraft(user: User, title: string) {
  await button(user.page, '預覽提議').click();
  await observe(user, 'cooperation_propose', () => button(user.page, '送出提議').click());
  await expect(card(user, title)).toBeVisible();
}

export async function propose(user: User, title: string, goal: Goal, policy = 'all') {
  await draft(user, title, title);
  await setGoal(user, goal);
  await user.page.getByLabel('何時開始合作？').selectOption(policy);
  await user.page.getByLabel('合作截止時間').selectOption('72');
  await submitDraft(user, title);
}

export async function accept(user: User, title: string) {
  await refresh(user);
  await observe(user, 'cooperation_respond', () => button(card(user, title), '同意開始合作').click());
}

export async function openRound(user: User, title: string) {
  await refresh(user);
  // Never toggle an already-open card closed. A true UI read must still complete.
  if(await round(user,title).isVisible())return;
  const open=button(card(user,title),'打開合作');
  const expanded=button(card(user,title),'收起合作');
  await expect(open.or(expanded),`${user.account.alias}／${title}：合作入口`).toBeVisible({timeout:30_000});
  if(await open.isVisible())await open.click();
  await expect(round(user,title),`${user.account.alias}／${title}：合作詳情`).toBeVisible({timeout:30_000});
}

export async function startRound(live: Live, goal: Goal, title = '本案合作', policy = 'all') {
  await propose(live.a, title, goal, policy);
  if(policy==='all'){
    let accepted=1;
    try{
      for(const user of live.users.slice(1)){await accept(user,title);accepted++;}
    }finally{live.measure('proposal votes completed',{expected:live.users.length,accepted});}
  }
  let opened=0;
  try{
    for(const user of live.users){await openRound(user,title);opened++;}
  }finally{live.measure('round UI opened',{expected:live.users.length,opened});}
  return title;
}

export async function edit(user: User, title: string) {
  const scope = round(user, title);
  const open = button(scope, '填寫我的條件');
  if (await open.isVisible()) await open.click();
  await expect(button(scope, '僅保存給自己').or(button(scope, '確認分享'))).toBeVisible();
  return scope;
}
export const shareToggle = (scope: Locator) => scope.getByRole('checkbox', { name: /分享(以上|這次填寫的)條件/ });

export async function submitInput(user: User, title: string, privateOnly = false) {
  const scope = round(user, title);
  if (privateOnly) await shareToggle(scope).uncheck();
  else await shareToggle(scope).check();
  const receipt = await observe<Receipt>(user, 'cooperation_round_input', () =>
    button(scope, privateOnly ? '僅保存給自己' : '確認分享').click());
  await expect(button(scope, '填寫我的條件')).toBeVisible();
  return receipt;
}

export async function resource(user: User, title: string, amount: number, reserve = 0, mode: 'share' | 'private' | 'conditional' = 'share', authorized = true) {
  const scope = await edit(user, title);
  await scope.getByLabel('我的意願').selectOption(amount === 0 ? 'decline' : mode === 'conditional' ? 'conditional' : 'accept');
  if (amount !== 0) {
    await scope.getByLabel('我有多少份？').fill(String(amount));
    await scope.getByLabel('我要為自己保留多少份？').fill(String(reserve));
  }
  if (mode === 'conditional' && authorized) {
    await shareToggle(scope).check();
    await scope.getByRole('checkbox', { name: '只有當答案影響方案時問我' }).check();
  }
  return submitInput(user, title, mode === 'private');
}

export async function cost(user: User, title: string, amount: number | 'decline', requiredMember?: string) {
  const scope = await edit(user, title);
  await scope.getByLabel('我的意願').selectOption(amount === 'decline' ? 'decline' : 'conditional');
  if (amount !== 'decline') await scope.getByLabel('我最多願意分攤多少？').fill(String(amount));
  if (requiredMember) await scope.getByLabel('我需要哪位成員一起參加？').selectOption(requiredMember);
  await submitInput(user, title);
}

export async function time(user: User, title: string, start: string, end: string) {
  const scope = await edit(user, title);
  await scope.getByLabel('我最早何時有空？').fill(start);
  await scope.getByLabel('我最晚能到什麼時候？').fill(end);
  await submitInput(user, title);
}

export async function statement(user: User, title: string, text: string, memberId?:string) {
  const scope = await edit(user, title);
  await scope.getByLabel(/什麼情況下你願意/).fill(text);
  if(memberId&&process.env.IFWEE_RELEASE_VERSION==='alpha-1.4')await scope.getByLabel('誰必須完成這項工作？').selectOption(memberId);
  await button(scope, '預覽我說的條件').click();
  return scope;
}

type Supply = { count: number; reserve?: number; divisible?: boolean; replacement?: boolean };
type Conditions = {
  statement?: string;
  memberId?:string;
  supplies?: Record<string, number | Supply>;
  needs?: Record<string, number>;
  tasks?: string[];
  hours?: [string, string];
};

export async function composition(user: User, title: string, conditions: Conditions) {
  const scope = await edit(user, title);
  if (conditions.statement) await statement(user, title, conditions.statement,conditions.memberId);
  if (conditions.supplies || conditions.needs || conditions.tasks?.length) {
    const fields = button(scope, '使用資源與時段欄位');
    if (await fields.isVisible()) await fields.click();
  }
  for (const [name, value] of Object.entries(conditions.supplies ?? {})) {
    const supply = typeof value === 'number' ? { count: value } : value;
    const group = scope.getByRole('group', { name, exact: true });
    await group.getByLabel('我有多少？').fill(String(supply.count));
    if (supply.reserve !== undefined) await group.getByLabel('我要保留多少？').fill(String(supply.reserve));
    if (supply.divisible) await group.getByRole('checkbox', { name: '可將數量分給不同成員' }).check();
    if (supply.replacement) await group.getByRole('checkbox', { name: /願用這項資源替代/ }).check();
  }
  for (const [name, need] of Object.entries(conditions.needs ?? {})) {
    await scope.getByRole('group', { name, exact: true }).getByLabel('我個人另外需要多少？').fill(String(need));
  }
  for (const task of conditions.tasks ?? []) await scope.getByRole('checkbox', { name: task, exact: true }).check();
  if (conditions.hours) {
    await scope.getByLabel('我最早何時有空？').fill(conditions.hours[0]);
    await scope.getByLabel('我最晚能到什麼時候？').fill(conditions.hours[1]);
  }
  await submitInput(user, title);
}

export async function plan(user: User, title: string) {
  const view = await snapshot(user, title);
  expect(view.stage, '權威輪次應有可行方案').toBe('feasible');
  expect(Boolean(view.plan), '須有權威見證').toBe(true);
  await expect(round(user, title).getByRole('heading', { name: '可行方案' })).toBeVisible();
  return view.plan!;
}

export async function noPlan(user: User, title: string) {
  const view = await snapshot(user, title);
  expect(view.plan === null, '不可提供可行見證').toBe(true);
  expect(view.stage).toMatch(/^(collecting|conditional|unknown|bounded-infeasible)$/);
  await expect(button(round(user, title), '選擇此方案')).toBeHidden();
  return view;
}

export function quantities(view: NonNullable<RoundView['plan']>) {
  expect(new Set(view.assignments.map(row => row.actor)).size).toBe(view.assignments.length);
  return view.assignments.map(row => row.amount).sort((a, b) => a - b);
}

const actions = {
  select: '選擇此方案', confirm: '本人確認此方案', fulfill: '回報我已履行',
  answer: '不提供', defer: '暫不回答', input: '撤回我的分享',
};
export async function action(user: User, title: string, name: keyof typeof actions) {
  await refresh(user);
  return observe<Receipt>(user, `cooperation_round_${name}`, () => button(round(user, title), actions[name]).click());
}

export async function verifyRound(live: Live, title: string) {
  const [a, b] = await Promise.all([list(live.a), list(live.b)]);
  const matching = (entries: typeof a) => entries.filter(entry => entry.title === title && entry.status === 'active');
  expect(matching(a)).toHaveLength(1);
  expect(matching(b)).toHaveLength(1);
  expect(Boolean(matching(a)[0].roundId)).toBe(true);
  expect(matching(a)[0].roundId === matching(b)[0].roundId).toBe(true);
}
