# Alpha 1.4 — Design Reconciliation (B, source-pinned review)
> Current AS-IS source `82db11f2829b41a5695c77fdfc541b0e2ca0d687`; Runtime Edge JWT=true. 2026-12-15. Historical receipt bbd2631: 85/100 and 109/352; no valid same-version receipt confirmed when this review began. Not approved SSOT or formal acceptance. Historical V7 preserved in prior commit.

## Four diagrams
- [Sequence](01-sequence.md)
- [Business flow](02-business-flow.md)
- [Data flow](03-data-flow.md)
- [Screen transition](04-screen-transition.md)

## Reconciliation status (42 overlapping hierarchical checkpoints, not a completion denominator)
| Scope | Checkpoints | Observed implementation / unresolved evidence |
|---|---|---|
| Architecture | D034/D035/D036-A/D036-B/D037 | 30 cap SQL; bounded resource/activity/composition solvers; event notice + lease; versioned snapshot carries actual roster; scoped notices and paced coalescing; measured governor and live contention still unverified |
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
New Alpha source `82db11f2829b41a5695c77fdfc541b0e2ca0d687` and Runtime Edge; original 42 checkpoints are historical context; current four main diagrams now source-pinned to Alpha 1.4. Added [actual API/DB catalog](05-api-db-current.md), [machine-readable live catalog](06-live-catalog.json), [current four-flow overlay](07-current-flows.md). Catalog covers 28 public RPCs, 44 tables, 45 Edge admission actions. All 44 tables RLS, zero anonymous RPC execute, 15 service-only runtime RPCs. Formal live result for this source not yet received at audit time. 45 top-level action inputs/outputs/guards now mapped; nested payload/return contracts, nested auth, complete index/check constraints, Q and product UI evidence remain open. No SSOT policy change or main merge.

## Current four diagrams (reconciled)
01–04 now replace the old high-level copies with Alpha 1.4 main and alternate paths. [08 detailed Edge contracts](08-edge-operation-contracts.md). Historical V7 documents remain in commit fc2e22e. [07](07-current-flows.md) is the earlier summary, not the authoritative AS-IS view. Remaining B: 5/7/8 mechanisms, complete nested DB auth and product evidence; approved SSOT unchanged.

## Alpha 1.4 — static diagram gallery
The product version is **Alpha 1.4**. The server deployment counter is internal metadata, not a product version. Static SVGs do not require Mermaid rendering.

### 01-sequence
![01-sequence](images/01-sequence.svg)

### 02-business-flow
![02-business-flow](images/02-business-flow.svg)

### 03-data-flow
![03-data-flow](images/03-data-flow.svg)

### 04-screen-transition
![04-screen-transition](images/04-screen-transition.svg)

## Alpha 1.4 SSOT 同步
55份 SSOT 均新增對應現行基線/實作/缺口說明，保留原規格與歷史。入口 [ALPHA_PRODUCT_BASELINE](../../ssot/ALPHA_PRODUCT_BASELINE.md)。文件同步不是宣稱所有設計已實作或全部Q/352通過。此分支尚未合併 main。
