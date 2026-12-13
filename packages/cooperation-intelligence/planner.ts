import {addAction,addNondominated,dominates,validateObjectives,type Objective} from './pareto.ts';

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
  singleUse?: boolean;
  actions: readonly Action[];
};

export type Plan = { steps: string[]; required: string[]; repairCost: number; objectives?:number[] };

export type SearchResult = {
  status: 'feasible' | 'conditional' | 'bounded-infeasible' | 'unknown';
  plans: Plan[];
  work: number;
  complete?: false;
  frontier?:{objectives:string[];complete:boolean;lowerBounds:number[]};
};

export const searchWorkLimit = 12_000;

type IndexedAction = {
  id: string;
  required: bigint;
  precondition: number[];
  delta: number[];
  cost: number;
};

type Suffix = {
  stock: readonly number[];
  required: bigint;
  cost: number;
  steps: string[];
  values:number[];
};

function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function actionIndex(model: Model, unknown: Map<string, bigint>) {
  const producers: IndexedAction[][] = model.initial.map(() => []);
  const actions = [...model.actions].sort((a, b) => compareId(a.id, b.id));
  for (const action of actions) {
    if (action.requires.some(fact => model.facts[fact] === 'no')) continue;
    const required = action.requires.reduce((mask, fact) => mask | (unknown.get(fact) ?? 0n), 0n);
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

export function solve(model: Model, workLimit = searchWorkLimit, objectives?:readonly Objective[]): SearchResult {
  if(objectives&&!validateObjectives(objectives,model.depth))return {status:'unknown',plans:[],work:0};
  const unknown = new Map(
    Object.keys(model.facts)
      .filter(fact => model.facts[fact] === 'unknown' || model.facts[fact] === 'withheld')
      .sort(compareId)
      .map((fact, i) => [fact, 1n << BigInt(i)] as const),
  );
  const producers = actionIndex(model, unknown);
  const hypotheses = new Map<bigint, Suffix[]>();
  const visited = new Set<string>();
  let retained = 0;
  let frontierWork = 0;
  const record=(node:Suffix)=>{
    if(!objectives){
      keepBest(hypotheses,node.required,node);
      return true;
    }
    const choices=hypotheses.get(node.required)??[];
    frontierWork+=Math.max(1,choices.length)*objectives.length;
    if(frontierWork>1_000_000||retained>=512)return false;
    const size=choices.length;
    const signature=combination(node.steps);
    if(choices.some(choice=>combination(choice.steps)===signature))return true;
    addNondominated(choices,node,choice=>choice.values);
    retained+=choices.length-size;
    hypotheses.set(node.required,choices);
    return true;
  };
  const pending: Suffix[] = [{ stock: model.goal, required: 0n, cost: 0, steps: [],values:objectives?.map(()=>0)??[] }];
  const limit = Math.min(workLimit, searchWorkLimit);
  let work = 0;
  let complete = true;
  search: while (pending.length) {
    if (work >= limit) {
      complete = false;
      break;
    }
    work++;
    const node = pending.pop()!;
    if (node.stock.every((quantity, i) => quantity <= model.initial[i]!)) {
      if(!record(node)){complete=false;break;}
      continue;
    }
    if (node.steps.length === model.depth) continue;
    // 已可實行的前綴優於未完成後綴時，非負貢獻無法逆轉支配，且須覆蓋相同假設。
    const existing=objectives?hypotheses.get(node.required):undefined;
    if(existing&&objectives){
      frontierWork+=existing.length*objectives.length;
      if(frontierWork>1_000_000){complete=false;break;}
      if(existing.some(choice=>dominates(choice.values,node.values)))continue;
    }
    const key = JSON.stringify([combination(node.steps),String(node.required),node.stock]);
    if (visited.has(key)) continue;
    visited.add(key);

    const relevant = new Set<IndexedAction>();
    node.stock.forEach((quantity, i) => {
      if (quantity > 0) producers[i]!.forEach(action => relevant.add(action));
    });
    for (const action of relevant) {
      if (model.singleUse && node.steps.includes(action.id)) continue;
      if (work >= limit) {
        complete = false;
        break search;
      }
      work++;
      const next = {
        stock: node.stock.map((quantity, i) => Math.max(action.precondition[i]!, quantity - action.delta[i]!)),
        required: node.required | action.required,
        cost: node.cost + action.cost,
        steps: [action.id, ...node.steps],
        values:objectives?addAction(objectives,node.values,action.id):[],
      };
      if (next.stock.every((quantity, i) => quantity <= model.initial[i]!)) {
        if(!record(next)){complete=false;break search;}
      } else {
        pending.push(next);
      }
    }
  }

  const plans = [...hypotheses.values()].flat().sort(compareSuffix).map(node => ({
    steps: node.steps,
    required: [...unknown].filter(([, bit]) => node.required & bit).map(([id]) => id),
    repairCost: node.cost,
    ...(objectives?{objectives:node.values}:{}),
  }));
  const status = hypotheses.has(0n) ? 'feasible' : !complete ? 'unknown' : plans.length ? 'conditional' : 'bounded-infeasible';
  return { status, plans, work, ...(!complete&&plans.length?{complete:false as const}:{}),
    ...(objectives?{frontier:{complete,objectives:objectives.map(row=>row.name),lowerBounds:objectives.map(()=>0)}}:{}) };
}
