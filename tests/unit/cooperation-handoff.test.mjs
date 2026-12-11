import { test } from 'node:test';
import assert from 'node:assert/strict';
import graphFixtures from '../../fixtures/graph-v02/specs.json' with { type: 'json' };
import { beginCooperationTracking } from '../../packages/cooperation-intelligence/factory-handoff.ts';
import { applyCooperationCommand, openCooperationProposal } from '../../packages/cooperation-intelligence/commitment.ts';
import { answerProduction, compileExperience, createApprovedInstance, previewProduction, reviewCandidate } from '../../packages/batch-factory/card-factory.ts';
import { executeGraph, readGraphProjection } from '../../packages/social-function-runtime/graph.ts';
import { parseSurface } from '../../packages/a2ui-adapter/surface.ts';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [owner, friend, group, instanceId, reviewer] = [1, 2, 3, 4, 5].map(uuid);
const now = 100;
const context = { actor: owner, groupId: group, members: [owner, friend], now };
const bindings = [{ type: 'walking-distance', unit: 'km', metricKey: 'walk_distance', slot: 'target' }];

async function arrangement() {
  const scope = { group, round: 'round', revision: 1 };
  const offer = {
    id: 'allocate', kind: 'transfer', needs: [], requires: [], repairCost: 0,
    legs: [{ from: 'spare', to: 'goal', amount: 10 }],
  };
  const snapshot = {
    ...scope, members: { [owner]: 1, [friend]: 2 }, closes: 300, reviewed: [],
    grants: [
      [owner, 1, 'account:spare'], [friend, 2, 'account:goal'],
      [owner, 1, 'offer:allocate'], [friend, 2, 'offer:allocate'],
    ].map(([actor, epoch, row]) => ({ ...scope, actor, epoch, row, kind: 'share', expires: 300 })),
    model: {
      version: '1', depth: 3, goal: [{ id: 'goal', amount: 10 }], assets: [], facts: [], offers: [offer],
      accounts: [
        { id: 'spare', owner, type: 'walking-distance', unit: 'km', amount: 10, reserve: 0 },
        { id: 'goal', owner: friend, type: 'walking-distance', unit: 'km', amount: 0, reserve: 0 },
      ],
    },
  };
  const opened = await openCooperationProposal(snapshot, { actor: owner, epoch: 1, group }, ['allocate'], now);
  let state = opened.value;
  const pending = state;
  for (const [actor, epoch] of [[owner, 1], [friend, 2]]) {
    const result = await applyCooperationCommand(snapshot, { actor, epoch, group }, state, {
      type: 'confirm', op: 'confirm', digest: state.proposal.digest, expected: state.version,
    }, now);
    assert.equal(result.status, 'accepted');
    state = result.value;
  }
  const request = { digest: state.proposal.digest, goal: 'goal', required: ['progress'], forbidden: ['ranking'], deadline: null };
  return { snapshot, pending, state, request };
}

async function approved(spec) {
  const report = await reviewCandidate({ metricKey: 'walk_distance', spec });
  return { candidate: report.candidate, approval: { hash: report.hash, reviewerId: reviewer, approvedAt: 50, scope: 'global' } };
}

test('公開已承諾的目標沿用既有目錄、確認、權威 Runtime 和 A2UI', async () => {
  const { snapshot, state, request } = await arrangement();
  const records = [await approved(graphFixtures.progress)];
  const outcome = await beginCooperationTracking(snapshot, state, request, context, records, [reviewer], bindings);
  assert.equal(outcome.status, 'tracking');
  const session = outcome.session;
  assert.equal(session.status, 'clarify');
  assert.equal(session.question.id, 'deadline');
  assert.deepEqual(session.request, {
    schemaVersion: '0.2', metricKey: 'walk_distance', unit: 'km', required: ['progress'],
    forbidden: ['ranking'], slots: { target: 10 }, deadline: null, unresolved: [],
  });
  assert.doesNotMatch(JSON.stringify(session.request), /spare|allocate|confirm|receipt/);
  const stale = { revision: 0, challengeHash: 'bad', questionId: 'deadline', value: 250 };
  await assert.rejects(answerProduction(session, stale, records, [], context), /STALE_OR_INVALID_ANSWER/);
  const answered = await answerProduction(session, { ...stale, challengeHash: session.hash }, records, [], context);
  const preview = await previewProduction(answered, records, [], context);
  const approval = { actor: owner, hash: preview.hash, confirmed: false };
  const meta = { id: instanceId, groupId: group, deadline: 250 };
  await assert.rejects(createApprovedInstance(preview, approval, meta, records, context), /CONFIRMATION_MISMATCH/);
  let instance = await createApprovedInstance(preview, { ...approval, confirmed: true }, meta, records, context);
  const outsider = { ...context, actor: uuid(10) };
  assert.equal(executeGraph(instance, { instanceId, operationId: uuid(18), expectedRevision: instance.revision, event: 'join', payload: {} }, outsider).ok, false);
  for (const [offset, event, payload] of [[21, 'join', {}], [22, 'append_own', { value: 7 }]]) {
    const result = executeGraph(instance, { instanceId, operationId: uuid(offset), expectedRevision: instance.revision, event, payload }, context);
    assert.equal(result.ok, true);
    instance = result.state;
  }
  const projection = readGraphProjection(instance, context);
  assert.deepEqual(projection.results.map(row => row.value), [{ current: 7, target: 10, met: false }]);
  const wire = compileExperience('cooperation-tracking', projection, { viewerId: owner, width: 400, fontScale: 1, mode: 'inline' });
  assert.equal(wire.status, 'pass');
  assert.throws(() => parseSurface(wire.wire), /UNSUPPORTED_SURFACE/);
  const safe = parseSurface(wire.wire, 'graph');
  assert.deepEqual([...safe.components.values()].filter(component => component.component === 'Button')
    .map(button => button.action.name), ['append_own']);
});

test('合法客製停在待審，缺少對應或未授權時拒絕交接', async () => {
  const { snapshot, pending, state, request } = await arrangement();
  const source = await approved(graphFixtures.mixed);
  const intent = { ...request, required: ['total', 'progress'] };
  const tracking = (model, chosen, payload, ctx = context, library = [source], rules = bindings) =>
    beginCooperationTracking(model, chosen, payload, ctx, library, [reviewer], rules);
  const customized = await tracking(snapshot, state, intent);
  assert.equal(customized.status, 'needs_review');
  assert.equal(customized.candidate.sourceHash, source.approval.hash);
  assert.notEqual(customized.candidate.candidateHash, source.approval.hash);
  assert.deepEqual(customized.candidate.candidate.spec.results.map(result => result.semantic).sort(), ['progress', 'total']);
  const invalidRegistry = [{ candidate: customized.candidate.candidate, approval: source.approval }];
  const unsupported = { status: 'unsupported' };
  assert.deepEqual(await tracking(snapshot, pending, intent), unsupported);
  assert.deepEqual(await tracking(snapshot, state, { ...intent, goal: 'spare' }), unsupported);
  assert.deepEqual(await tracking(snapshot, state, intent, { ...context, groupId: uuid(44) }), unsupported);
  assert.deepEqual(await tracking(snapshot, state, intent, context, invalidRegistry), unsupported);
  assert.deepEqual(await tracking(snapshot, state, intent, context, [source], [{ ...bindings[0], unit: 'min' }]), unsupported);
});
