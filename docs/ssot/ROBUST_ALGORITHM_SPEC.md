# IFWEE Alpha 1.4 — 通用演算法規格

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
以統一核心與D035為單一規格；現行20項程式對照見 [核心追溯](../design/alpha14-reconciliation/09-core-traceability.md)。208單元與獨立27世界、唯一集合見證只支持所測性質；不可推論全部MUS/MCS、全域最優、一般分解或PhD/MOAT。維持原oracle、反例、複雜度與Q硬閘。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 通用演算法規格
以 [Unified Core](UNIFIED_MATHEMATICAL_CORE.md) 八機制為單一數學契約，舊 Phase B 固定研究任務已停止，不重建已實作算法。
| 模組 | 正式規格 |
|---|---|
| E01 | Typed Semantic IR、operator type unification、confirmed goal |
| E02 | Dynamic hypergraph、本人雙向供需、偏好與合法記憶 |
| Core | MUS/MCS、symbolic multi-step planning、constraint optimization、independent witness、bounds |
| E03 | Counterfactual multi-value AND-OR policy、minimax regret、時間／成本／停止及差異確認 |
| E04 | DecisionIntent、actor-specific projection、受限 layout |
| E05 | CEGIS、typed DSL、獨立驗證及人審 |
每個算法交付輸入、輸出、限制、證明義務、複雜度、反例、獨立oracle、前後比較與完整產品證據；[Q/AC](ACCEPTANCE.md)。保留舊 Phase B 及 PR35 的可重現測試作回歸。無證據不能宣稱PhD/MOAT。
