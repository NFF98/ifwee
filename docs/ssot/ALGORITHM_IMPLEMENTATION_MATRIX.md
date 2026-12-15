# IFWEE Alpha 1.4 — 演算法實作矩陣

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
M1 domain typed compile；M2 domain實際呼叫minimalConflict/minimalRepairs；M3 capabilities→composition→solveRound；M4 bounded planner/見證；M5 consented counterfactual worlds；M6 adaptive-policy bounded minimax；M7 actor adapter；M8 reservation CEGIS及numeric graph review。完整20列（含五引擎、七LEGO）現行程式與缺口見 [追溯矩陣](../design/alpha14-reconciliation/09-core-traceability.md)。不可把已註冊/存在函式當Q通過。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 Algorithm Implementation Matrix
狀態：以下新版目標未驗收。原 Phase B/PR35/B.1 矩陣可由 Git 歷史及固定研究證據重現。
| 機制 | 現有基線/缺口 | 實作與獨立證明 |
|---|---|---|
| M1 E01/E02 | promise-semantics.ts、domain.ts：有限語法及型別 | 主動授權IR、動態超圖、角色反轉、偏好/授權/版本；Q01 |
| M2 Core | 已有差距／候選修復 | MUS/MCS、oracle minimality、unknown分離；Q03 |
| M3 E01/E05 | capabilities.ts、planner.ts 有界候選 | 反向operator unify、多步候選、守恆、覆蓋界；Q02 |
| M4 Core | 舊活動與PR35有界搜尋 | 多策略同入口、獨立見證、bounds/超時incumbent；Q03 |
| M5 Core/E03 | 已有假設分支 | 多值回答、供需/偏好反事實、增量重算；Q04 |
| M6 E03 | inquiry-policy.ts 二元有限問題 | AND-OR多輪、minimax regret/time/cost/stop/consent；獨立全樹；Q04 |
| M7 E04 | card-factory/既有A2UI | actor-specific DecisionIntent/option/layout/確認；Q07 |
| M8 E05 | typed-factory、Registry 有限雛形 | CEGIS/獨立反例/真人批准/跨群；Q05 |
所有檔案與caller由Codex核對實際版本，不能把矩陣當已實作。詳見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md)、[唯一任務](../design/cooperation-mvp/07-codex-alpha-implementation.md)。
