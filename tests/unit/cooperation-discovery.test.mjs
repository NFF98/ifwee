import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileCooperationModel, discoverCooperation } from '../../packages/cooperation-intelligence/domain.ts';
import { cooperationCases } from '../support/cooperation-cases.mjs';
import { replay, forwardOptimum } from '../support/cooperation-oracle.mjs';

test('同一入口通過六種結構 12 組正例與相鄰反例，並超越現狀與單步基準', () => {
  let newOpportunities = 0;
  const cases = [];
  for (const { id, model, reviewed, expected, removed } of cooperationCases) {
    const before = discoverCooperation({ ...model, depth: 0 }, reviewed);
    const oneStep = discoverCooperation({ ...model, depth: 1 }, reviewed);
    const after = discoverCooperation(model, reviewed);
    const adjacent = discoverCooperation({ ...model, offers: model.offers.filter(offer => offer.id !== removed) }, reviewed);
    assert.equal(before.status, 'bounded-infeasible', id);
    assert.equal(oneStep.status, 'bounded-infeasible', id);
    assert.equal(after.status, 'feasible', id);
    assert.equal(adjacent.status, 'bounded-infeasible', id);
    const compiled = compileCooperationModel(model, reviewed).model;
    assert.deepEqual(forwardOptimum(compiled, new Set()), expected, id);
    for (const plan of after.plans) {
      assert.deepEqual([plan.repairCost, plan.steps.length], expected, id);
      assert.equal(replay(compiled, new Set(), plan.steps), expected[0], id);
    }
    assert.ok(after.plans.length > 0, id);
    newOpportunities++;
    cases.push({ id, baseline: before.status, oneStep: oneStep.status, steps: after.plans[0].steps });
  }
  assert.equal(cases.length, 12);
  assert.ok(newOpportunities >= 8);
  console.log(JSON.stringify({ newOpportunities, cases }));
});

test('名稱替換及加入無關資源不改變可達性、代價、長度與對應見證', () => {
  for (const { id, model, reviewed, expected } of cooperationCases) {
    const renamed = structuredClone(model);
    renamed.offers = renamed.offers.map(offer => ({ ...offer, id: 'alt-' + offer.id }));
    renamed.accounts.push({ id: 'unused', type: 'irrelevant', owner: 'bo', unit: 'unit', amount: 3, reserve: 2 });
    const after = discoverCooperation(renamed, reviewed);
    assert.equal(after.status, 'feasible', id);
    const before = discoverCooperation(model, reviewed);
    assert.deepEqual(after.plans.map(plan => [plan.repairCost, plan.steps.length]), before.plans.map(() => expected));
    assert.deepEqual(after.plans.map(plan => plan.steps.map(step => step.slice(4))), before.plans.map(plan => plan.steps));
  }
});
