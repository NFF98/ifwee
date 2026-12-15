# Alpha 1.4 — Design Reconciliation (B, source-pinned review)
> Read-only AS-IS review draft, 2026-12-15. Source pinned to `bbd2631d286b8111cb2443117c5f4d5c38a95e92`. Not a new approved spec, release, or acceptance claim. A queue-fix branch is separate. Original 1.3 documents and approved SSOT retained; reconcile against D034–D037.

Current deployed Alpha 1.4 front end source bbd2631; Edge V7 JWT=true. Round 3 85/100, 109/352, 0 FAIL, 25 BLOCKED, 218 NOT RUN. All 210 formal Q06 capacity rows NOT RUN. Private evidence issue #1 comment 7720445747, root cause #2, implementation-only A #3. No current product changes.

## Four diagrams
- [Sequence](01-sequence.md)
- [Business flow](02-business-flow.md)
- [Data flow](03-data-flow.md)
- [Screen transition](04-screen-transition.md)

## Reconciliation status (42 overlapping hierarchical checkpoints, not a completion denominator)
| Scope | Checkpoints | Observed implementation / unresolved evidence |
|---|---|---|
| Architecture | D034/D035/D036-A/D036-B/D037 | 30 cap SQL; bounded resource/activity/composition solvers; event notice + lease; list hook omits audience and queue exhausted; measured governor incomplete |
| Engines | E01–E05 | Typed local grammar, typed candidates, bounded inquiry, actor UI, graph/typed/discovery Factory lifecycle; Q01/Q02/Q04/Q05/Q07 independently incomplete |
| Core | CORE-R/T/C | Resource greedy/interval/activity DP; bounded general planning; general tree decomposition/Benders open |
| Functional scope | F-12/F-DOMAIN | Graph/Typed/Factory 12-member limits; composition candidate supplies+needs+reservations<=64, availability<=16, depth<=12, work cap; no universal 30-person functionality claim |
| Product | CP/GI/CGA | Private/shared/withdraw, gap and questions, same-version commitments and digital fulfillment; real delivery/achievement unverified |
| Account/Messenger | M01/M02–03/M04/M05–06 | Real Auth/contacts/group/chat/search/cursor/mute; email/expiry, avatar/deletion, immediate JWT revocation, reports/attachments/push/recipient read evidence open |
| Security | SEC/F-EGRESS | Server actor/RLS/version checks; full security and model egress evidence missing |
| Mathematical mechanisms | M1–M8 | Dynamic typed constraints, deletion MUS/MCS helpers, seven tagged candidates, bounded solver, counterfactual inquiry, minimax DP, A2UI, bounded Factory oracle. No comprehensive independent proof of all live callers, math/quality/coverage |
| LEGO | SHARE/SWAP/SPLIT/MERGE/SUBSTITUTE/RESCHEDULE/DELEGATE | capabilities.ts lines 15–21 maps to transfer/convert/reserve; conditional contracts preserved; Q02 independent operator and cross-operator coverage not established |
| API/DB/documents | API/DB/DOC | Existing API_CONTRACT, DATABASE_SCHEMA, SYSTEM_DESIGN, four historic diagrams and mathematical matrix retain 1.3 labels/older material; current mapping below is not full deployed schema or per-action audit |

## Sources
- [D034–D037](../../ssot/PERSONAL_BUSINESS_ARCHITECTURE.md), [performance](../../ssot/PERFORMANCE_ENGINEERING_BLUEPRINT.md), [quality](../../ssot/ACCEPTANCE.md), [core](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)
- [implementation handoff](../../evidence/alpha-v1.4/IMPLEMENTATION_HANDOFF.md), [final100 handoff](../../evidence/alpha-v1.4/FINAL100_IMPLEMENTATION_HANDOFF.md)
- [capabilities](../../../packages/cooperation-intelligence/capabilities.ts), [domain](../../../packages/cooperation-intelligence/domain.ts), [planner](../../../packages/cooperation-intelligence/planner.ts), [gap](../../../packages/cooperation-intelligence/gap.ts), [adaptive policy](../../../packages/cooperation-intelligence/adaptive-policy.ts), [round core](../../../packages/cooperation-intelligence/round-core.ts)
- [composition](../../../packages/social-function-runtime/cooperation-composition.ts), [composition inquiry](../../../packages/social-function-runtime/composition-inquiry.ts), [round host](../../../packages/social-function-runtime/cooperation-round-host.ts), [factory admin](../../../packages/social-function-runtime/factory-admin.ts), [card factory](../../../packages/batch-factory/card-factory.ts), [operator CEGIS](../../../packages/batch-factory/operator-cegis.ts)

## Open before B completion
Line-by-line current requirement→actual code→actual API and DB catalog/permissions→independent case/witness for each normative contract; record obsolete proposals separately, confirm historical design conflicts instead of silently changing approved requirements. Review four diagrams' detailed alternate flows against current code. Reconcile the final A patch after it is independently reviewed. Do not merge these AS-IS drafts into approved SSOT or label B complete until gaps are explicitly resolved/accepted. No new execution or deployment permission.

## 2026-12-15 release reconciliation update
New Alpha source `82db11f2829b41a5695c77fdfc541b0e2ca0d687` and Edge V8; original 42 checkpoints and four diagrams remain historical. Added [actual API/DB catalog](05-api-db-current.md), [machine-readable live catalog](06-live-catalog.json), [current four-flow overlay](07-current-flows.md). Catalog covers 28 public RPCs, 44 tables, 45 Edge admission actions. All 44 tables RLS, zero anonymous RPC execute, 15 service-only runtime RPCs. Formal live result for this source not yet received at audit time. Full action payloads/return contract, nested auth, complete index/check constraints, Q and product UI evidence remain open. No SSOT policy change or main merge.
