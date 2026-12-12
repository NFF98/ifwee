# IFWEE 開發代理入口

> 2026-12-12 最新 Founder 決策：先讀 [主動喬 SSOT](docs/ssot/ON_DEMAND_COOPERATION.md) 與 [唯一工程任務](docs/design/cooperation-mvp/07-codex-alpha-implementation.md)。本輪在隔離 Alpha 分支實作；main 不動。主動授權的線上語意分析允許設計與無費測試，真實付費及私人資料仍需獨立批准。正常聊天不掃描、不自動建議；其他引擎與安全契約不變。


## V1.5 Alpha — Founder 已批准，立即實作
**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。**
先讀 [Alpha SSOT](docs/ssot/ALPHA_PRODUCT_BASELINE.md)、[統一核心](docs/ssot/UNIFIED_MATHEMATICAL_CORE.md)、[四圖與驗收](docs/design/cooperation-mvp/README.md)、[單次 Codex 任務](docs/design/cooperation-mvp/07-codex-alpha-implementation.md)。新版本產品/架構/範圍優先於下方歷史 Sprint；保留原安全、測試、機器契約一致性。不可停止在研究報告；交付可操作隔離 Alpha。Founder 只測產品，不測引擎。從已核對 PR33/35 基線整合，不直接改 main；任何舊功能移除前需等價回歸，實際外部阻礙才請 Founder 處理。

1. 先讀 [商業計畫](docs/ssot/BUSINESS.md)、[需求](docs/ssot/REQUIREMENTS.md)、[開發規則](docs/ssot/HARNESS.md)、[驗收](docs/ssot/ACCEPTANCE.md) 及 [決策](docs/ssot/DECISIONS.md)。
2. 開發社交功能前必讀 [Runtime](docs/ssot/SOCIAL_FUNCTION_RUNTIME.md) 與 [Primitives](docs/ssot/SOCIAL_FUNCTION_PRIMITIVES.md)。不把共識流程寫死成所有功能的必經流程；不得為每個使用場景另建 AI Agent。
3. 依 [路線圖](docs/ssot/ROADMAP.md) 一次完成一個可驗收的使用者故事，再讀相關專屬規格。
4. 不自行改商業方向、擴大 MVP 或超出主動喬 SSOT 的線上 AI 授權。
5. 透過分支、PR、CI 及驗收證據交付；沒有證據不得報告完成。
6. 規格不一致或外部服務不支援時，記錄差異、提案及阻礙，不以猜測替代。
7. 所有文件、使用者提示及交付報告使用自然繁體中文。技術識別字可用英文。

詳細規則以 HARNESS 為準；本檔只提供入口。

Sprint 0 起：每次工作先讀 [SPRINT_STATUS.md](SPRINT_STATUS.md) 及 HARNESS 的執行循環；新技術規格為 DATABASE_SCHEMA、API_CONTRACT、FUNCTION_DSL、DEPLOYMENT、TEST_STRATEGY。以 schemas/ 的機器契約為準；修改契約時同步修改文件、測試與 fixtures。先執行 npm run check，保存輸出；禁止把參考算法或 fixture 當成已完成產品。


核心生成引擎：先讀 ENGINEERING_EXECUTION、DYNAMIC_GENERATION_ENGINE、ADAPTIVE_FUNCTION_ENGINE、EXPERIENCE_COMPILER、DECISION_ALGORITHM_ARCHITECTURE。停止把 L1 自行語言理解研究作為 P0 依賴；遵守 AI_FACTORY。
