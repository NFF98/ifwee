// 獨立正向語意：逐一套用可用操作，保留每層相同狀態的最低成本。
export function replay(model, trueFacts, steps) {
  const stock = [...model.initial];
  let cost = 0;
  for (const id of steps) {
    const action = model.actions.find(entry => entry.id === id);
    if (!action || !action.requires.every(fact => trueFacts.has(fact))) return null;
    if (stock.some((value, i) => value < action.spend[i] || value < action.needs[i])) return null;
    for (let i = 0; i < stock.length; i++) {
      stock[i] -= action.spend[i];
      stock[i] += action.produce[i];
    }
    cost += action.repairCost;
  }
  return model.goal.every((amount, i) => stock[i] >= amount) ? cost : null;
}

export function forwardOptimum(model, trueFacts) {
  let states = [{ stock: model.initial, cost: 0 }];
  let best = null;
  for (let depth = 0; depth <= model.depth && states.length; depth++) {
    const next = new Map();
    for (const { stock, cost } of states) {
      if (best && cost >= best[0]) continue;
      if (model.goal.every((amount, i) => stock[i] >= amount)) {
        best = [cost, depth];
        continue;
      }
      if (depth === model.depth) continue;
      for (const action of model.actions) {
        if (action.requires.some(fact => !trueFacts.has(fact))) continue;
        if (action.spend.some((amount, i) => amount > stock[i])) continue;
        if (action.needs.some((amount, i) => amount > stock[i])) continue;
        const updated = stock.map((value, i) => value - action.spend[i] + action.produce[i]);
        const price = cost + action.repairCost;
        const key = JSON.stringify(updated);
        if (!next.has(key) || next.get(key).cost > price) next.set(key, { stock: updated, cost: price });
      }
    }
    states = [...next.values()];
  }
  return best;
}

export function truthTree(worlds, facts) {
  if (worlds.every(world => world.result === worlds[0].result)) return 0;
  let best = Infinity;
  for (const fact of facts) {
    const yes = worlds.filter(world => world.facts.has(fact));
    const no = worlds.filter(world => !world.facts.has(fact));
    if (yes.length && no.length) {
      const remaining = facts.filter(candidate => candidate !== fact);
      best = Math.min(best, 1 + Math.max(truthTree(yes, remaining), truthTree(no, remaining)));
    }
  }
  return best;
}
