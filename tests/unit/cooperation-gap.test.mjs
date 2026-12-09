import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileCooperationModel, discoverCooperation, explainCooperation } from '../../packages/cooperation-intelligence/domain.ts';
import { cooperationCases } from '../support/cooperation-cases.mjs';
import { forwardOptimum } from '../support/cooperation-oracle.mjs';

function restoration(unit, cheap, expensive, alternative) {
  const [from, mid, out] = ['source', 'staged', 'target'];
  const members = ['one', 'two', 'three'];
  const accounts = [from, mid, out].map((id, i) => ({
    id, owner: members[i], type: 'resource', unit: 'unit', amount: i === 0 ? unit : 0, reserve: 0,
  }));
  const offer = (id, from, to, repairCost, requires = []) => ({
    id, kind: 'transfer', legs: [{ from, to, amount: unit }], needs: [], repairCost, requires,
  });
  const facts = [{ id: 'unapproved', owner: 'one', value: 'no' }];
  const offers = [
    offer('prohibited', from, out, 0, ['unapproved']),
    offer('repair', from, mid, cheap), offer('deliver', mid, out, 0),
    offer('direct', from, out, expensive),
  ];
  if (alternative) offers.push(offer('alternate', from, mid, cheap));
  return { version: '1', members, accounts, goal: [{ id: out, amount: unit }], facts, offers, assets: [], depth: 4 };
}

test('復原開關與最低修復價在 128 組可重現模型與獨立枚舉一致', () => {
  for (let i = 1; i <= 128; i++) {
    const cost = 1 + (i % 19);
    const hasAlternative = i % 2 === 0;
    const input = restoration(i, cost, cost + 1 + (i % 11), hasAlternative);
    const compiled = compileCooperationModel(input, []).model;
    const expected = forwardOptimum(compiled, new Set());
    assert.deepEqual(expected, [cost, 2]);
    const output = discoverCooperation(input, []);
    assert.equal(output.withoutRepair, 'bounded-infeasible');
    assert.equal(output.status, 'feasible');
    assert.equal(output.plans.length, hasAlternative ? 2 : 1);
    for (const plan of output.plans) {
      assert.deepEqual([plan.repairCost, plan.steps.length], expected);
      assert.notEqual(plan.steps[0], 'prohibited');
    }
  }
});

test('修復解釋保存前置依賴、對照無修復及逐一移除後的結果', () => {
  for (let i = 1; i <= 8; i++) {
    const input = restoration(i, 1, 2, i % 2 === 0);
    if (i % 3 === 0) input.offers = input.offers.filter(step => step.id !== 'direct');
    const plan = discoverCooperation(input, []).plans.find(plan => plan.steps.includes('repair'));
    const explanation = explainCooperation(input, [], plan.steps);
    assert.equal(explanation.status, 'explained');
    assert.deepEqual(explanation.shortfalls, [{ id: 'target', deficit: i }]);
    assert.deepEqual(explanation.dependencies, [
      { step: 'repair', after: [] }, { step: 'deliver', after: ['repair'] },
    ]);
    assert.deepEqual(explanation.withoutRepair, { status: 'bounded-infeasible' });
    assert.equal(explanation.removals[0].step, 'repair');
    assert.equal(explanation.removals[0].result.status, i % 2 !== 0 && i % 3 === 0 ? 'bounded-infeasible' : 'feasible');
    if (explanation.removals[0].result.status === 'feasible') {
      assert.equal(explanation.removals[0].result.repairCost, i % 2 === 0 ? 1 : 2);
    }
  }
  const noRepair = cooperationCases[0];
  const best = discoverCooperation(noRepair.model, noRepair.reviewed).plans[0];
  const explanation = explainCooperation(noRepair.model, noRepair.reviewed, best.steps);
  assert.deepEqual(explanation.withoutRepair, { status: 'feasible', repairCost: 0, steps: best.steps });
  assert.deepEqual(explanation.removals, []);
});
