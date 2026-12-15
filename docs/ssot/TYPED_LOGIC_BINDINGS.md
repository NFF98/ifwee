# IFWEE Alpha 1.4 — 可信宿主 Typed Logic Bindings

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
原unit/source精確綁定與transitive dependency契約保留。現行 logic-bindings.ts 接 typed runtime/群組投影，權限仍由可信host/DB及逐輸出審查決定；同單位不代表語意正確。禁止client自稱來源/同意、私密依賴洩露、未批准換算。混幣與隱私Q驗證仍獨立。

---

## 保留原規格及歷史紀錄（原文）

# Trusted-host typed logic bindings (candidate)

> Alpha 1.3：既有 typed/runtime/設計契約保留，數學及主動喬政策見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [主動喬](ON_DEMAND_COOPERATION.md)。原測試與安全界線仍適用，依實測遷移而非重建。
The v0.1 computation envelope remains unchanged. Each input must have exactly one host-supplied binding {unit,source}; extra and missing bindings reject. Set namespaces must match; quantities use quantity:<unit_id>; count yields count:<set_namespace>; comparisons/addition require identical units. Intervals use utc_minute and booleans null. Results carry sorted, deduplicated transitive input-dependency references (including policy inputs), not a claim of authenticity. No conversion or implicit coercion. Existing strict logic validation remains mandatory.
This is a candidate runtime adapter, not production host authorization, a persisted registry, or a proof of semantic correctness: identical units do not prove that addition is appropriate, and dependency metadata must not be exposed without independent authorization. Scope and source binding must come from a trusted host, never user or Batch AI assertions. Factory, A2UI, DB and live publication remain unchanged. Tests: mixed currency/namespace rejection, quorum, provenance, malformed bindings, UTC, overflow. CI required.
