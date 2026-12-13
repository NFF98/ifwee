import { searchWorkLimit, solve } from './planner.ts';
import type { Action, FactValue, Model, Plan } from './planner.ts';
import { selectQuestion } from './questions.ts';
import {minimalConflict,minimalRepairs} from './gap.ts';
import type {Objective} from './pareto.ts';

type Entry = Record<string, unknown>;
type Quantity = { id: string; amount: number };
type Account = Quantity & { owner: string; type: string; unit: string; reserve: number };
type Fact = { id: string; owner: string; value: FactValue };
type Slot = { asset: string; start: number; end: number };
type Asset = { id: string; owner: string; available: [number, number][] };
type RecipeLine = { type: string; unit: string; amount: number };
type Recipe = { id: string; inputs: RecipeLine[]; outputs: RecipeLine[] };
type Offer = {
  id: string;
  cost: number;
  needs: Quantity[];
  requires: string[];
  spend: Quantity[];
  produce: Quantity[];
  slots: Slot[];
};

const maxAmount = 1_000_000_000;
const invalid = new Error('INVALID_COOPERATION_DOMAIN');

function check(condition: unknown): asserts condition {
  if (!condition) throw invalid;
}

function record(raw: unknown, keys: string): Entry {
  check(typeof raw === 'object' && raw !== null);
  const proto = Object.getPrototypeOf(raw);
  check(proto === Object.prototype || proto === null);
  const fields = keys.split(' ');
  check(Reflect.ownKeys(raw).length === fields.length);
  for (const key of fields) check(isDataProperty(raw, key));
  return raw as Entry;
}

function list(raw: unknown, max: number, min = 0): unknown[] {
  check(Array.isArray(raw) && Object.getPrototypeOf(raw) === Array.prototype);
  check(raw.length >= min && raw.length <= max && Reflect.ownKeys(raw).length === raw.length + 1);
  for (let i = 0; i < raw.length; i++) check(isDataProperty(raw, String(i)));
  return raw;
}

function isDataProperty(object: object, key: string) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor?.enumerable && Object.hasOwn(descriptor, 'value');
}

function id(raw: unknown): string {
  check(typeof raw === 'string' && raw.length <= 48 && /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(raw));
  return raw;
}

function integer(raw: unknown, max = maxAmount, min = 0): number {
  check(typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= min && raw <= max);
  return raw;
}

function index<T extends { id: string }>(items: T[]) {
  const result = new Map(items.map(item => [item.id, item]));
  check(result.size === items.length);
  return result;
}

function get<K, V>(map: ReadonlyMap<K, V>, key: K): V {
  const value = map.get(key);
  check(value !== undefined);
  return value;
}

function ids(raw: unknown, max: number, min = 0): string[] {
  const result = list(raw, max, min).map(id);
  check(new Set(result).size === result.length);
  return result;
}

function requirements(raw: unknown, accounts: ReadonlyMap<string, Account>, min = 0): Quantity[] {
  const values = list(raw, 64, min).map(item => {
    const row = record(item, 'id amount');
    return { id: get(accounts, id(row.id)).id, amount: integer(row.amount, maxAmount, 1) };
  });
  index(values);
  return values;
}

function recipeLines(raw: unknown): RecipeLine[] {
  return list(raw, 8, 1).map(item => {
    const row = record(item, 'type unit amount');
    const type = id(row.type);
    check(type !== 'reservation');
    return { type, unit: id(row.unit), amount: integer(row.amount, maxAmount, 1) };
  });
}

function quantities(raw: unknown, lines: RecipeLine[], accounts: ReadonlyMap<string, Account>): Quantity[] {
  const bindings = ids(raw, lines.length, lines.length);
  return bindings.map((binding, i) => {
    const account = get(accounts, binding);
    const line = lines[i]!;
    check(line.type === account.type && line.unit === account.unit);
    return { id: binding, amount: line.amount };
  });
}

function interval(start: unknown, end: unknown): [number, number] {
  const first = integer(start, 100_000_000);
  return [first, integer(end, Math.min(100_000_000, first + 10_080), first + 1)];
}

function readOffer(raw: unknown, accounts: Map<string, Account>, facts: Map<string, Fact>, assets: Map<string, Asset>, recipes: Map<string, Recipe>): Offer {
  check(typeof raw === 'object' && raw !== null);
  const kind = Object.getOwnPropertyDescriptor(raw, 'kind')?.value;
  const common = 'id kind repairCost requires needs';
  const payload = kind === 'transfer' ? 'legs' : kind === 'convert' ? 'recipe inputs outputs' : kind === 'reserve' ? 'slots result' : '';
  check(payload);
  const row = record(raw, common + ' ' + payload);
  const offer: Offer = {
    id: id(row.id), cost: integer(row.repairCost),
    needs: requirements(row.needs, accounts),
    requires: ids(row.requires, 64).map(fact => get(facts, fact).id),
    spend: [], produce: [], slots: [],
  };
  if (kind === 'transfer') {
    for (const leg of list(row.legs, 8, 1)) {
      const edge = record(leg, 'from to amount');
      const from = get(accounts, id(edge.from));
      const to = get(accounts, id(edge.to));
      const amount = integer(edge.amount, maxAmount, 1);
      check(from.id !== to.id && from.type === to.type && from.unit === to.unit && from.type !== 'reservation');
      offer.spend.push({ id: from.id, amount });
      offer.produce.push({ id: to.id, amount });
    }
  } else if (kind === 'convert') {
    const recipe = get(recipes, id(row.recipe));
    offer.spend = quantities(row.inputs, recipe.inputs, accounts);
    offer.produce = quantities(row.outputs, recipe.outputs, accounts);
  } else {
    const result = get(accounts, id(row.result));
    check(result.type === 'reservation');
    offer.produce = [{ id: result.id, amount: 1 }];
    offer.slots = list(row.slots, 8, 1).map(item => {
      const slot = record(item, 'asset start end');
      const [start, end] = interval(slot.start, slot.end);
      return { asset: get(assets, id(slot.asset)).id, start, end };
    });
    check(new Set(offer.slots.map(slot => slot.asset)).size === offer.slots.length);
  }
  return offer;
}

export function compileCooperationModel(raw: unknown, reviewed: unknown, memberLimit:12|200=12) {
  const input = record(raw, 'version members accounts goal offers facts assets depth');
  check(input.version === '1');
  const depth = integer(input.depth, 12);
  const members = new Set(ids(input.members, memberLimit, 2));
  const owner = (rawOwner: unknown) => {
    const member = id(rawOwner);
    check(members.has(member));
    return member;
  };
  const accounts = index(list(input.accounts, 64, 1).map(item => {
    const row = record(item, 'id owner type unit amount reserve');
    const account = {
      id: id(row.id), owner: owner(row.owner), type: id(row.type), unit: id(row.unit),
      amount: integer(row.amount), reserve: integer(row.reserve),
    };
    check(account.reserve <= account.amount);
    check(account.type !== 'reservation' || (account.unit === 'flag' && account.amount === 0));
    return account;
  }));
  const facts = index(list(input.facts, memberLimit===12?12:64).map(item => {
    const row = record(item, 'id owner value');
    const value = row.value;
    check(value === 'yes' || value === 'no' || value === 'unknown' || value === 'withheld');
    return { id: id(row.id), owner: owner(row.owner), value } as Fact;
  }));
  const assets = index(list(input.assets, 16).map(item => {
    const row = record(item, 'id owner available');
    const available = list(row.available, 12).map(window => {
      const pair = list(window, 2, 2);
      return interval(pair[0], pair[1]);
    });
    return { id: id(row.id), owner: owner(row.owner), available };
  }));
  const recipes = index(list(reviewed, 32).map(item => {
    const row = record(item, 'id inputs outputs');
    return { id: id(row.id), inputs: recipeLines(row.inputs), outputs: recipeLines(row.outputs) };
  }));
  const offers = index(list(input.offers, 64).map(item => readOffer(item, accounts, facts, assets, recipes)));
  const targets = requirements(input.goal, accounts, 1);
  const initial = [...accounts.values()].map(account => account.amount - account.reserve);
  const goal = initial.map(() => 0);
  const locations = new Map([...accounts.keys()].map((key, i) => [key, i]));
  for (const target of targets) {
    const account = get(accounts, target.id);
    check(account.type !== 'reservation' || target.amount === 1);
    goal[get(locations, target.id)] = Math.max(0, target.amount - account.reserve);
  }

  const allocate = (amount: number) => {
    goal.push(0);
    return initial.push(amount) - 1;
  };
  const slotsByAsset = new Map<string, { start: number; end: number; credit: number }[]>();
  for (const asset of assets.values()) {
    const requested = [...offers.values()].flatMap(offer => offer.slots.filter(slot => slot.asset === asset.id));
    const boundaries = [...new Set([...asset.available.flat(), ...requested.flatMap(slot => [slot.start, slot.end])])].sort((a, b) => a - b);
    const segments = boundaries.slice(1).map((end, i) => ({ start: boundaries[i]!, end }));
    slotsByAsset.set(asset.id, segments.map(segment => ({
      ...segment, credit: allocate(asset.available.some(([start, end]) => start <= segment.start && segment.end <= end) ? 1 : 0),
    })));
    check(initial.length <= 192);
  }

  // 每項已批准評估的提議只代表一次可用機會。
  const offerCredits = new Map([...offers.keys()].map(key => [key, allocate(1)]));
  const reservations = new Map([...accounts.values()].filter(account => account.type === 'reservation')
    .map(account => [account.id, allocate(1)]));
  check(initial.length <= 256);
  const participants = new Map<string, string[]>();
  const actions: Action[] = [...offers.values()].map(offer => {
    const people = new Set<string>();
    const needs = initial.map(() => 0);
    const spend = initial.map(() => 0);
    const produce = initial.map(() => 0);
    for (const [entries, vector] of [[offer.needs, needs], [offer.spend, spend], [offer.produce, produce]] as const) {
      for (const entry of entries) {
        people.add(get(accounts, entry.id).owner);
        vector[get(locations, entry.id)]! += entry.amount;
      }
    }
    for (const fact of offer.requires) people.add(get(facts, fact).owner);
    for (const slot of offer.slots) {
      people.add(get(assets, slot.asset).owner);
      for (const segment of get(slotsByAsset, slot.asset)) {
        if (slot.start <= segment.start && segment.end <= slot.end) spend[segment.credit] = 1;
      }
    }
    for (const entry of offer.produce) {
      const reservation = reservations.get(entry.id);
      if (reservation !== undefined) spend[reservation] = 1;
    }
    spend[get(offerCredits, offer.id)] = 1;
    participants.set(offer.id, [...people].sort());
    return { id: offer.id, needs, spend, produce, requires: offer.requires, repairCost: offer.cost };
  });
  const model: Model = { initial, goal, facts: Object.fromEntries([...facts].map(([key, fact]) => [key, fact.value])), actions, depth, singleUse:true };
  const shortfalls = [...locations]
    .filter(([, i]) => goal[i]! > initial[i]!)
    .map(([id, i]) => ({ id, deficit: goal[i]! - initial[i]! }));
  return { model, participants, facts, shortfalls };
}

function validatedModel(raw: unknown, reviewed: unknown, memberLimit:12|200=12) {
  try {
    return compileCooperationModel(raw, reviewed, memberLimit);
  } catch (error) {
    if (error === invalid) return null;
    throw error;
  }
}

// 此輸入層使用已驗證的群組快照與審核目錄；呼叫端仍需驗證身分和資料分享權限。
export function discoverCooperation(raw: unknown, reviewed: unknown) {
  const input = validatedModel(raw, reviewed);
  if (!input) return { status: 'invalid-input' as const };
  return discoverCompiledCooperation(input);
}

export function discoverCompiledCooperation(input: ReturnType<typeof compileCooperationModel>,objectives?:readonly Objective[],workLimit?:number) {
  const { model, facts, participants } = input;
  const result = solve(model,workLimit,objectives);
  const baseline = model.actions.some(action => action.repairCost > 0)
    ? solve({ ...model, actions: model.actions.filter(action => action.repairCost === 0) })
    : result;
  const question = result.status === 'unknown'
    ? { status: 'unknown' as const }
    : selectQuestion(result.plans.map(plan => plan.required), model.facts);
  const goals=model.goal.flatMap((amount,i)=>amount?[i]:[]);
  const hasUnknown=Object.values(model.facts).some(value=>value==='unknown'||value==='withheld');
  const classify=(investigated:ReturnType<typeof solve>)=>investigated.status==='bounded-infeasible'?'infeasible' as const:
   investigated.status==='feasible'?'feasible' as const:'unknown' as const;
  let budget=3000;
  const evaluate=(candidate:Model)=>{
   if(budget<=0)return 'unknown' as const;
   const tested=solve(candidate,budget);
   budget-=tested.work;
   return classify(tested);
  };
  const gap=result.status==='bounded-infeasible'&&!hasUnknown&&goals.length<=8?
   minimalConflict(goals,subset=>{
    if(subset.length===goals.length)return 'infeasible';
    const included=new Set(subset);
    return evaluate({...model,goal:model.goal.map((amount,index)=>included.has(index)?amount:0)});
   }):undefined;
  const repairActions=model.actions.filter(action=>action.repairCost>0);
  const repairs=baseline.status==='bounded-infeasible'&&result.status==='feasible'&&!hasUnknown&&repairActions.length<=8?
   minimalRepairs(repairActions.map(action=>action.id),enabled=>{
    const accepted=new Set(enabled);
    return evaluate({...model,actions:model.actions.filter(action=>action.repairCost===0||accepted.has(action.id))});
   },24):undefined;
  function describe(plan: Plan) {
    return { ...plan, participants: [...new Set(plan.steps.flatMap(step => get(participants, step)))].sort() };
  }
  return {
    ...result, plans: result.plans.map(describe),
    withoutRepair: baseline.status,
    ...(gap?{gap}:{}),
    ...(repairs?{repairs}:{}),
    question: question.status === 'ask' ? { ...question, owner: get(facts, question.fact).owner } : question,
  };
}

export { validatedModel };

function traceDependencies(model: Model, steps: readonly string[]) {
  const actions = new Map(model.actions.map(action => [action.id, action]));
  const lots: { step: string | null; amount: number }[][] = model.initial.map(amount => [{ step: null, amount }]);
  return steps.map(step => {
    const action = get(actions, step);
    const after = new Set<string>();
    lots.forEach((credits, i) => {
      let consume = action.spend[i]!;
      let required = Math.max(consume, action.needs[i]!);
      for (const lot of credits) {
        if (!required) break;
        const applied = Math.min(required, lot.amount);
        if (applied && lot.step !== null) after.add(lot.step);
        required -= applied;
        const debit = Math.min(consume, applied);
        lot.amount -= debit;
        consume -= debit;
      }
      check(required === 0 && consume === 0);
      if (action.produce[i]! > 0) credits.push({ step, amount: action.produce[i]! });
    });
    return { step, after: [...after].sort() };
  });
}

// 只解釋同一受限輸入內的見證，反事實維持相同事實及硬條件。
export function explainCooperation(raw: unknown, reviewed: unknown, steps: readonly string[]) {
  const input = validatedModel(raw, reviewed);
  if (!input) return { status: 'invalid-input' as const };
  const { model, shortfalls } = input;
  const searched = solve(model);
  const witness = searched.plans.find(plan =>
    plan.steps.length === steps.length && plan.steps.every((step, i) => step === steps[i]));
  if (!witness) return { status: 'unavailable' as const };
  const assumed = new Set(witness.required);
  const facts = Object.fromEntries<FactValue>(Object.entries(model.facts)
    .map(([fact, value]) => [fact, value === 'yes' || assumed.has(fact) ? 'yes' : 'no']));
  const repairs = model.actions.filter(action => action.repairCost > 0 && witness.steps.includes(action.id));
  const budget = Math.floor(searchWorkLimit / (1 + repairs.length));
  const compare = (actions: readonly Action[]) => {
    const result = solve({ ...model, actions, facts }, budget);
    const best = result.plans[0];
    return best
      ? { status: result.status, repairCost: best.repairCost, steps: best.steps }
      : { status: result.status };
  };
  return {
    status: 'explained' as const,
    assumed: witness.required,
    repairCost: witness.repairCost,
    shortfalls,
    dependencies: traceDependencies(model, witness.steps),
    withoutRepair: compare(model.actions.filter(action => action.repairCost === 0)),
    removals: repairs.map(action => ({ step: action.id, result: compare(model.actions.filter(candidate => candidate.id !== action.id)) })),
  };
}
