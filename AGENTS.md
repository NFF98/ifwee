# IFWEE 開發代理入口

1. 先讀 [商業計畫](docs/ssot/BUSINESS.md)、[需求](docs/ssot/REQUIREMENTS.md)、[開發規則](docs/ssot/HARNESS.md)、[驗收](docs/ssot/ACCEPTANCE.md) 及 [決策](docs/ssot/DECISIONS.md)。
2. 開發社交功能前必讀 [Runtime](docs/ssot/SOCIAL_FUNCTION_RUNTIME.md) 與 [Primitives](docs/ssot/SOCIAL_FUNCTION_PRIMITIVES.md)。不把共識流程寫死成所有功能的必經流程；不得為每個使用場景另建 AI Agent。
3. 依 [路線圖](docs/ssot/ROADMAP.md) 一次完成一個可驗收的使用者故事，再讀相關專屬規格。
4. 不自行改商業方向、增加即時雲端 AI 或擴大 MVP。
5. 透過分支、PR、CI 及驗收證據交付；沒有證據不得報告完成。
6. 規格不一致或外部服務不支援時，記錄差異、提案及阻礙，不以猜測替代。
7. 所有文件、使用者提示及交付報告使用自然繁體中文。技術識別字可用英文。

詳細規則以 HARNESS 為準；本檔只提供入口。

Sprint 0 起：每次工作先讀 [SPRINT_STATUS.md](SPRINT_STATUS.md) 及 HARNESS 的執行循環；新技術規格為 DATABASE_SCHEMA、API_CONTRACT、FUNCTION_DSL、DEPLOYMENT、TEST_STRATEGY。以 schemas/ 的機器契約為準；修改契約時同步修改文件、測試與 fixtures。先執行 npm run check，保存輸出；禁止把參考算法或 fixture 當成已完成產品。


核心生成引擎：先讀 ENGINEERING_EXECUTION、DYNAMIC_GENERATION_ENGINE、ADAPTIVE_FUNCTION_ENGINE、EXPERIENCE_COMPILER、DECISION_ALGORITHM_ARCHITECTURE。停止把 L1 自行語言理解研究作為 P0 依賴；遵守 AI_FACTORY。
