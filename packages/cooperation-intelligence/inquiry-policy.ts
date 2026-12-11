export type Inquiry = { id: string; actor: string; cost: number; availableAt: number; availableUntil?: number; tieOrder?: number };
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
      !Number.isSafeInteger(q.availableAt) || (q.tieOrder !== undefined && !Number.isSafeInteger(q.tieOrder)) ||
      (q.availableUntil!==undefined&&!Number.isSafeInteger(q.availableUntil)))) return { kind: 'unknown', work };
  const clauses = input.clauses.map(clause => clause.reduce((mask, id) => mask | (bits.get(id) ?? 0), 0));
  if (input.clauses.some(clause => !clause.length || clause.some(id => !bits.has(id)))) return { kind: 'unknown', work };
  if (!clauses.length) return { kind: 'stop', reason: 'ruled-out', work };
  const relevant = clauses.reduce((mask, term) => mask | term, 0);
  const availableAt = (time:number) => sorted.reduce((mask,q,index) =>
    q.availableAt<=time&&time<(q.availableUntil??deadline)?mask|(1<<index):mask,0);
  const starts = [...new Set(sorted.filter((question,index)=>(relevant&(1<<index))&&
    question.availableAt>now&&question.availableAt<Math.min(question.availableUntil??deadline,deadline))
    .map(question=>question.availableAt))].sort((a,b)=>a-b);
  const timeline=[now,...starts];
  const availability=timeline.map(availableAt);
  const memo = new Map<string, { value: number; bit: number; wait?: number }>();
  const absolute = Symbol('exhausted');
  function evaluate(yes: number, no: number, time: number, left: number):{value:number;bit:number;wait?:number} {
    const key = [yes, no, time, left].join('/');
    const previous = memo.get(key);
    if (previous) return previous;
    if (++work > maxWork) throw absolute;
    const compatible = clauses.filter(clause => !(clause & no));
    if (!compatible.length || compatible.some(clause => (clause & yes) === clause)) return { value: 0, bit: 0 };
    let best:{value:number;bit:number;wait?:number} = { value: loss, bit: 0 };
    if (!left) return best;
    // 完成支配的合取對決策無影響。只展開剩餘的極小合取。
    const residual = [...new Set(compatible.map(clause => clause & ~yes))];
    const minimal = residual.filter(term => !residual.some(other => other !== term && (term & other) === other));
    const needed = minimal.reduce((mask, term) => mask | term, 0);
    const available=availability[time]!&~(yes|no);
    if ((needed & ~available) === 0&&(minimal.length === 1 || minimal.every(term => (term & (term - 1)) === 0))) {
      // 單一合取的全是分支、單項析取的全否分支，都必須逐一問完。
      const remaining = sorted.filter((_, index) => needed & (1 << index));
      const total = remaining.reduce((sum, question) => sum + question.cost, 0);
      const exact = remaining.length <= left && total < loss
        ? { value: total, bit: needed & -needed } : best;
      memo.set(key, exact);
      return exact;
    }
    let options = needed & available;
    while (options) {
      const bit = options & -options;
      options ^= bit;
      const cost = sorted[Math.log2(bit)]!.cost;
      const a = evaluate(yes | bit, no, time, left - 1).value;
      const b = evaluate(yes, no | bit, time, left - 1).value;
      const worst = Math.max(a, b);
      if (cost + worst < best.value) best = { value: cost + worst, bit };
    }
    if(time+1<timeline.length){
      const later=evaluate(yes,no,time+1,left);
      if(later.value<best.value)best={value:later.value,bit:0,wait:later.wait??timeline[time+1]};
    }
    memo.set(key, best);
    return best;
  }
  try {
    // 在未決定的根狀態，所有人均可不回答，保留兩類世界。任一付費詢問
    // 在該分支使總損失大於 100，故保守問題的最優解是直接停止。
    const responsive = evaluate(0, 0, 0, budget);
    if (responsive.bit) return { kind: 'ask', question: sorted[Math.log2(responsive.bit)]!,
      worstCost: budget * Math.max(...sorted.map(question => question.cost)),
      responsiveLoss: responsive.value, robustLoss: loss, work };
    if (responsive.wait!==undefined) return {kind:'wait',until:responsive.wait,work};
    return { kind: 'stop', reason: 'no-gain', work };
  } catch (error) {
    if (error !== absolute) throw error;
    return { kind: 'unknown', work };
  }
}
