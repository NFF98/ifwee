import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  openCooperationProposal, applyCooperationCommand, transactCooperationCommand, readCooperationCommitment,
} from '../../packages/cooperation-intelligence/commitment.ts';

const now = 100;
const scope = { group: 'group-a', round: 'round-a', revision: 1 };
const aya = { actor: 'aya', group: scope.group, epoch: 1 };
const bo = { actor: 'bo', group: scope.group, epoch: 2 };
function fixture() {
  return {
    ...scope, members: { aya: 1, bo: 2, chi: 1 }, closes: 200, reviewed: [],
    grants: [
      ['aya', 1, 'account:seat'], ['bo', 2, 'account:allocated'],
      ['aya', 1, 'offer:allocate'], ['bo', 2, 'offer:allocate'],
    ].map(([actor, epoch, row]) => ({ ...scope, actor, epoch, row, kind: 'share', expires: 180 })),
    model: {
      version: '1', depth: 3, assets: [], facts: [],
      accounts: [
        { id: 'seat', owner: 'aya', type: 'transport', unit: 'seat', amount: 1, reserve: 0 },
        { id: 'allocated', owner: 'bo', type: 'transport', unit: 'seat', amount: 0, reserve: 0 },
      ],
      goal: [{ id: 'allocated', amount: 1 }],
      offers: [{ id: 'allocate', kind: 'transfer', needs: [], requires: [], repairCost: 0, legs: [{ from: 'seat', to: 'allocated', amount: 1 }] }],
    },
  };
}

async function proposal(snapshot) {
  const opened = await openCooperationProposal(snapshot, aya, ['allocate'], now);
  assert.equal(opened.status, 'ready');
  return opened.value;
}

function command(state, op, type = 'confirm', extra = {}) {
  return { op, type, digest: state.proposal.digest, expected: state.version, ...extra };
}

test('所有受影響者本人確認同一計畫，並各自提供履行憑據', async () => {
  const snapshot = fixture();
  const seed = await proposal(snapshot);
  const first = await applyCooperationCommand(snapshot, aya, seed, command(seed, 'one'), now);
  assert.equal(first.status, 'accepted');
  assert.equal(first.value.phase, 'confirming');
  const premature = await applyCooperationCommand(snapshot, aya, first.value, command(first.value, 'early', 'attest', { evidence: 'receipt-a' }), now);
  assert.deepEqual(premature, { status: 'unavailable' });
  const second = await applyCooperationCommand(snapshot, bo, first.value, command(first.value, 'two'), now);
  assert.equal(second.value.phase, 'committed');
  const partiallyDone = await applyCooperationCommand(snapshot, bo, second.value, command(second.value, 'three', 'attest', { evidence: 'receipt-b' }), now);
  assert.equal(partiallyDone.value.phase, 'committed');
  const done = await applyCooperationCommand(snapshot, aya, partiallyDone.value, command(partiallyDone.value, 'four', 'attest', { evidence: 'receipt-a' }), now);
  assert.equal(done.value.phase, 'completed');
  const visible = await readCooperationCommitment(snapshot, aya, done.value, now);
  assert.equal(visible.phase, 'completed');
  assert.ok(visible.confirmedByMe && visible.attestedByMe);
  assert.doesNotMatch(JSON.stringify(visible), /receipt-a|receipt-b|receipts|fingerprint|attestations/);
  assert.deepEqual(await readCooperationCommitment(snapshot, { ...bo, group: 'other' }, done.value, now), { status: 'unavailable' });
  assert.equal(seed.version, 0);
  assert.deepEqual(seed.confirmed, []);
});

test('作廢、偽造、替他人提交、過期和撤回一律不算承諾', async () => {
  const snapshot = fixture();
  const seed = await proposal(snapshot);
  const confirm = command(seed, 'one');
  const edited = structuredClone(snapshot);
  edited.model.offers[0].legs[0].amount = 2;
  const withdrawn = { ...snapshot, grants: snapshot.grants.slice(1) };
  for (const [state, actor, operation, time] of [
    [snapshot, { ...aya, actor: 'chi' }, confirm, now],
    [snapshot, { ...aya, group: 'group-b' }, confirm, now],
    [snapshot, { ...aya, epoch: 9 }, confirm, now],
    [snapshot, aya, { ...confirm, actor: 'bo' }, now],
    [snapshot, aya, { ...confirm, digest: '0'.repeat(64) }, now],
    [snapshot, aya, confirm, 200],
    [snapshot, aya, confirm, 180],
    [{ ...snapshot, revision: 2 }, aya, confirm, now],
    [edited, aya, confirm, now],
    [withdrawn, aya, confirm, now],
  ]) assert.deepEqual(await applyCooperationCommand(state, actor, seed, operation, time), { status: 'unavailable' });
  const refused = await applyCooperationCommand(snapshot, aya, seed, command(seed, 'no', 'refuse'), now);
  assert.equal(refused.value.phase, 'declined');
  assert.deepEqual(await applyCooperationCommand(snapshot, bo, refused.value, command(refused.value, 'yes'), now), { status: 'unavailable' });
});

test('同版本的競爭命令只能成功一次，同一操作重送無副作用並拒絕變造', async () => {
  const snapshot = fixture();
  let current = await proposal(snapshot);
  const store = {
    read: async () => ({ snapshot, value: current, authorityVersion: 3 }),
    compareAndSet: async (expected, next) => {
      if (expected.authorityVersion !== 3 || expected.version !== current.version || now >= expected.validBefore) return false;
      current = next;
      return true;
    },
  };
  const transact = async (viewer, raw) => (await transactCooperationCommand(store, viewer, raw, now)).status;
  const first = command(current, 'one');
  const second = command(current, 'two');
  const race = await Promise.all([transact(aya, first), transact(bo, second)]);
  assert.deepEqual([...race].sort(), ['accepted', 'conflict']);
  assert.equal(current.phase, 'confirming');
  assert.equal(current.version, 1);
  const won = race[0] === 'accepted';
  const active = won ? aya : bo;
  const sent = won ? first : second;
  assert.equal(await transact(active, sent), 'replayed');
  assert.equal(await transact(active, { ...sent, type: 'refuse' }), 'unavailable');
  const other = won ? bo : aya;
  assert.equal(await transact(other, command(current, 'retry')), 'accepted');
  assert.equal(current.phase, 'committed');
});

test('同一步驟名稱下的配方數量修改使原確認失效，即使新方案仍可行', async () => {
  const snapshot = fixture();
  snapshot.model.accounts[0].amount = 2;
  snapshot.model.accounts[0].type = 'raw';
  snapshot.model.offers = [{
    id: 'allocate', kind: 'convert', recipe: 'finish', inputs: ['seat'], outputs: ['allocated'],
    needs: [], requires: [], repairCost: 0,
  }];
  snapshot.reviewed = [{
    id: 'finish', inputs: [{ type: 'raw', unit: 'seat', amount: 1 }],
    outputs: [{ type: 'transport', unit: 'seat', amount: 1 }],
  }];
  const old = await proposal(snapshot);
  const updated = structuredClone(snapshot);
  updated.reviewed[0].inputs[0].amount = 2;
  const newer = await proposal(updated);
  assert.notEqual(old.proposal.digest, newer.proposal.digest);
  assert.deepEqual(await applyCooperationCommand(updated, aya, old, command(old, 'confirm'), now), { status: 'unavailable' });
});

test('授權於讀取至提交之間撤回時，權威版本 CAS 拒絕確認', async () => {
  const snapshot = fixture();
  const value = await proposal(snapshot);
  const before = { snapshot, value, authorityVersion: 5 };
  let authorityVersion = 5;
  const store = {
    read: async () => {
      authorityVersion++;
      return before;
    },
    compareAndSet: async (expected) => expected.authorityVersion === authorityVersion,
  };
  const raced = await transactCooperationCommand(store, aya, command(value, 'race'), now);
  assert.deepEqual(raced, { status: 'conflict' });
  assert.deepEqual(value.confirmed, []);
});

test('提交用交易時間重查每個前置資料的最早授權期限，忽略無關私人資料', async () => {
  const snapshot = fixture();
  snapshot.grants.find(grant => grant.row === 'account:seat').expires = 115;
  snapshot.model.accounts.push({ id: 'secret', owner: 'chi', type: 'transport', unit: 'seat', amount: 2, reserve: 0 });
  snapshot.model.offers.push({
    ...snapshot.model.offers[0], legs: [{ from: 'secret', to: 'allocated', amount: 2 }],
  });
  const value = await proposal(snapshot);
  assert.equal(value.proposal.terms[0].legs[0].from, 'seat');
  const verifyNow = async (commitNow) => transactCooperationCommand({
    read: async () => ({ snapshot, value, authorityVersion: 3 }),
    compareAndSet: async (expected) => {
      assert.equal(expected.validBefore, 115);
      return commitNow < expected.validBefore;
    },
  }, aya, command(value, 'expiring'), now);
  assert.equal((await verifyNow(114)).status, 'accepted');
  assert.deepEqual(await verifyNow(115), { status: 'conflict' });
});
