import { cooperationLease, projectCooperation } from './privacy.ts';
import type { CooperationSnapshot } from './privacy.ts';

type Actor = { actor: string; group: string; epoch: number };
type Proposal = {
  group: string;
  round: string;
  revision: number;
  closes: number;
  steps: readonly string[];
  participants: readonly { actor: string; epoch: number }[];
  terms: CooperationSnapshot['model']['offers'];
  goal: readonly { id: string; amount: number; type: string; unit: string }[];
  rules: readonly unknown[];
  digest: string;
};
type Operation = {
  actor: string;
  op: string;
  fingerprint: string;
  version: number;
};
export type CommitmentState = {
  proposal: Proposal;
  phase: 'confirming' | 'declined' | 'committed' | 'completed';
  version: number;
  confirmed: readonly string[];
  attestations: readonly { actor: string; evidence: string }[];
  receipts: readonly Operation[];
};
type Command = { op: string; digest: string; expected: number } & (
  | { type: 'confirm' | 'refuse' }
  | { type: 'attest'; evidence: string }
);
type Outcome =
  | { status: 'unavailable' | 'conflict' }
  | { status: 'replayed'; version: number }
  | { status: 'accepted'; value: CommitmentState; validBefore: number };

type AuthorityState = { snapshot: CooperationSnapshot; value: CommitmentState; authorityVersion: number };
export type CommitmentStore = {
  read: () => Promise<AuthorityState>;
  // 以交易內的權威時鐘核對 validBefore，並同時核對兩個版本。
  compareAndSet: (expected: { authorityVersion: number; version: number; validBefore: number }, value: CommitmentState) => Promise<boolean>;
};

const unavailable = { status: 'unavailable' } as const;

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const entries = Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return '{' + entries.map(([key, entry]) => JSON.stringify(key) + ':' + canonical(entry)).join(',') + '}';
}

async function sha256(value: unknown) {
  const bytes = new TextEncoder().encode(canonical(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function currentProposal(snapshot: CooperationSnapshot, viewer: Actor, steps: readonly string[], now: number) {
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > 12) return null;
  const result = projectCooperation(snapshot, { ...viewer, view: 'group' }, now);
  if (result.status !== 'feasible') return null;
  const candidate = result.plans.find(plan => plan.required.length === 0
    && plan.steps.length === steps.length && plan.steps.every((step, i) => step === steps[i]));
  if (!candidate || !candidate.participants.includes(viewer.actor)) return null;
  const { terms } = candidate;
  const recipes = new Set(terms.filter(offer => offer.kind === 'convert').map(offer => offer.recipe));
  const reviewed: unknown[] = Array.isArray(snapshot.reviewed) ? snapshot.reviewed : [];
  const rules = reviewed.filter(item => typeof item === 'object' && item !== null
    && 'id' in item && typeof item.id === 'string' && recipes.has(item.id));
  const participants = candidate.participants.map(actor => ({ actor, epoch: snapshot.members[actor]! }));
  const proposal = structuredClone({
    group: snapshot.group, round: snapshot.round, revision: snapshot.revision, closes: snapshot.closes,
    steps: candidate.steps, participants, terms, rules, goal: result.goals,
  });
  return { ...proposal, digest: await sha256(proposal) };
}

export async function openCooperationProposal(
  snapshot: CooperationSnapshot, viewer: Actor, steps: readonly string[], now: number,
): Promise<{ status: 'ready'; value: CommitmentState } | typeof unavailable> {
  const proposal = await currentProposal(snapshot, viewer, steps, now);
  if (!proposal) return unavailable;
  return {
    status: 'ready',
    value: { proposal, phase: 'confirming', version: 0, confirmed: [], attestations: [], receipts: [] },
  };
}

function parseCommand(raw: unknown): Command | null {
  if (!raw || typeof raw !== 'object' || Object.getPrototypeOf(raw) !== Object.prototype) return null;
  const candidate = raw as Record<string, unknown>;
  const keys = ['op', 'type', 'digest', 'expected'];
  const type = Object.getOwnPropertyDescriptor(raw, 'type')?.value;
  if (type !== 'confirm' && type !== 'refuse' && type !== 'attest') return null;
  if (type === 'attest') keys.push('evidence');
  if (Reflect.ownKeys(raw).length !== keys.length || keys.some(key => {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    return !field?.enumerable || !Object.hasOwn(field, 'value');
  })) return null;
  const { op, digest, expected, evidence } = candidate;
  if (typeof op !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(op)) return null;
  if (typeof digest !== 'string' || !/^[0-9a-f]{64}$/.test(digest)) return null;
  if (typeof expected !== 'number' || !Number.isSafeInteger(expected) || expected < 0) return null;
  if (type !== 'attest') return { op, type, digest, expected };
  if (typeof evidence !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(evidence)) return null;
  return { op, type, digest, expected, evidence };
}

export async function applyCooperationCommand(
  snapshot: CooperationSnapshot, viewer: Actor, state: CommitmentState, raw: unknown, now: number,
): Promise<Outcome> {
  const command = parseCommand(raw);
  if (!command || command.digest !== state.proposal.digest || snapshot.group !== state.proposal.group
    || snapshot.round !== state.proposal.round || snapshot.revision !== state.proposal.revision) return unavailable;
  const latest = await currentProposal(snapshot, viewer, state.proposal.steps, now);
  if (!latest || latest.digest !== state.proposal.digest) return unavailable;
  const validBefore = cooperationLease(snapshot, latest.terms, now);
  if (validBefore <= now) return unavailable;
  const fingerprint = canonical(command);
  const previous = state.receipts.find(receipt => receipt.actor === viewer.actor && receipt.op === command.op);
  if (previous) return previous.fingerprint === fingerprint ? { status: 'replayed', version: previous.version } : unavailable;
  if (command.expected !== state.version) return { status: 'conflict' };
  const version = state.version + 1;
  const receipts = [...state.receipts, { actor: viewer.actor, op: command.op, fingerprint, version }];
  const participants = latest.participants.length;
  if (command.type === 'attest') {
    if (state.phase !== 'committed' || state.attestations.some(item => item.actor === viewer.actor || item.evidence === command.evidence)) {
      return unavailable;
    }
    const attestations = [...state.attestations, { actor: viewer.actor, evidence: command.evidence }];
    const phase = attestations.length === participants ? 'completed' : 'committed';
    return { status: 'accepted', validBefore, value: { ...state, version, receipts, attestations, phase } };
  }
  if (state.phase !== 'confirming') return unavailable;
  if (command.type === 'refuse') {
    return { status: 'accepted', validBefore, value: { ...state, version, receipts, phase: 'declined' } };
  }
  if (state.confirmed.includes(viewer.actor)) return unavailable;
  const confirmed = [...state.confirmed, viewer.actor];
  const phase = confirmed.length === participants ? 'committed' : 'confirming';
  return { status: 'accepted', validBefore, value: { ...state, version, receipts, confirmed, phase } };
}

export async function readCooperationCommitment(snapshot: CooperationSnapshot, viewer: Actor, state: CommitmentState, now: number) {
  const latest = await currentProposal(snapshot, viewer, state.proposal.steps, now);
  if (!latest || latest.digest !== state.proposal.digest) return unavailable;
  return {
    status: 'visible' as const,
    proposal: latest,
    phase: state.phase,
    version: state.version,
    confirmedByMe: state.confirmed.includes(viewer.actor),
    attestedByMe: state.attestations.some(item => item.actor === viewer.actor),
  };
}

export async function transactCooperationCommand(store: CommitmentStore, viewer: Actor, raw: unknown, now: number): Promise<Outcome> {
  const { value, snapshot, authorityVersion } = await store.read();
  const result = await applyCooperationCommand(snapshot, viewer, value, raw, now);
  if (result.status !== 'accepted') return result;
  const saved = await store.compareAndSet({ authorityVersion, version: value.version, validBefore: result.validBefore }, result.value);
  return saved ? result : { status: 'conflict' };
}
