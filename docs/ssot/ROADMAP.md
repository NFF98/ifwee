# IFWEE 七天路線圖 V0.2

> 2026-12-12 優先順序：保留現有 Alpha → 主動喬／資料授權／草稿／共同目標 → 既有確定性合作及版本修復 → 履行達成／測試打賞 → 線上語意授權測試 → 完整100案及真人 UAT。詳見 [主動喬 SSOT](ON_DEMAND_COOPERATION.md) §§8–9。舊七天排程不作新承諾。


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> 七天為目標非承諾，當前唯一工程任務見07-codex-alpha-implementation.md；不將舊研究任務視為前置門檻。

七天目標：一個可由朋友真實共同操作的核心 PWA 原型，非正式商用 Messenger。只做兩種薄型模板（條件式活動＋運動競賽），驗證相同 Runtime 的可組合性，不開發十個獨立產品。以下為計畫，尚未開始 Coding。

| 日程 | 工作及使用者故事 | 交付閘門 |
|---|---|---|
| Day 1 | PWA 骨架、Auth、群組邀請 US-01；確認 A2UI 版本、CI 骨架 | 外人不能讀、手機可開 |
| Day 2 | 文字聊天 US-02、本地建議 US-03 | 雙帳號互傳，不等待 AI |
| Day 3 | 共用 Runtime 事件/權限/狀態骨架、A2UI adapter、條件輸入 US-04 | 卡片在手機渲染、本人修改 |
| Day 4 | Runtime 條件求解原語、US-05/06 | 8 人相依條件及無解測試 |
| Day 5 | 共用同步、重連、功能庫 US-07/09、公式/排名競賽 US-10 | 同一 Runtime 跑兩種模板、兩裝置同版本、複製不帶私人資料 |
| Day 6 | 批次工廠 US-08、生成一次安全規格 | 驗證、預覽、人工批准；AI 停機演練 |
| Day 7 | AC-01–17 真機、成本、安全測試 | Founder 實際操作、列 PASS/FAIL/BLOCKED |

若無法在七天內完成，優先保住 US-01–06 的真實條件式活動；US-07–10 或共用 Runtime 驗收未完成須標明，不能把縮減原型當完整 MVP 通過。不得因趕工移除授權、確認、安全及零即時 AI 閘門。
## MVP 後
先招募真實固定活動群組，觀察四週；依 BUSINESS 商業門檻調整。之後才考慮公開功能市集、進階原語、付費、原生 APP 及其他領域。每個新增範圍先修改 SSOT。

## Sprint 0 → Sprint 1（V0.3）
Sprint 0：建立五份實作規格、可驗證 schema、A/B fixtures、C 的需求、參考算法與 CI。檢查部署依賴，不開付費資源。完成後 Day 1 起依原排程逐步實作；Day 6 將 Function C 納入 US-08 真實批次驗證，Day 7 納入 AC-18。若時間不足誠實標記未完成，不以手寫 C 或降低安全標準替代。
