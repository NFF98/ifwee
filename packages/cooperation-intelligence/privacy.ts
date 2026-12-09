import { explainCooperation } from './domain.ts';
import { solveRound } from './round-core.ts';
import type { FactValue } from './planner.ts';

type Binding = { id: string; owner: string };
type Quantity = { id: string; amount: number };
type Resource = Binding & { type: string; unit: string; amount: number; reserve: number };
type Asset = Binding & { available: ReadonlyArray<readonly [number, number]> };
type Fact = Binding & { value: FactValue; publicValue?: FactValue };
type Offer = { id: string; requires: readonly string[]; needs: readonly Quantity[]; repairCost: number } & (
  | { kind: 'transfer'; legs: ReadonlyArray<{ from: string; to: string; amount: number }> }
  | { kind: 'convert'; recipe: string; inputs: readonly string[]; outputs: readonly string[] }
  | { kind: 'reserve'; result: string; slots: ReadonlyArray<{ asset: string; start: number; end: number }> }
);

type Round = { group: string; round: string; revision: number };
type Grant = Round & { row: string; actor: string; epoch: number; expires: number; kind: 'share' | 'ask' };
type Viewer = { actor: string; group: string; epoch: number; view: 'group' | 'self' };

// 此資料由可信宿主提供。客戶端不能設定成員世代、授權或共同目標。
export type CooperationSnapshot = Round & {
  members: Readonly<Record<string, number>>;
  closes: number;
  grants: readonly Grant[];
  reviewed: unknown;
  model: {
    version: '1';
    depth: number;
    goal: readonly Quantity[];
    accounts: readonly Resource[];
    assets: readonly Asset[];
    facts: readonly Fact[];
    offers: readonly Offer[];
  };
};

function hasMember(snapshot: CooperationSnapshot, actor: string, epoch: number) {
  return Number.isSafeInteger(epoch) && epoch > 0 && Object.hasOwn(snapshot.members, actor)
    && snapshot.members[actor] === epoch;
}

function grantKey(owner: string, kind: Grant['kind'], row: string) {
  return JSON.stringify([owner, kind, row]);
}

function activeGrants(snapshot: CooperationSnapshot, now: number) {
  const grants = new Map<string, number>();
  for (const grant of snapshot.grants) {
    if (grant.group !== snapshot.group || grant.round !== snapshot.round || grant.revision !== snapshot.revision
      || !Number.isSafeInteger(grant.expires) || grant.expires <= now || !hasMember(snapshot, grant.actor, grant.epoch)) continue;
    const key = grantKey(grant.actor, grant.kind, grant.row);
    grants.set(key, Math.max(grants.get(key) ?? 0, grant.expires));
  }
  return grants;
}

function dependencies(offer: Offer): string[] {
  const rows = [
    ...offer.needs.map(need => 'account:' + need.id),
    ...offer.requires.map(fact => 'fact:' + fact),
  ];
  switch (offer.kind) {
    case 'transfer':
      for (const leg of offer.legs) rows.push('account:' + leg.from, 'account:' + leg.to);
      break;
    case 'convert':
      for (const account of [...offer.inputs, ...offer.outputs]) rows.push('account:' + account);
      break;
    case 'reserve':
      rows.push('account:' + offer.result);
      for (const slot of offer.slots) rows.push('asset:' + slot.asset);
  }
  return rows;
}

export function cooperationLease(snapshot: CooperationSnapshot, applied: readonly Offer[], now: number) {
  const { model } = snapshot;
  const grants = activeGrants(snapshot, now);
  const owners = new Map<string, string>();
  for (const [kind, rows] of [['account', model.accounts], ['asset', model.assets], ['fact', model.facts]] as const) {
    for (const { id, owner } of rows) {
      const row = kind + ':' + id;
      if (grants.has(grantKey(owner, 'share', row))) owners.set(row, owner);
    }
  }
  let expires = snapshot.closes;
  const include = (row: string, actor = owners.get(row)) => {
    expires = Math.min(expires, actor ? (grants.get(grantKey(actor, 'share', row)) ?? now) : now);
  };
  for (const goal of model.goal) include('account:' + goal.id);
  for (const offer of applied) {
    for (const row of dependencies(offer)) {
      include(row);
      const owner = owners.get(row);
      if (owner) include('offer:' + offer.id, owner);
    }
  }
  return expires;
}

function scopedModel(snapshot: CooperationSnapshot, viewer: Viewer, now: number) {
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(snapshot.closes) || now >= snapshot.closes || viewer.group !== snapshot.group
    || !hasMember(snapshot, viewer.actor, viewer.epoch)) return { status: 'unavailable' as const };

  const grants = activeGrants(snapshot, now);
  const granted = (owner: string, kind: Grant['kind'], row: string) => grants.has(grantKey(owner, kind, row));
  const visible = (owner: string, row: string) => Object.hasOwn(snapshot.members, owner)
    && ((viewer.view === 'self' && owner === viewer.actor) || granted(owner, 'share', row));
  const { model } = snapshot;
  const accounts = model.accounts.filter(account => visible(account.owner, 'account:' + account.id));
  const assets = model.assets.filter(asset => visible(asset.owner, 'asset:' + asset.id));
  const facts = model.facts.filter(fact => visible(fact.owner, 'fact:' + fact.id));
  const owners = new Map<string, string>();
  for (const [kind, entries] of [['account', accounts], ['asset', assets], ['fact', facts]] as const) {
    for (const entry of entries) owners.set(kind + ':' + entry.id, entry.owner);
  }
  if (!model.goal.every(target => owners.has('account:' + target.id))) {
    return { status: 'awaiting-shared-evidence' as const };
  }

  const offers = model.offers.filter(offer => {
    const people = dependencies(offer).map(row => owners.get(row));
    return people.length > 0 && people.every(owner => owner !== undefined && visible(owner, 'offer:' + offer.id));
  });
  const askable = (fact: Fact) => granted(fact.owner, 'ask', 'fact:' + fact.id);
  return {
    status: 'ready' as const,
    model: {
      ...model, members: Object.keys(snapshot.members), accounts, offers, assets,
      facts: facts.map(fact => {
        const own = viewer.view === 'self' && viewer.actor === fact.owner;
        const value = own ? fact.value : (fact.publicValue ?? fact.value);
        return { id: fact.id, owner: fact.owner, value: value === 'unknown' && !askable(fact) ? 'withheld' : value };
      }),
    },
  };
}

export function projectCooperation(snapshot: CooperationSnapshot, viewer: Viewer, now: number) {
  const scoped = scopedModel(snapshot, viewer, now);
  if (scoped.status !== 'ready') return scoped;
  const result = solveRound({
    kind: 'multi-step', groupId: snapshot.group, roundId: snapshot.round, revision: snapshot.revision,
    deadline: snapshot.closes, now, model: scoped.model, reviewed: snapshot.reviewed,
  });

  if (result.status === 'invalid-input') return { status: 'unavailable' as const };
  const { status, withoutRepair, question } = result;
  const byId = new Map(scoped.model.offers.map(offer => [offer.id, structuredClone(offer)]));
  const accountTypes = new Map(scoped.model.accounts.map(account => [account.id, { type: account.type, unit: account.unit }]));
  const plans = result.plans
    .map(plan => ({ ...plan, terms: plan.steps.map(step => byId.get(step)!) }))
    .sort((a, b) => Number(a.required.length !== 0) - Number(b.required.length !== 0));
  return {
    status, withoutRepair, plans,
    goals: scoped.model.goal.map(target => ({ ...target, ...accountTypes.get(target.id)! })),
    ...(viewer.view === 'self' && question.status === 'ask' && question.owner === viewer.actor ? { question } : {}),
  };
}

export function explainScopedCooperation(snapshot: CooperationSnapshot, viewer: Viewer, steps: readonly string[], now: number) {
  const scoped = scopedModel(snapshot, viewer, now);
  if (scoped.status !== 'ready') return scoped;
  const result = explainCooperation(scoped.model, snapshot.reviewed, steps);
  return result.status === 'invalid-input' ? { status: 'unavailable' as const } : result;
}

export function respondToCooperationQuestion(snapshot: CooperationSnapshot, viewer: Viewer, raw: unknown, now: number) {
  const unavailable = { status: 'unavailable' as const };
  if (!raw || typeof raw !== 'object' || Object.getPrototypeOf(raw) !== Object.prototype) return unavailable;
  const keys = ['round', 'revision', 'fact', 'answer', 'share'];
  if (Reflect.ownKeys(raw).length !== keys.length || keys.some(key => {
    const entry = Object.getOwnPropertyDescriptor(raw, key);
    return !entry?.enumerable || !Object.hasOwn(entry, 'value');
  })) return unavailable;
  const { round, revision, fact, answer, share } = raw as Record<string, unknown>;
  if (round !== snapshot.round || revision !== snapshot.revision || typeof fact !== 'string'
    || (answer !== 'yes' && answer !== 'no' && answer !== 'refuse') || typeof share !== 'boolean') return unavailable;
  const projection = projectCooperation(snapshot, { ...viewer, view: 'self' }, now);
  if (!('question' in projection) || projection.question?.fact !== fact) return unavailable;

  const active = activeGrants(snapshot, now);
  const ask = active.get(grantKey(viewer.actor, 'ask', 'fact:' + fact));
  const release = active.get(grantKey(viewer.actor, 'share', 'fact:' + fact));
  if (!ask || (share && (!release || answer === 'refuse'))) return unavailable;
  const seen = snapshot.model.facts.find(item => item.id === fact && item.owner === viewer.actor);
  if (!seen || seen.value !== 'unknown') return unavailable;
  const value: FactValue = answer === 'refuse' ? 'withheld' : answer;
  const updated = { ...seen, value, publicValue: share ? value : (seen.publicValue ?? seen.value) };
  return {
    status: 'updated' as const,
    validBefore: Math.min(snapshot.closes, ask, share ? release! : Infinity),
    snapshot: { ...snapshot, model: { ...snapshot.model, facts: snapshot.model.facts.map(item => item === seen ? updated : item) } },
  };
}
