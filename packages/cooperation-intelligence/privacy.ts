import { discoverCooperation } from './domain.ts';
import type { FactValue } from './planner.ts';

type Binding = { id: string; owner: string };
type Quantity = { id: string; amount: number };
type Resource = Binding & { type: string; unit: string; amount: number; reserve: number };
type Asset = Binding & { available: ReadonlyArray<readonly [number, number]> };
type Fact = Binding & { value: FactValue };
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

export function projectCooperation(snapshot: CooperationSnapshot, viewer: Viewer, now: number) {
  if (!Number.isSafeInteger(now) || now >= snapshot.closes || viewer.group !== snapshot.group
    || !hasMember(snapshot, viewer.actor, viewer.epoch)) return { status: 'unavailable' as const };

  const grants = new Set(snapshot.grants.filter(grant =>
    grant.group === snapshot.group && grant.round === snapshot.round && grant.revision === snapshot.revision
    && grant.expires > now && hasMember(snapshot, grant.actor, grant.epoch))
    .map(grant => JSON.stringify([grant.actor, grant.kind, grant.row])));
  const granted = (owner: string, kind: Grant['kind'], row: string) => grants.has(JSON.stringify([owner, kind, row]));
  const visible = (owner: string, row: string) => Object.hasOwn(snapshot.members, owner)
    && ((viewer.view === 'self' && owner === viewer.actor) || granted(owner, 'share', row));
  const { model } = snapshot;
  const accounts = model.accounts.filter(account => visible(account.owner, 'account:' + account.id));
  const assets = model.assets.filter(asset => visible(asset.owner, 'asset:' + asset.id));
  const facts = model.facts.filter(fact => visible(fact.owner, 'fact:' + fact.id));
  const accountOwners = new Map(accounts.map(account => [account.id, account.owner]));
  const assetOwners = new Map(assets.map(asset => [asset.id, asset.owner]));
  const factOwners = new Map(facts.map(fact => [fact.id, fact.owner]));
  if (!model.goal.every(target => accountOwners.has(target.id))) {
    return { status: 'awaiting-shared-evidence' as const };
  }

  const offers = model.offers.filter(offer => {
    const people = offer.needs.map(need => accountOwners.get(need.id));
    for (const fact of offer.requires) people.push(factOwners.get(fact));
    switch (offer.kind) {
      case 'transfer':
        for (const leg of offer.legs) people.push(accountOwners.get(leg.from), accountOwners.get(leg.to));
        break;
      case 'convert':
        for (const account of [...offer.inputs, ...offer.outputs]) people.push(accountOwners.get(account));
        break;
      case 'reserve':
        people.push(accountOwners.get(offer.result));
        for (const slot of offer.slots) people.push(assetOwners.get(slot.asset));
    }
    return people.length > 0 && people.every(owner => owner !== undefined && visible(owner, 'offer:' + offer.id));
  });
  const askable = (fact: Fact) => granted(fact.owner, 'ask', 'fact:' + fact.id);
  const result = discoverCooperation({
    ...model, members: Object.keys(snapshot.members), accounts, offers, assets,
    facts: facts.map(fact => fact.value === 'unknown' && !askable(fact) ? { ...fact, value: 'withheld' } : fact),
  }, snapshot.reviewed);

  if (result.status === 'invalid-input') return { status: 'unavailable' as const };
  const { status, withoutRepair, question } = result;
  const plans = [...result.plans].sort((a, b) => Number(a.required.length !== 0) - Number(b.required.length !== 0));
  return {
    status, withoutRepair, plans,
    ...(viewer.view === 'self' && question.status === 'ask' && question.owner === viewer.actor ? { question } : {}),
  };
}
