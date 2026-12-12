# 核心引擎工程鎖定 v0.8（Founder 授權進入工程實作）

> 本輪唯一工程指令：[07 Codex 任務](../design/cooperation-mvp/07-codex-alpha-implementation.md) 最新 2026-12-12 段，依 [主動喬 SSOT](ON_DEMAND_COOPERATION.md)。保留 WIP/既有架構及證據，先無外部費用完整產品流程，再在授權下真 AI 測試；不重建、不部署正式環境。


## Alpha 1.2 最新工程順序
2026-12-10 Alpha 1.2｜[Active Cooperation Discovery SSOT](ACTIVE_COOPERATION_DISCOVERY.md) 為新版權威；以下舊契約保留作相容／安全／回歸，衝突依新版規格。架構 V1.5 不變，尚未實作或驗收。
Founder 停止原 CLI 工作後先保留本機 WIP（禁止 reset/clean），從 PR39 及 design/alpha-1.2-active-discovery 新版規格續接。唯一工程任務為 [07 Alpha 1.2](../design/cooperation-mvp/07-codex-alpha-implementation.md)，A01–A20；不重建聊天、舊 solver 或 UI。先凍結獨立數學／語意驗收再工程化，正式垂直閉環、泛化、真實 batch、容量與安全、隔離部署。保留 main/V6/B.1，僅 Founder 真人 UAT／批准／外部憑證需其參與。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> 五引擎與統一數學核心皆P0；以一次完整Alpha實作為優先，禁止另開研究或要求Founder逐模組測試。
以 BUSINESS、REQUIREMENTS、AI_FACTORY 為產品基線；保留 v0.1 相容。停止自行訓練通用語言模型、停止為原型失敗句逐句寫語法。v0.6/0.7 是保留的 L1 實驗證據，不是 P0 依賴。AI 理解一次，數學驗證一次，經本人確認的規格在授權範圍重用；新規格/變更仍需驗證。既有功能不依賴 AI；L1 僅有限本地建議/檢索，L2 可選；L3 本人明確同意的 Batch AI（人工 ChatGPT MVP），去個資、預算、禁止即時雲端 AI 不變。
## 工程順序
P0.1：版本化 AI 候選機器契約，typed Function DAG、slot/事件/安全投影與 InteractionSpec；真正共用純運算執行核心，先以共同進度、個人排名及兩者混合證明資料驅動組合。正式狀態持久化/授權 host 後續接入；無 v0.1 schema 或現有 DB 變更。
P0.2：候選匹配：RRF 檢索後必須通過能力與型別語意閘門；CBR 合法客製與獨立反例驗證（受控有限域，不宣稱完整 CEGIS 或證明自然語言原意）。
P0.3：Socrates 式差異見證、minimax regret/VOI 確認策略；保留強制確認。Context Memory 只在本人同意與真實授權後接入。
P1：同一 Function graph → Interaction/Result → SUPPLE/Draco 式受限候選、可及性與穩定 UI，實際 A2UI、Runtime host、Registry、Batch Factory 接通。PR #13 SQL 修復/相容性另列，不先上線。
P2：AC-18/20/21/22/23：真 AI 輸出、未見組合、本人確認、兩帳號、實際手機與重用；無 core redeploy。無證據不報 PASS。
## P0.1 範圍與限制
新版本 graph 0.2 與 legacy 0.1 並存。初版只收集本人非負整數紀錄，執行有限 DAG（append 是 host 受控事件而非任意圖副作用；圖只讀有權參與者紀錄，節點可引用之前節點、已驗證 slot）；sumGroup、sumByMember、rank、threshold；最多32節點、12人、1000筆/人、safe integer。版本化 registry 不用場景名稱選規則。rank 明確並列、共享結果由同一資料計算。初版只有 append-own event 及相應操作語意；不冒充通用事件/活動條件、正式持久化、Auth 或 A2UI 已交付。禁止客戶端傳 state/context 當可信授權；此階段只有供宿主使用的純核心。新模型的標籤、單位、選項、計算基準須對人可核對，數學驗證不等於人類語意確認。資料結構須精確驗證並有獨立測試。
測試先凍結 fixture 和獨立期望，再實作；未知 primitive、錯型、前向引用、越權、過期、重放、版本衝突、超限、溢位必測；測試不得依模板名稱分支。現有 AC 不降低。P0.1 是實作第一步，所有正式 AC-20–23 尚未 RUN。

## P0.1b 通用運算擴充（工程候選）
依既定順序擴展集合、區間、條件原語；詳 TYPED_LOGIC_KERNEL.md。純運算核心先獨立測試，不將未接宿主/工廠能力宣稱已上線，不改 Batch AI 方向。
