import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cpus, platform, release, arch } from 'node:os';
import { performance } from 'node:perf_hooks';
import { discoverCooperation } from '../packages/cooperation-intelligence/domain.ts';
import { projectCooperation } from '../packages/cooperation-intelligence/privacy.ts';
import { searchWorkLimit } from '../packages/cooperation-intelligence/planner.ts';
import { cooperationCases } from '../tests/support/cooperation-cases.mjs';

const members = Array.from({ length: 12 }, (_, i) => 'member-' + (i + 1));
const account = (id, owner, value) => ({ id, owner, type: 'stock', unit: 'item', amount: value, reserve: 0 });
const transfer = (id, from, to, amount, requires = [], repairCost = 0) => ({
  id, kind: 'transfer', legs: [{ from, to, amount }], requires, repairCost, needs: [],
});

function symmetric(options, facts, required = 1) {
  return {
    version: '1', members, depth: 12, assets: [],
    accounts: [...members.map((owner, i) => account('stock-' + i, owner, 1)), account('sink', members[0], 0)],
    facts: facts ? members.map((owner, i) => ({ id: 'fact-' + i, owner, value: 'unknown' })) : [],
    offers: Array.from({ length: options }, (_, i) =>
      transfer('move-' + i, 'stock-' + (i % members.length), 'sink', 1, facts ? ['fact-' + (i % members.length)] : [])),
    goal: [{ id: 'sink', amount: required }],
  };
}

function authorized(model, count, reviewed = []) {
  const actual = [...new Set([
    ...model.accounts.map(row => row.owner),
    ...model.assets.map(row => row.owner),
    ...model.facts.map(row => row.owner),
  ])];
  const people = [...actual, ...members.filter(member => !actual.includes(member))].slice(0, count);
  const scope = { group: 'test-group', round: 'test-round', revision: 1 };
  const grant = (actor, row, kind = 'share') => ({ ...scope, actor, row, kind, epoch: 1, expires: 3 });
  const grants = [
    ...model.accounts.map(row => grant(row.owner, 'account:' + row.id)),
    ...model.assets.map(row => grant(row.owner, 'asset:' + row.id)),
    ...model.facts.flatMap(row => [grant(row.owner, 'fact:' + row.id), grant(row.owner, 'fact:' + row.id, 'ask')]),
    ...model.offers.flatMap(row => people.map(person => grant(person, 'offer:' + row.id))),
  ];
  const snapshot = { ...scope, model, members: Object.fromEntries(people.map(actor => [actor, 1])), closes: 4, reviewed, grants };
  return () => projectCooperation(snapshot, { group: scope.group, actor: people[0], epoch: 1, view: 'self' }, 2);
}

function adapt(index, count) {
  const { model, reviewed } = cooperationCases[index];
  const actual = [...new Set([
    ...model.accounts.map(row => row.owner),
    ...model.assets.map(row => row.owner),
    ...model.facts.map(row => row.owner),
  ])];
  const selected = actual.length > count
    ? { ...model, accounts: model.accounts.map(row => ({ ...row, owner: actual[actual.indexOf(row.owner) % count] })) }
    : model;
  return authorized(selected, count, reviewed);
}

const unknown = symmetric(12, true);
const exhausted = symmetric(64, false, 12);
const overlapping = structuredClone(cooperationCases.find(entry => entry.id === 'room-handover').model);
overlapping.offers[1].slots[0].start--;
const mixed = [
  ['2 人分工', adapt(0, 2), 'feasible'],
  ['6 人交換', adapt(2, 6), 'feasible'],
  ['6 人時段無解', authorized(overlapping, 6), 'bounded-infeasible'],
  ['12 人替代修復', adapt(10, 12), 'feasible'],
  ['12 人詢問', authorized(unknown, 12), 'conditional', 'ask'],
  ['12 人截斷', authorized(exhausted, 12), 'unknown'],
];
const stress = [
  ['12 個未知', () => discoverCooperation(unknown, []), 'conditional', 'ask'],
  ['12 人對稱替代', () => discoverCooperation(symmetric(64, false), []), 'feasible'],
  ['有限域無解', () => discoverCooperation(symmetric(0, false), []), 'bounded-infeasible'],
  ['工作額度耗盡', () => discoverCooperation(exhausted, []), 'unknown'],
  ['活動人數超限', () => discoverCooperation({ ...unknown, members: [...members, 'other'] }, []), 'invalid-input'],
];

function percentile(samples, ratio) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * ratio) - 1];
}

function measure(profile, repeats) {
  const [id, run, expected, question] = profile;
  for (let i = 0; i < 10; i++) run();
  const reported = new Map();
  const elapsed = [];
  for (let i = 0; i < repeats; i++) {
    const started = performance.now();
    const result = run();
    elapsed.push(performance.now() - started);
    assert.equal(result.status, expected, id);
    if (question) assert.equal(result.question?.status, question, id);
    if ('work' in result) assert.ok(result.work <= searchWorkLimit, id);
    if (result.status === 'unknown' && 'plans' in result) assert.deepEqual(result.plans, [], id);
    const outcome = 'question' in result ? result.status + '/' + result.question.status : result.status;
    reported.set(outcome, (reported.get(outcome) ?? 0) + 1);
  }
  return { id, count: elapsed.length, p50Ms: percentile(elapsed, 0.5), p95Ms: percentile(elapsed, 0.95), outcomes: Object.fromEntries(reported), elapsed };
}

const rows = mixed.map(task => measure(task, 50));
const stressRows = stress.map(task => measure(task, 30));
const mixedP95Ms = percentile(rows.flatMap(row => row.elapsed), 0.95);
const output = {
  node: process.version, os: [platform(), release(), arch()].join(' '), cpu: cpus()[0]?.model,
  caseSha256: createHash('sha256').update(readFileSync(new URL('../tests/support/cooperation-cases.mjs', import.meta.url))).digest('hex'),
  warmupPerProfile: 10, mixedSamples: rows.reduce((sum, row) => sum + row.count, 0),
  mixedP95Ms, mixed: rows.map(({ elapsed, ...row }) => row), stress: stressRows.map(({ elapsed, ...row }) => row),
};
console.log(JSON.stringify(output, null, 2));
assert.ok(mixedP95Ms <= 200);
for (const row of stressRows) assert.ok(row.p95Ms <= 200, row.id);
