# Typed logic kernel — Step 2 engineering candidate

> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。
This implements the first bounded algebra slice of ENGINEERING_EXECUTION and DYNAMIC_GENERATION_ENGINE, without changing the chosen Batch AI architecture.
- Input/output types: set of opaque option IDs, nonnegative safe integer, boolean, normalized half-open UTC-minute interval set.
- Versioned operators: intersection, union, difference, count, addition, less-than-or-equal, and/or/not, conditional set selection, interval intersection. Maximum 16 inputs, 32 nodes, 16 outputs, 64 items per collection; overflow or unsupported input rejects rather than truncates.
- Type/arity/reference checks precede evaluation; no arbitrary expressions or code, no scene names, no side effects, no implicit missing-input defaults. Cost inputs must use a common unit and group membership/consent must be supplied and validated by a future trusted host. The algebra alone cannot assert a quorum policy or privacy.
- Tests cover independently stated expected overlaps/choice/budget conditions and exhaustive small set/numeric domains, malformed inputs and absent responses. CI pending at submission.
- This is a pure engineering module, not a new published graph specification. Graph 0.2, candidate schemas, factory, host, database, A2UI and deployed Edge are unchanged. Next: versioned machine contract with unit and provenance typing, member/option input state and authorization, independent schema/oracle, factory integration and semantic UI. No new paid service or new feature approval. AC-18/20–23 remain NOT RUN.

Local verification: initial strict typecheck TS2322 on generic indexed return; corrected using explicit ValueMap, then strict TypeScript 5.8.3 check and Node 22.16.0 six unit tests PASS (64 set pairs, 121 integer pairs, plus examples and rejection cases). Full repository CI remains required.
