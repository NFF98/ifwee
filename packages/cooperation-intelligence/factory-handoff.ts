import { beginProduction, loadApprovedRegistry, proposeGraphCustomization } from '../batch-factory/card-factory.ts';
import type { GraphIntent } from '../batch-factory/card-factory.ts';
import { readCooperationCommitment } from './commitment.ts';
import type { CommitmentState } from './commitment.ts';
import type { CooperationSnapshot } from './privacy.ts';

type Registry = Parameters<typeof loadApprovedRegistry>[0];
type Context = Parameters<typeof beginProduction>[3];
type Semantic = GraphIntent['required'][number];
type TrackingBinding = { type: string; unit: GraphIntent['unit']; metricKey: string; slot?: string };

function outputList(raw: unknown): raw is Semantic[] {
  return Array.isArray(raw) && raw.length <= 3 && new Set(raw).size === raw.length
    && raw.every(value => value === 'total' || value === 'progress' || value === 'ranking');
}

// 此入口只能取得已分享的目標與本人選定的追蹤要求。建立實例仍由既有 Factory 管理。
export async function beginCooperationTracking(
  snapshot: CooperationSnapshot, state: CommitmentState, raw: unknown,
  context: Context, registry: Registry, reviewers: string[], reviewedBindings: readonly TrackingBinding[],
) {
  const unsupported = { status: 'unsupported' as const };
  if (!raw || typeof raw !== 'object' || Object.getPrototypeOf(raw) !== Object.prototype) return unsupported;
  const keys = ['digest', 'goal', 'required', 'forbidden', 'deadline'];
  if (Reflect.ownKeys(raw).length !== keys.length || keys.some(key => {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    return !field?.enumerable || !Object.hasOwn(field, 'value');
  })) return unsupported;
  const { digest, goal, required, forbidden, deadline } = raw as Record<string, unknown>;
  if (digest !== state.proposal.digest || typeof goal !== 'string' || !outputList(required) || !required.length
    || !outputList(forbidden) || (deadline !== null && (typeof deadline !== 'number' || !Number.isSafeInteger(deadline) || deadline < 1))) {
    return unsupported;
  }
  if (!Object.hasOwn(snapshot.members, context.actor)) return unsupported;
  const viewer = { actor: context.actor, epoch: snapshot.members[context.actor]!, group: context.groupId };
  const visible = await readCooperationCommitment(snapshot, viewer, state, context.now);
  if (visible.status !== 'visible' || (visible.phase !== 'committed' && visible.phase !== 'completed')) return unsupported;
  const target = visible.proposal.goal.find(item => item.id === goal);
  if (!target) return unsupported;
  const choices = reviewedBindings.filter(binding => binding.type === target.type && binding.unit === target.unit);
  if (choices.length !== 1) return unsupported;
  const binding = choices[0]!;
  if (required.includes('progress') && !binding.slot) return unsupported;
  const slots = required.includes('progress') ? { [binding.slot!]: target.amount } : {};
  const intent: GraphIntent = {
    schemaVersion: '0.2', metricKey: binding.metricKey, unit: binding.unit,
    required, forbidden, slots, deadline, unresolved: [],
  };
  let approved: Awaited<ReturnType<typeof loadApprovedRegistry>>;
  try {
    approved = await loadApprovedRegistry(registry, { reviewers, now: context.now });
  } catch {
    return unsupported;
  }
  // 私人記憶、資源識別字、個人回答與承諾回執都不傳給 Factory。
  const session = await beginProduction(intent, approved, [], context);
  if (session.status !== 'needs_batch') return { status: 'tracking' as const, session };
  const candidate = await proposeGraphCustomization(intent, approved);
  return candidate ? { status: 'needs_review' as const, candidate } : unsupported;
}
