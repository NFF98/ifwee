import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoverCooperation } from '../../packages/cooperation-intelligence/domain.ts';

const members = ['aya', 'bo', 'chi'];
function stock(id, owner, type, unit, amount, reserve = 0) {
  return { id, owner, type, unit, amount, reserve };
}
function transfer(id, legs, repairCost = 0, requires = []) {
  return { id, kind: 'transfer', legs: legs.map(([from, to, amount]) => ({ from, to, amount })), repairCost, requires, needs: [] };
}
function problem(accounts, goal, offers, extras = {}) {
  return {
    version: '1', members, accounts, goal: goal.map(([id, amount]) => ({ id, amount })),
    offers, facts: [], assets: [], depth: 8, ...extras,
  };
}

test('三方交換逐步組合，不需寫入完整環路或雙人交換規則', () => {
  const entries = [
    ['camera', 'aya', 'bo'], ['projector', 'bo', 'chi'], ['tent', 'chi', 'aya'],
  ];
  const accounts = entries.flatMap(([id, from, to]) => [stock(id, from, id, 'item', 1), stock(id + '-to', to, id, 'item', 0)]);
  const offers = entries.map(([id]) => transfer(id + '-lend', [[id, id + '-to', 1]]));
  const model = problem(accounts, entries.map(([id]) => [id + '-to', 1]), offers);
  assert.equal(discoverCooperation({ ...model, depth: 2 }, []).status, 'bounded-infeasible');
  const result = discoverCooperation(model, []);
  assert.equal(result.status, 'feasible');
  assert.deepEqual([...result.plans[0].steps].sort(), offers.map(offer => offer.id).sort());
  assert.deepEqual(result.plans[0].participants, members);
});

test('重疊時段不能重複佔用，相鄰半開時段可以接力', () => {
  const participants = ['aya', 'bo'];
  const accounts = participants.map(id => stock('book-' + id, id, 'reservation', 'flag', 0));
  const assets = [{ id: 'room', owner: 'chi', available: [[10, 25], [25, 40]] }];
  function reserve(person, start, end) {
    return {
      id: 'slot-' + person, kind: 'reserve', needs: [], requires: [], repairCost: 0,
      slots: [{ asset: 'room', start, end }], result: 'book-' + person,
    };
  }
  const goal = participants.map(id => ['book-' + id, 1]);
  let model = problem(accounts, goal, [reserve('aya', 10, 30), reserve('bo', 29, 40)], { assets });
  assert.equal(discoverCooperation(model, []).status, 'bounded-infeasible');
  model = { ...model, offers: [reserve('aya', 10, 30), reserve('bo', 30, 40)] };
  const planned = discoverCooperation(model, []);
  assert.equal(planned.status, 'feasible');
  assert.deepEqual(planned.plans[0].participants, members);
});

test('修復需要分析意願，且不得侵蝕本人保留量或偽造跨單位轉移', () => {
  const accounts = [
    stock('main', 'aya', 'money', 'yen', 14, 10),
    stock('extra', 'bo', 'money', 'yen', 4),
    stock('pool', 'chi', 'money', 'yen', 0),
  ];
  const offers = [
    transfer('base', [['main', 'pool', 4]]),
    transfer('gap', [['extra', 'pool', 2]], 2, ['lend']),
  ];
  const facts = [{ id: 'lend', owner: 'bo', value: 'unknown' }];
  const model = problem(accounts, [['pool', 6]], offers, { facts });
  const result = discoverCooperation(model, []);
  assert.equal(result.status, 'conditional');
  assert.deepEqual(result.question, { status: 'ask', fact: 'lend', owner: 'bo', worst: 1 });
  assert.equal(result.withoutRepair, 'bounded-infeasible');
  assert.equal(result.plans[0].repairCost, 2);
  assert.equal(discoverCooperation({ ...model, facts: [{ ...facts[0], value: 'no' }] }, []).status, 'bounded-infeasible');
  assert.equal(discoverCooperation({ ...model, offers: [transfer('overdraw', [['main', 'pool', 6]])] }, []).status, 'bounded-infeasible');
  const foreignUnit = accounts.map(account => account.id === 'pool' ? { ...account, unit: 'usd' } : account);
  assert.deepEqual(discoverCooperation({ ...model, accounts: foreignUnit }, []), { status: 'invalid-input' });
});

test('未知鍵、未知原語與非審核配方安全拒絕', () => {
  const initial = problem([stock('raw', 'aya', 'wood', 'piece', 1), stock('part', 'bo', 'kit', 'piece', 0)], [['part', 1]], []);
  assert.deepEqual(discoverCooperation({ ...initial, script: 'irrelevant' }, []), { status: 'invalid-input' });
  const recipe = {
    id: 'assemble', kind: 'convert', requires: [], needs: [], repairCost: 0,
    recipe: 'assemble-kit', inputs: ['raw'], outputs: ['part'],
  };
  assert.deepEqual(discoverCooperation({ ...initial, offers: [{ ...recipe, kind: 'eval' }] }, []), { status: 'invalid-input' });
  assert.deepEqual(discoverCooperation({ ...initial, offers: [recipe] }, []), { status: 'invalid-input' });
  const reviewed = [{
    id: 'assemble-kit',
    inputs: [{ type: 'wood', unit: 'piece', amount: 1 }],
    outputs: [{ type: 'kit', unit: 'piece', amount: 1 }],
  }];
  assert.equal(discoverCooperation({ ...initial, offers: [recipe] }, reviewed).status, 'feasible');
});

test('資料邊界拒絕不安全整數與非 JSON 陣列成員', () => {
  const base = stock('raw', 'aya', 'wood', 'piece', 1);
  for (const amount of [-1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1, 1_000_000_001]) {
    assert.deepEqual(discoverCooperation(problem([{ ...base, amount }], [['raw', 1]], []), []), { status: 'invalid-input' });
  }
  const accounts = [];
  Object.defineProperty(accounts, 0, {
    enumerable: true,
    get() { assert.fail('不可呼叫陣列中的 getter'); },
  });
  assert.deepEqual(discoverCooperation(problem(accounts, [['raw', 1]], []), []), { status: 'invalid-input' });
});

test('陣列非索引欄位不得掩飾稀疏資料而破壞驗證', () => {
  const accounts = Array(1);
  accounts.extra = stock('raw', 'aya', 'wood', 'piece', 1);
  assert.deepEqual(discoverCooperation(problem(accounts, [['raw', 1]], []), []), { status: 'invalid-input' });
});

test('通用轉移累計同時扣帳，組合拆分後合併且每個提議只可使用一次', () => {
  const accounts = [
    stock('batch', 'aya', 'food', 'portion', 6), stock('side-a', 'bo', 'food', 'portion', 0),
    stock('side-b', 'chi', 'food', 'portion', 0), stock('sink', 'aya', 'food', 'portion', 0),
  ];
  const offers = [
    transfer('split', [['batch', 'side-a', 2], ['batch', 'side-b', 4]]),
    transfer('combine', [['side-a', 'sink', 2], ['side-b', 'sink', 4]]),
  ];
  const model = problem(accounts, [['sink', 6]], offers);
  assert.deepEqual(discoverCooperation(model, []).plans[0].steps, ['split', 'combine']);
  const overspent = accounts.map(row => row.id === 'batch' ? { ...row, amount: 5 } : row);
  assert.equal(discoverCooperation({ ...model, accounts: overspent }, []).status, 'bounded-infeasible');
  const once = problem(accounts, [['sink', 6]], [transfer('three-only', [['batch', 'sink', 3]])]);
  assert.equal(discoverCooperation(once, []).status, 'bounded-infeasible');
});
