import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectCooperation } from '../../packages/cooperation-intelligence/privacy.ts';

const NOW = 1000;
function fixture() {
  const scope = { group: 'g', round: 'r', revision: 1 };
  const members = { aya: 1, bo: 2, chi: 1 };
  const accounts = [
    { id: 'public', owner: 'aya', type: 'wood', unit: 'piece', amount: 1, reserve: 0 },
    { id: 'private', owner: 'bo', type: 'wood', unit: 'piece', amount: 1, reserve: 0 },
    { id: 'target', owner: 'aya', type: 'wood', unit: 'piece', amount: 0, reserve: 0 },
  ];
  const offers = [
    { id: 'a', kind: 'transfer', requires: ['ready'], needs: [], repairCost: 0, legs: [{ from: 'public', to: 'target', amount: 1 }] },
    { id: 'b', kind: 'transfer', requires: [], needs: [], repairCost: 0, legs: [{ from: 'private', to: 'target', amount: 1 }] },
  ];
  const facts = [{ id: 'ready', owner: 'aya', value: 'unknown' }];
  const model = { version: '1', members: Object.keys(members), depth: 4, goal: [{ id: 'target', amount: 1 }], accounts, assets: [], facts, offers };
  function grant(row, actor, kind = 'share') {
    return { ...scope, row, actor, kind, epoch: members[actor], expires: NOW + 20 };
  }
  return {
    ...scope, members, closes: NOW + 30, model, reviewed: [],
    grants: [
      grant('account:public', 'aya'), grant('account:target', 'aya'), grant('fact:ready', 'aya'),
      grant('offer:a', 'aya'), grant('offer:b', 'aya'), grant('offer:b', 'bo'), grant('fact:ready', 'aya', 'ask'),
    ],
  };
}

function viewer(actor, group = 'g', view = 'group', epoch = actor === 'bo' ? 2 : 1) {
  return { actor, group, view, epoch };
}

test('群組及他人預覽先過濾私密來源，再計算候選、排序、阻礙及問題', () => {
  const first = fixture();
  const changed = structuredClone(first);
  changed.model.accounts[1].amount = 'invalid-private-value';
  for (const view of [viewer('aya'), viewer('aya', 'g', 'self'), viewer('chi')]) {
    const output = projectCooperation(first, view, NOW);
    assert.deepEqual(projectCooperation(changed, view, NOW), output);
    const json = JSON.stringify(output);
    assert.doesNotMatch(json, /private|work|invalid/);
    assert.equal(output.status, 'conditional');
    assert.deepEqual(output.plans.map(plan => plan.steps), [['a']]);
  }
  assert.deepEqual(projectCooperation(first, viewer('bo', 'g', 'self'), NOW).plans.map(plan => plan.steps), [['b'], ['a']]);
  assert.notDeepEqual(projectCooperation(changed, viewer('bo', 'g', 'self'), NOW), projectCooperation(first, viewer('bo', 'g', 'self'), NOW));
});

test('只有本人收到在期限內允許詢問的問題，過期與拒絕詢問維持未知', () => {
  const snapshot = fixture();
  assert.equal(projectCooperation(snapshot, viewer('aya'), NOW).question, undefined);
  assert.equal(projectCooperation(snapshot, viewer('bo', 'g', 'self'), NOW).question, undefined);
  assert.deepEqual(projectCooperation(snapshot, viewer('aya', 'g', 'self'), NOW).question, { status: 'ask', fact: 'ready', owner: 'aya', worst: 1 });
  const withdrew = { ...snapshot, grants: snapshot.grants.filter(grant => grant.kind !== 'ask') };
  const own = projectCooperation(withdrew, viewer('aya', 'g', 'self'), NOW);
  assert.equal(own.status, 'conditional');
  assert.equal(own.question, undefined);
  assert.deepEqual(projectCooperation(snapshot, viewer('aya', 'other'), NOW), { status: 'unavailable' });
  assert.deepEqual(projectCooperation(snapshot, viewer('outsider'), NOW), { status: 'unavailable' });
  assert.deepEqual(projectCooperation(snapshot, viewer('bo', 'g', 'group', 1), NOW), { status: 'unavailable' });
  assert.deepEqual(projectCooperation(snapshot, viewer('aya'), NOW + 30), { status: 'unavailable' });
});

test('其他群組或輪次的授權、撤回及成員世代更新皆不能恢復舊公開資料', () => {
  const snapshot = fixture();
  const old = snapshot.grants.find(grant => grant.row === 'account:public');
  const revoked = { ...snapshot, grants: snapshot.grants.filter(grant => grant !== old) };
  const viewerAya = viewer('aya');
  const without = projectCooperation(revoked, viewerAya, NOW);
  assert.equal(without.status, 'bounded-infeasible');
  for (const stale of [
    { ...old, group: 'different' },
    { ...old, round: 'different' },
    { ...old, revision: 0 },
    { ...old, epoch: 2 },
    { ...old, expires: NOW },
  ]) {
    assert.deepEqual(projectCooperation({ ...revoked, grants: [...revoked.grants, stale] }, viewerAya, NOW), without);
  }
  const missingTarget = { ...snapshot, grants: snapshot.grants.filter(grant => grant.row !== 'account:target') };
  assert.deepEqual(projectCooperation(missingTarget, viewerAya, NOW), { status: 'awaiting-shared-evidence' });
});
