# IFWEE Alpha 1.4 — 引擎精修

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行來源82db11f，舊Phase B/Alpha1.3任務不重開。已修有界branch無解/UNKNOWN契約及唯一集合，其他共通缺陷以同版352回報為準。語意現行手動/本地IR，未啟用Gemini；保持已批准知識、V6/Runtime及全部Q獨立門檻。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 引擎精修
既有 Phase B.1 實作及測試留作回歸，不是本輪新產品。現行 [數學核心](UNIFIED_MATHEMATICAL_CORE.md)、[工程任務](../design/cooperation-mvp/07-codex-alpha-implementation.md) 為準。語意路徑以主動授權 Gemini/手動與 verified IR 取代以詞彙規則當通用語意目標；合法已知規格與原專用算法仍保留。最少確認以多值、多輪反事實決策及 dependency footprint 驗證；不固定問卷或場景。所有新機制接既有 Runtime/V6/Registry，獨立oracle及完整產品驗收。
