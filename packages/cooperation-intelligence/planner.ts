export type FactValue = 'yes' | 'no' | 'unknown' | 'withheld';

export type Action = {
  id: string;
  needs: readonly number[];
  spend: readonly number[];
  produce: readonly number[];
  requires: readonly string[];
  repairCost: number;
};

// 僅供已驗證並限制維度的模型使用。
export type Model = {
  initial: readonly number[];
  goal: readonly number[];
  facts: Readonly<Record<string, FactValue>>;
  depth: number;
  actions: readonly Action[];
};

export type Plan = { steps: string[]; required: string[]; repairCost: number };

export type SearchResult = {
  status: 'feasible' | 'conditional' | 'bounded-infeasible' | 'unknown';
  plans: Plan[];
  work: number;
};

export const searchWorkLimit = 12_000;

type IndexedAction = {
  id: string;
  required: number;
  precondition: number[];
  delta: number[];
  cost: number;
};

type Suffix = {
  stock: readonly number[];
  required: number;
  cost: number;
  steps: string[];
};

function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function actionIndex(model: Model, unknown: Map<string, number>) {
  const producers: IndexedAction[][] = model.initial.map(() => []);
  const actions = [...model.actions].sort((a, b) => compareId(a.id, b.id));
  for (const action of actions) {
    if (action.requires.some(fact => model.facts[fact] === 'no')) continue;
    const required = action.requires.reduce((mask, fact) => mask | (unknown.get(fact) ?? 0), 0);
    const delta = action.produce.map((quantity, i) => quantity - action.spend[i]!);
    const precondition = action.needs.map((quantity, i) => Math.max(quantity, action.spend[i]!));
    const indexed = { id: action.id, required, delta, precondition, cost: action.repairCost };
    delta.forEach((change, i) => {
      if (change > 0) producers[i]!.push(indexed);
    });
  }
  return producers;
}

function compareScore(a: Suffix, b: Suffix) {
  return a.cost - b.cost || a.steps.length - b.steps.length;
}

function compareSuffix(a: Suffix, b: Suffix) {
  return compareScore(a, b) || compareId(a.steps.join(','), b.steps.join(','));
}

function combination(steps: readonly string[]) {
  return JSON.stringify([...steps].sort(compareId));
}

function keepBest<K>(index: Map<K, Suffix[]>, key: K, added: Suffix) {
  const choices = index.get(key);
  const best = choices?.[0];
  if (!choices || !best || compareScore(added, best) < 0) {
    index.set(key, [added]);
    return true;
  }
  if (compareScore(added, best) > 0 || choices.length === 2) return false;
  // 同一組動作的不同排序只保留第一個見證。
  if (combination(added.steps) === combination(best.steps)) return false;
  choices.push(added);
  return true;
}

export function solve(model: Model, workLimit = searchWorkLimit): SearchResult {
  const unknown = new Map(
    Object.keys(model.facts)
      .filter(fact => model.facts[fact] === 'unknown' || model.facts[fact] === 'withheld')
      .sort(compareId)
      .map((fact, i) => [fact, 1 << i] as const),
  );
  const producers = actionIndex(model, unknown);
  const hypotheses = new Map<number, Suffix[]>();
  const visited = new Map<string, Suffix[]>();
  const pending: Suffix[] = [{ stock: model.goal, required: 0, cost: 0, steps: [] }];
  const limit = Math.min(workLimit, searchWorkLimit);
  let work = 0;
  while (pending.length) {
    if (work >= limit) return { status: 'unknown', plans: [], work };
    work++;
    const node = pending.pop()!;
    if (node.stock.every((quantity, i) => quantity <= model.initial[i]!)) {
      keepBest(hypotheses, node.required, node);
      continue;
    }
    if (node.steps.length === model.depth) continue;
    const key = `${node.steps.length};${node.required};${node.stock.join(',')}`;
    if (!keepBest(visited, key, node)) continue;

    const relevant = new Set<IndexedAction>();
    node.stock.forEach((quantity, i) => {
      if (quantity > 0) producers[i]!.forEach(action => relevant.add(action));
    });
    for (const action of relevant) {
      if (work >= limit) return { status: 'unknown', plans: [], work };
      work++;
      pending.push({
        stock: node.stock.map((quantity, i) => Math.max(action.precondition[i]!, quantity - action.delta[i]!)),
        required: node.required | action.required,
        cost: node.cost + action.cost,
        steps: [action.id, ...node.steps],
      });
    }
  }

  const plans = [...hypotheses.values()].flat().sort(compareSuffix).map(node => ({
    steps: node.steps,
    required: [...unknown].filter(([, bit]) => node.required & bit).map(([id]) => id),
    repairCost: node.cost,
  }));
  const status = hypotheses.has(0) ? 'feasible' : plans.length ? 'conditional' : 'bounded-infeasible';
  return { status, plans, work };
}
