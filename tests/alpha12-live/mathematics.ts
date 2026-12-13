import { expect } from '@playwright/test';
import {alpha13Acceptance} from './accounts';
import { automated, type Recipe } from './recipe';
import { activity, composition, cost, jst, mix, noPlan, plan, quantities, resource, seats, startRound, time, tomorrow } from './flows';
import { button, round, snapshot, type Live, type User } from './session';

const seatMix = (amount: number) => mix([['座位', amount]]);
const equivalents = mix([['原裝線', 1], ['替代線', 0, 0]]);
const exchange = mix([['書', 0], ['球', 0]]);
const ifBall = '如果我收到至少1份「球」，就我提供1份「書」';

function task(name = '準備場地', duration = 30, end = '12:00'): [string, string, string, number] {
  return [name, tomorrow('10:00'), tomorrow(end), duration];
}

async function allocations(live: Live, required: number, a: number, b: number, reserved = 0) {
  const title = await startRound(live, seats(required));
  await resource(live.a, title, a, reserved);
  await resource(live.b, title, b);
  return title;
}

async function activityAmounts(live: Live, a: number, b: number, minimum = 2) {
  const title = await startRound(live, activity(minimum));
  await cost(live.a, title, a);
  await cost(live.b, title, b);
  return title;
}

async function meeting(live: Live, duration: number, a: [string, string], b: [string, string], bZone = 'Asia/Tokyo') {
  const title = await startRound(live, { kind: 'meeting', start: tomorrow('09:00'), end: tomorrow('14:00'), duration });
  await time(live.a, title, tomorrow(a[0]), tomorrow(a[1]));
  // Both times refer to the same JST calendar day, expressed in the selected browser zone.
  const day = tomorrow('10:00').slice(0, 10);
  await time(live.b, title, `${day}T${b[0]}`, `${day}T${b[1]}`);
  expect(await live.b.page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe(bZone);
  return title;
}

async function transfers(live: Live, title: string, expected: [User, User, string, number][]) {
  const steps = (await plan(live.a, title)).steps ?? [];
  expect(steps).toHaveLength(expected.length);
  for (const [from, to, item, amount] of expected) {
    expect(steps.some(step => step.kind === 'transfer' && step.item === item &&
      step.amount === amount && step.from === live.actor(from) && step.to === live.actor(to)), `${item} 交接方向與數量`).toBe(true);
  }
}

async function schedule(live: Live, title: string, earliest: string, latest: string, duration: number) {
  const witness = (await plan(live.a, title)).scheduled;
  expect(witness, '方案須提供開始及結束').toBeDefined();
  expect(witness!.start).toBeGreaterThanOrEqual(jst(earliest));
  expect(witness!.end).toBeLessThanOrEqual(jst(latest));
  expect(witness!.end - witness!.start).toBe(duration);
  return witness;
}

export const mathematics: Record<string, Recipe> = {
  TC051: automated(async live => {
    const title = await startRound(live, seatMix(2));
    await composition(live.a, title, { supplies: { 座位: 2 } });
    await composition(live.b, title, { needs: { 座位: 2 } });
    await transfers(live, title, [[live.a, live.b, '座位', 2]]);
  }, { pending: 'NOT RUN', reason: '瀏覽器可核對交接見證，實際交接需由兩位參與者紀錄。' }),
  TC052: automated(async live => {
    const title = await allocations(live, 5, 2, 3);
    expect(quantities(await plan(live.a, title))).toEqual([2, 3]);
  }),
  TC053: automated(async live => {
    const title = await allocations(live, 5, 2, 2);
    const view = await noPlan(live.b, title);
    expect(view.goal).toEqual(seats(5));
    expect(view.stage === 'unknown' || view.stage === 'bounded-infeasible' ||
      (view.discovery?.kind === 'resource' && view.discovery.suggestedAmount === 1), '缺口 1 或明示未知／無解').toBe(true);
  }),
  TC054: automated(async live => {
    const title = await allocations(live, 5, 5, 1, 2);
    const a = await noPlan(live.a, title);
    const b = await noPlan(live.b, title);
    expect(a.mine?.value).toMatchObject({ amount: 5, reserve: 2 });
    expect(b.mine?.value).toMatchObject({ amount: 1, reserve: 0 });
    await resource(live.b, title, 2);
    expect(quantities(await plan(live.a, title))).toEqual([2, 3]);
  }),
  TC055: automated(async live => {
    const title = await startRound(live, equivalents);
    await composition(live.b, title, { supplies: { 替代線: { count: 1, divisible: true, replacement: true } } });
    const steps = (await plan(live.a, title)).steps;
    expect(steps).toHaveLength(1);
    expect(steps?.[0]).toMatchObject({ kind: 'substitute', item: '替代線', replacementFor: '原裝線', amount: 1 });
    expect(steps?.[0]?.kind === 'substitute' && steps[0].from === live.actor(live.b)).toBe(true);
  }),
  TC056: automated(async live => {
    const title = await startRound(live, equivalents);
    await composition(live.b, title, { supplies: { 替代線: { count: 1, divisible: true, replacement: false } } });
    const view = await noPlan(live.a, title);
    expect(view.goal.kind === 'composition' && view.goal.items[0].count === 1).toBe(true);
    expect((await snapshot(live.b, title)).mine?.value).toMatchObject({ supplies: [{ count: 1, acceptEquivalent: false }] });
  }),
  TC057: automated(async live => {
    const title = await startRound(live, mix([['整套器材', 0]]));
    await composition(live.a, title, { supplies: { 整套器材: 1 } });
    await composition(live.b, title, { needs: { 整套器材: 1 } });
    await composition(live.c, title, { needs: { 整套器材: 1 } });
    await noPlan(live.c, title);
  }),
  TC058: automated(async live => {
    const title = await startRound(live, seatMix(0));
    await composition(live.a, title, { supplies: { 座位: { count: 3, divisible: true } } });
    await composition(live.b, title, { needs: { 座位: 2 } });
    await composition(live.c, title, { needs: { 座位: 2 } });
    await noPlan(live.c, title);
  }),
  TC059: automated(async live => {
    const title = await startRound(live, mix([['A品', 1], ['B品', 1, 0], ['C品', 0, 0]]));
    const offer = { count: 1, divisible: true, replacement: true };
    await composition(live.a, title, { supplies: { B品: offer } });
    await composition(live.b, title, { supplies: { C品: offer } });
    const steps = (await plan(live.a, title)).steps;
    expect(steps).toHaveLength(2);
    expect(steps).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'substitute', item: 'C品', replacementFor: 'A品', amount: 1 }),
      expect.objectContaining({ kind: 'transfer', item: 'B品', amount: 1 }),
    ]));
  }),
  TC060: automated(async live => {
    const title = await allocations(live, 100, 0, 0);
    const view = await noPlan(live.a, title);
    expect(view.goal).toEqual(seats(100));
    for (const user of live.users) expect((await snapshot(user, title)).mine?.value).toMatchObject({ amount: 0, intent: 'decline' });
    expect(view.stage === 'unknown' || view.stage === 'bounded-infeasible' ||
      (view.discovery?.kind === 'resource' && view.discovery.suggestedAmount === 100), '缺口 100 或保守未知／無解').toBe(true);
  }),
  TC061: automated(async live => {
    const title = await activityAmounts(live, 300, 300);
    expect(quantities(await plan(live.a, title))).toEqual([300, 300]);
  }),
  TC062: automated(async live => {
    const title = await activityAmounts(live, 200, 300);
    const view = await noPlan(live.b, title);
    expect(view.goal).toMatchObject({ totalCost: 600 });
    expect(view.mine?.value).toMatchObject({ maxCost: 300 });
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ maxCost: 200 });
  }),
  TC063: automated(async live => {
    const title = await activityAmounts(live, 300, 300, 3);
    const view = await noPlan(live.a, title);
    expect(view.members).toHaveLength(2);
    expect(view.goal).toMatchObject({ minParticipants: 3 });
  }),
  TC064: automated(async live => {
    const title = await startRound(live, activity());
    await cost(live.a, title, 300, live.actor(live.b));
    await cost(live.b, title, 'decline');
    await noPlan(live.a, title);
    expect((await snapshot(live.a, title)).mine?.value).toMatchObject({ requiredMemberId: live.actor(live.b) });
  }),
  TC065: automated(async live => {
    const title = await meeting(live, 30, ['10:00', '12:00'], ['11:00', '13:00']);
    await schedule(live, title, '11:00', '12:00', 30);
    expect((await plan(live.b, title)).participants).toHaveLength(2);
  }),
  TC066: automated(async live => {
    const title = await meeting(live, 30, ['10:00', '11:00'], ['11:00', '12:00']);
    await noPlan(live.a, title);
  }),
  TC067: automated(async live => {
    const title = await meeting(live, 30, ['10:00', '11:00'], ['11:00', '12:00']);
    await noPlan(live.a, title);
    await time(live.b, title, tomorrow('10:30'), tomorrow('12:00'));
    await schedule(live, title, '10:30', '11:00', 30);
  }),
  TC068: automated(async live => {
    const title=alpha13Acceptance?await startRound(live,{kind:'activity',cost:600,min:2,unequal:true}):
      await activityAmounts(live,200,400);
    if(alpha13Acceptance){
      await cost(live.a,title,200);
      await cost(live.b,title,400);
    }
    const view = await snapshot(live.a, title);
    if (!view.plan) throw new Error('目前未提供可行的 200／400 元不等額分攤，兩人上限仍須保留。');
    const assignments = (await plan(live.b, title)).assignments;
    expect(assignments.find(row => row.actor === live.actor(live.a))?.amount).toBe(200);
    expect(assignments.find(row => row.actor === live.actor(live.b))?.amount).toBe(400);
  }),
  TC069: automated(async live => {
    const title = await meeting(live, 60, ['10:00', '11:00'], ['01:00', '02:00'], 'UTC');
    const witness = await schedule(live, title, '10:00', '11:00', 60);
    expect((await plan(live.b, title)).scheduled).toEqual(witness);
    await expect(round(live.a, title).getByText(/10:00:00.*11:00:00/)).toBeVisible();
    await expect(round(live.b, title).getByText(/0?1:00:00.*0?2:00:00/)).toBeVisible();
  }, { zones: ['Asia/Tokyo', 'UTC'] }),
  TC070: automated(async live => {
    const title = await meeting(live, 31, ['10:00', '11:00'], ['10:30', '12:00']);
    await noPlan(live.a, title);
  }),
  TC071: automated(async live => {
    const title = await startRound(live, exchange);
    await composition(live.a, title, { supplies: { 書: 1 }, needs: { 球: 1 } });
    await composition(live.b, title, { supplies: { 球: 1 }, needs: { 書: 1 } });
    await transfers(live, title, [[live.a, live.b, '書', 1], [live.b, live.a, '球', 1]]);
  }),
  TC072: automated(async live => {
    const title = await startRound(live, exchange);
    await composition(live.a, title, { statement: ifBall });
    await composition(live.b, title, { supplies: { 球: 1 }, needs: { 書: 1 } });
    await transfers(live, title, [[live.a, live.b, '書', 1], [live.b, live.a, '球', 1]]);
  }),
  TC073: automated(async live => {
    const title = await startRound(live, exchange);
    await composition(live.a, title, { statement: ifBall });
    await composition(live.b, title, { needs: { 書: 1 } });
    await noPlan(live.b, title);
    await expect(button(round(live.b, title), '看看能否提供 1 份「球」')).toBeVisible();
  }),
  TC074: automated(async live => {
    const title = await startRound(live, mix([], [task()]));
    await composition(live.a, title, {});
    await composition(live.b, title, { tasks: ['準備場地'], hours: [tomorrow('10:00'), tomorrow('11:00')] });
    const steps = (await plan(live.a, title)).steps ?? [];
    expect(steps).toHaveLength(1);
    const [step] = steps;
    expect(step.kind === 'delegate' && step.actor === live.actor(live.b)).toBe(true);
    if (step.kind !== 'delegate') throw new Error('方案須有委派步驟。');
    expect(step.task).toBe('準備場地');
    expect(step.start).toBeGreaterThanOrEqual(jst('10:00'));
    expect(step.end).toBeLessThanOrEqual(jst('11:00'));
    expect(step.end - step.start).toBe(30);
  }),
  TC075: automated(async live => {
    const title = await startRound(live, mix([], [task('準備場地', 60)]));
    await composition(live.a, title, {});
    await composition(live.b, title, { tasks: ['準備場地'], hours: [tomorrow('10:00'), tomorrow('10:30')] });
    await noPlan(live.a, title);
  }),
  TC076: automated(async live => {
    const title = await startRound(live, mix([], [task('第一項工作', 45, '11:00'), task('第二項工作', 45, '11:00')]));
    await composition(live.a, title, {});
    await composition(live.b, title, { tasks: ['第一項工作', '第二項工作'], hours: [tomorrow('10:00'), tomorrow('11:00')] });
    await noPlan(live.a, title);
  }),
  TC077: automated(async live => {
    const title = await startRound(live, mix([['幕', 1]], [task('布置')]));
    await composition(live.a, title, { supplies: { 幕: 1 } });
    await noPlan(live.a, title);
    await composition(live.b, title, { tasks: ['布置'], hours: [tomorrow('10:00'), tomorrow('11:00')] });
    const steps = (await plan(live.a, title)).steps ?? [];
    expect(steps).toHaveLength(2);
    expect(steps.some(step => step.kind === 'transfer' && step.item === '幕' && step.amount === 1 && step.from === live.actor(live.a))).toBe(true);
    expect(steps.some(step => step.kind === 'delegate' && step.task === '布置' && step.actor === live.actor(live.b) &&
      step.start >= jst('10:00') && step.end <= jst('11:00') && step.end - step.start === 30)).toBe(true);
  }),
  TC078: automated(async live => {
    const title = await startRound(live, mix([['書', 0], ['球', 0], ['線', 0]]));
    await composition(live.a, title, { supplies: { 書: 1 }, needs: { 球: 1 } });
    await composition(live.b, title, { supplies: { 球: 1 }, needs: { 線: 1 } });
    await composition(live.c, title, { supplies: { 線: 1 }, needs: { 書: 1 } });
    await transfers(live, title, [[live.a, live.c, '書', 1], [live.b, live.a, '球', 1], [live.c, live.b, '線', 1]]);
  }),
  TC079: automated(async live => {
    const title = await startRound(live, mix([['幕', 1], ['線', 0], ['接頭', 0]]));
    await composition(live.a, title, { statement: '如果我收到至少1份「線」或我取得至少1份「接頭」，就我提供1份「幕」' });
    await composition(live.b, title, { supplies: { 線: 1 }, needs: { 線: 1 } });
    await composition(live.c, title, { supplies: { 接頭: 1 } });
    const steps = (await plan(live.a, title)).steps ?? [];
    expect(steps.some(step => step.kind === 'transfer' && step.item === '接頭' && step.amount === 1 &&
      step.from === live.actor(live.c) && step.to === live.actor(live.a))).toBe(true);
    expect(steps.some(step => step.kind !== 'delegate' && step.item === '線' && step.from === live.actor(live.b) && step.to !== live.actor(live.b))).toBe(false);
    expect(steps.some(step => step.kind === 'transfer' && step.item === '幕' && step.amount === 1)).toBe(true);
  }),
  TC080: automated(async live => {
    const title = await startRound(live, mix([['幕', 1], ['線', 0]], [task('布置')]));
    await composition(live.a, title, { statement: '如果我收到至少1份「線」，就我提供1份「幕」' });
    // The actual roster is sorted by UUID, not account alias or join order.
    // Preserve the intended B -> C task dependency without accidentally binding A/B.
    const roster=(await snapshot(live.b,title)).members;
    const ordinal=roster.findIndex(m=>m.id===live.actor(live.c))+1;
    expect(ordinal).toBeGreaterThan(0);
    live.measure('TC080 intended C roster index',{ordinal,originalThirdIsC:ordinal===3?1:0});
    await composition(live.b, title, { statement: `如果第${ordinal}位成員完成30分鐘「布置」，就我提供1份「線」`,memberId:live.actor(live.c) });
    const bound=(await snapshot(live.b,title)).mine?.value;
    expect(bound?.kind).toBe('composition');
    if(bound?.kind!=='composition')throw Error('TC080 composition condition not saved');
    expect(bound.condition?.taskRequirement?.actor===live.actor(live.c),'B explicitly binds C, not random roster order').toBe(true);
    expect(bound.condition?.taskRequirement?.task).toBe(0);
    await composition(live.c, title, { tasks: ['布置'], hours: [tomorrow('10:00'), tomorrow('11:00')] });
    const steps = (await plan(live.a, title)).steps ?? [];
    const work = steps.find(step => step.kind === 'delegate' && step.task === '布置' && step.actor === live.actor(live.c));
    expect(work?.kind === 'delegate' && work.end - work.start === 30 && work.start >= jst('10:00') && work.end <= jst('11:00')).toBe(true);
    expect(steps).toEqual(expect.arrayContaining([expect.objectContaining({ item: '幕', amount: 1 }), expect.objectContaining({ item: '線', amount: 1 })]));
    expect(steps.find(step => step.kind === 'transfer' && step.item === '線')?.kind === 'transfer' &&
      steps.find(step => step.kind === 'transfer' && step.item === '線' && step.from === live.actor(live.b) && step.to === live.actor(live.a)) !== undefined).toBe(true);
  }),
};
