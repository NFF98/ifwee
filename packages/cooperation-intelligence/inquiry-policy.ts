export type Inquiry = { id: string; actor: string; cost: number; availableAt: number; tieOrder?: number };
export type InquiryInput = {
  clauses: readonly (readonly string[])[];
  questions: readonly Inquiry[];
  now: number;
  deadline: number;
  budget: number;
  selectedWitness: boolean;
};
export type InquiryDecision =
  | { kind: 'stop'; reason: 'verified' | 'ruled-out' | 'no-gain' | 'deadline' | 'budget'; work: number }
  | { kind: 'wait'; until: number; work: number }
  | { kind: 'ask'; question: Inquiry; worstCost: number; responsiveLoss: number; robustLoss: number; work: number }
  | { kind: 'unknown'; work: number };

const loss = 100;
const maxWork = 16_000;

// 條件式模型假定每個已授權的對象會明確回答。保守模型另包含不回答的分支。
export function decideInquiry(input: InquiryInput): InquiryDecision {
  const { now, deadline, budget, selectedWitness } = input;
  let work = 0;
  if (selectedWitness) return { kind: 'stop', reason: 'verified', work };
  if (now >= deadline) return { kind: 'stop', reason: 'deadline', work };
  if (budget === 0) return { kind: 'stop', reason: 'budget', work };
  if (!Number.isSafeInteger(budget) || budget < 0 || budget > 12 ||
      input.questions.length > 12 || input.clauses.length > 64) return { kind: 'unknown', work };
  const sorted = [...input.questions].sort((a, b) => (a.tieOrder ?? 0) - (b.tieOrder ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const bits = new Map(sorted.map((q, index) => [q.id, 1 << index]));
  if (bits.size !== sorted.length || sorted.some(q => !Number.isSafeInteger(q.cost) || q.cost < 1 || q.cost > loss ||
      !Number.isSafeInteger(q.availableAt) || (q.tieOrder !== undefined && !Number.isSafeInteger(q.tieOrder)))) return { kind: 'unknown', work };
  const clauses = input.clauses.map(clause => clause.reduce((mask, id) => mask | (bits.get(id) ?? 0), 0));
  if (input.clauses.some(clause => !clause.length || clause.some(id => !bits.has(id)))) return { kind: 'unknown', work };
  if (!clauses.length) return { kind: 'stop', reason: 'ruled-out', work };
  const relevant = clauses.reduce((mask, term) => mask | term, 0);
  const askable = sorted.reduce((mask, q, index) => q.availableAt <= now ? mask | (1 << index) : mask, 0);
  const memo = new Map<string, { value: number; bit: number }>();
  const absolute = Symbol('exhausted');
  function evaluate(yes: number, no: number, available: number, left: number) {
    const key = [yes, no, available, left].join('/');
    const previous = memo.get(key);
    if (previous) return previous;
    if (++work > maxWork) throw absolute;
    const compatible = clauses.filter(clause => !(clause & no));
    if (!compatible.length || compatible.some(clause => (clause & yes) === clause)) return { value: 0, bit: 0 };
    let best = { value: loss, bit: 0 };
    if (!left) return best;
    // 完成支配的合取對決策無影響。只展開剩餘的極小合取。
    const residual = [...new Set(compatible.map(clause => clause & ~yes))];
    const minimal = residual.filter(term => !residual.some(other => other !== term && (term & other) === other));
    const needed = minimal.reduce((mask, term) => mask | term, 0);
    if (minimal.length === 1 || minimal.every(term => (term & (term - 1)) === 0)) {
      // 單一合取的全是分支、單項析取的全否分支，都必須逐一問完。
      const remaining = sorted.filter((_, index) => needed & (1 << index));
      const total = remaining.reduce((sum, question) => sum + question.cost, 0);
      const exact = (needed & ~available) === 0 && remaining.length <= left && total < loss
        ? { value: total, bit: needed & -needed } : best;
      memo.set(key, exact);
      return exact;
    }
    let options = needed & available;
    while (options) {
      const bit = options & -options;
      options ^= bit;
      const rest = available ^ bit;
      const cost = sorted[Math.log2(bit)]!.cost;
      const a = evaluate(yes | bit, no, rest, left - 1).value;
      const b = evaluate(yes, no | bit, rest, left - 1).value;
      const worst = Math.max(a, b);
      if (cost + worst < best.value) best = { value: cost + worst, bit };
    }
    memo.set(key, best);
    return best;
  }
  try {
    // 在未決定的根狀態，所有人均可不回答，保留兩類世界。任一付費詢問
    // 在該分支使總損失大於 100，故保守問題的最優解是直接停止。
    const responsive = evaluate(0, 0, askable, budget);
    if (responsive.bit) return { kind: 'ask', question: sorted[Math.log2(responsive.bit)]!,
      worstCost: budget * Math.max(...sorted.map(question => question.cost)),
      responsiveLoss: responsive.value, robustLoss: loss, work };
    // Waiting is useful only if a reachable future availability state permits
    // a strict improvement over stopping with the same remaining budget.
    // No reply probabilities or waiting-cost estimates are assumed here.
    const future = [...new Set(sorted.filter((question, i) =>
      (relevant & (1 << i)) && question.availableAt > now && question.availableAt < deadline)
      .map(question => question.availableAt))].sort((a, b) => a - b);
    for (const until of future) {
      const futureAvailable = sorted.reduce((mask, q, index) =>
        q.availableAt <= until ? mask | (1 << index) : mask, 0);
      const candidate = evaluate(0, 0, futureAvailable, budget);
      if (candidate.bit && candidate.value < loss) return { kind: 'wait', until, work };
    }
    return { kind: 'stop', reason: 'no-gain', work };
  } catch (error) {
    if (error !== absolute) throw error;
    return { kind: 'unknown', work };
  }
}
