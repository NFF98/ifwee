# IFWEE Alpha 1.4 — Typed Logic Kernel

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
原集合、整數、布林、UTC半開區間、有界DAG及overflow拒絕規格維持，現行由typed-host/typed-group經授權版本與owner port投影。原運算核是統一能力基礎，不是另一權威狀態或新的合作引擎；16inputs等域上限不等同群組30。歷史單測保留而非新版全域證明。

---

## 保留原規格及歷史紀錄（原文）

# Typed logic kernel — Step 2 engineering candidate

> Alpha 1.3：既有 typed/runtime/設計契約保留，數學及主動喬政策見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [主動喬](ON_DEMAND_COOPERATION.md)。原測試與安全界線仍適用，依實測遷移而非重建。
This implements the first bounded algebra slice of ENGINEERING_EXECUTION and DYNAMIC_GENERATION_ENGINE, without changing the chosen Batch AI architecture.
- Input/output types: set of opaque option IDs, nonnegative safe integer, boolean, normalized half-open UTC-minute interval set.
- Versioned operators: intersection, union, difference, count, addition, less-than-or-equal, and/or/not, conditional set selection, interval intersection. Maximum 16 inputs, 32 nodes, 16 outputs, 64 items per collection; overflow or unsupported input rejects rather than truncates.
- Type/arity/reference checks precede evaluation; no arbitrary expressions or code, no scene names, no side effects, no implicit missing-input defaults. Cost inputs must use a common unit and group membership/consent must be supplied and validated by a future trusted host. The algebra alone cannot assert a quorum policy or privacy.
- Tests cover independently stated expected overlaps/choice/budget conditions and exhaustive small set/numeric domains, malformed inputs and absent responses. CI pending at submission.
- This is a pure engineering module, not a new published graph specification. Graph 0.2, candidate schemas, factory, host, database, A2UI and deployed Edge are unchanged. Next: versioned machine contract with unit and provenance typing, member/option input state and authorization, independent schema/oracle, factory integration and semantic UI. No new paid service or new feature approval. AC-18/20–23 remain NOT RUN.

Local verification: initial strict typecheck TS2322 on generic indexed return; corrected using explicit ValueMap, then strict TypeScript 5.8.3 check and Node 22.16.0 six unit tests PASS (64 set pairs, 121 integer pairs, plus examples and rejection cases). Full repository CI remains required.
