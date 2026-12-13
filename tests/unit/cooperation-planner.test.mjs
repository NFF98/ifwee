import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../../packages/cooperation-intelligence/planner.ts';
import { forwardOptimum, replay } from '../support/cooperation-oracle.mjs';

function move(id, spend, produce, { repairCost = 0, requires = [], needs = spend.map(() => 0) } = {}) {
  return { id, spend, produce, needs, repairCost, requires };
}

const fixed = [
  {
    name: '乾淨庫存不可由循環憑空累積',
    initial: [0, 0], goal: [1, 0], depth: 3, facts: {},
    actions: [move('x', [1, 0], [0, 1]), move('y', [0, 1], [1, 0])],
    expected: null,
  },
  {
    name: '同一單位不能同時撥給兩項必要需求',
    initial: [1, 0, 0], goal: [0, 1, 1], depth: 2, facts: {},
    actions: [move('x', [1, 0, 0], [0, 1, 0]), move('y', [1, 0, 0], [0, 0, 1])],
    expected: null,
  },
  {
    name: '需要確實持有才能消耗並歸還同一資源',
    initial: [0, 0], goal: [0, 1], depth: 2, facts: {},
    actions: [move('x', [1, 0], [1, 1])],
    expected: null,
  },
  {
    name: '額外門檻即使沒消耗也須先成立',
    initial: [0, 0], goal: [0, 1], depth: 2, facts: {},
    actions: [move('x', [0, 0], [0, 1], { needs: [1, 0] })],
    expected: null,
  },
  {
    name: '低價多步修復優於直接高價修復',
    initial: [1, 0, 0], goal: [0, 0, 1], depth: 2, facts: {},
    actions: [
      move('x', [0, 0, 0], [0, 0, 1], { repairCost: 3 }),
      move('y', [1, 0, 0], [0, 1, 0], { repairCost: 1 }),
      move('z', [0, 1, 0], [0, 0, 1]),
    ],
    expected: [1, 2],
  },
  {
    name: '同價同深度兩個實質替代可同時保留',
    initial: [1, 1, 0], goal: [0, 0, 1], depth: 2, facts: {},
    actions: [move('x', [1, 0, 0], [0, 0, 1]), move('y', [0, 1, 0], [0, 0, 1])],
    expected: [0, 1], alternatives: 2,
  },
  {
    name: '既有合法的零步方案沒有修復成本',
    initial: [0, 1], goal: [0, 1], depth: 2, facts: {},
    actions: [move('x', [0, 0], [0, 1], { repairCost: 1 })],
    expected: [0, 0],
  },
  {
    name: '未知只形成提案，否定不允許代為通過',
    initial: [1, 0], goal: [0, 1], depth: 2, facts: { a: 'unknown', b: 'no' },
    actions: [
      move('x', [1, 0], [0, 1], { requires: ['a'], repairCost: 1 }),
      move('y', [1, 0], [0, 1], { requires: ['b'] }),
    ],
    expected: [1, 1], conditional: true,
  },
];

function bestInWorld(result, facts) {
  return result.plans
    .filter(plan => plan.required.every(id => facts.has(id)))
    .map(plan => [plan.repairCost, plan.steps.length])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])[0] ?? null;
}

for (const { name, expected, alternatives, conditional, ...model } of fixed) {
  test(name, () => {
    const result = solve(model);
    assert.equal(result.status, expected ? (conditional ? 'conditional' : 'feasible') : 'bounded-infeasible');
    const facts = new Set(conditional ? ['a'] : []);
    assert.deepEqual(forwardOptimum(model, facts), expected);
    assert.deepEqual(bestInWorld(result, facts), expected);
    if (alternatives) assert.equal(result.plans.length, alternatives);
    for (const plan of result.plans) assert.equal(replay(model, facts, plan.steps), plan.repairCost);
  });
}

test('完整界內無解與工作額度截斷分開，即使已有暫時見證亦不宣稱最佳', () => {
  const { name: _, expected: _expected, ...model } = fixed[4];
  assert.equal(solve({ ...model, depth: 0 }).status, 'bounded-infeasible');
  assert.equal(solve({ ...model, depth: 1 }).plans[0].repairCost, 3);
  const partial = solve(model, 3);
  assert.equal(partial.status, 'feasible');
  assert.equal(partial.complete, false);
  assert.equal(partial.work, 3);
  assert.equal(replay(model, new Set(), partial.plans[0].steps), 3);
  assert.deepEqual(solve(model, 1), { status: 'unknown', plans: [], work: 1 });
});

test('有界整數回歸與獨立正向枚舉在 1,000 個不同模型、8,000 個世界一致', () => {
  let seed = 0x6f10e293;
  function draw(limit) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % limit;
  }
  const labels = ['a', 'b', 'c'];
  const seen = new Set();
  let worlds = 0;
  let witnesses = 0;
  while (seen.size < 1000) {
    const dimension = 2 + draw(3);
    const vector = (bound) => Array.from({ length: dimension }, () => draw(bound));
    const model = {
      initial: vector(3),
      goal: vector(3),
      depth: 1 + draw(4),
      facts: { a: 'unknown', b: 'unknown', c: 'unknown' },
      actions: Array.from({ length: 2 + draw(5) }, (_, id) => move(
        String(id), vector(2), vector(2), {
          repairCost: draw(3),
          requires: labels.filter(() => draw(3) === 0),
          needs: vector(2),
        },
      )),
    };
    const signature = JSON.stringify(model);
    if (seen.has(signature)) continue;
    seen.add(signature);
    const result = solve(model);
    assert.notEqual(result.status, 'unknown', signature);
    for (let mask = 0; mask < 8; mask++) {
      const facts = new Set(labels.filter((_, i) => mask & (1 << i)));
      const expected = forwardOptimum(model, facts);
      assert.deepEqual(bestInWorld(result, facts), expected, signature + ' 世界 ' + mask);
      for (const plan of result.plans.filter(plan => plan.required.every(id => facts.has(id)))) {
        assert.equal(replay(model, facts, plan.steps), plan.repairCost, signature);
        witnesses++;
      }
      worlds++;
    }
  }
  assert.equal(worlds, 8000);
  assert.ok(witnesses >= 1000);
  console.log(JSON.stringify({ models: seen.size, worlds, witnesses }));
});
