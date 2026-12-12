# IFWEE

> 2026-12-12 Founder 新方向（隔離 Alpha 設計，未部署）：**Messenger × On-demand Cooperation**；**Conditional Promise × Gap Intelligence × Common Goal Achievement**；主動喬。詳見 [最新主動喬 SSOT](docs/ssot/ON_DEMAND_COOPERATION.md)。下方原定位與階段說明保留為歷史。


**Messenger × On-demand**

**Conditional Promise × Gap Intelligence × Common Goal Achievement。**

平時正常聊天，有需要時才啟動合作智慧，協助人類達成原本難以達成的共同目標。

**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 統一合作求解入口、版本化資料契約、合法授權、數學見證及結果狀態；簡單活動沿用經驗證的直接計算／條件枚舉策略，複雜合作以 PR35 多步規劃、Gap 修復及必要詢問為核心。兩種策略是同一數學核心內部實作，不是兩套產品或權威狀態；舊語意等價驗證後才移除重複實作。

2026-12-09｜V1.5 Alpha 工程設計已批准，尚未實作及驗收。此設計分支之 [Alpha SSOT](docs/ssot/ALPHA_PRODUCT_BASELINE.md)、[四張圖及藍圖](docs/design/cooperation-mvp/README.md)、[Codex 單次實作任務](docs/design/cooperation-mvp/07-codex-alpha-implementation.md) 是下一個整合分支的優先規格；main與原部署保留。

## 文件入口

| 文件 | 用途 |
|---|---|
| [商業計畫](docs/ssot/BUSINESS.md) | 為什麼做、如何經營 |
| [需求](docs/ssot/REQUIREMENTS.md) | 做什麼及使用者故事 |
| [使用者體驗](docs/ssot/UX_DESIGN.md) | 如何操作 |
| [系統設計](docs/ssot/SYSTEM_DESIGN.md) | 如何實作 |
| [社交功能執行引擎](docs/ssot/SOCIAL_FUNCTION_RUNTIME.md) | 通用規則、事件、狀態與安全執行 |
| [社交功能積木](docs/ssot/SOCIAL_FUNCTION_PRIMITIVES.md) | 可組合的基礎能力及 MVP 支援範圍 |
| [條件引擎](docs/ssot/CONDITION_ENGINE.md) | 多人條件求解 |
| [A2UI 元件](docs/ssot/A2UI_CATALOG.md) | 介面與動作 |
| [AI 工廠](docs/ssot/AI_FACTORY.md) | 批次生成與本地辨識 |
| [功能庫](docs/ssot/FUNCTION_REGISTRY.md) | 分享、修改及重用 |
| [開發規則](docs/ssot/HARNESS.md) | 品質及 Agent 工作方式 |
| [驗收](docs/ssot/ACCEPTANCE.md) | 通過標準 |
| [路線圖](docs/ssot/ROADMAP.md) | 七天開發計畫 |
| [資料庫規格](docs/ssot/DATABASE_SCHEMA.md) | 欄位、權限及交易 |
| [API 契約](docs/ssot/API_CONTRACT.md) | 操作及錯誤碼 |
| [功能 DSL](docs/ssot/FUNCTION_DSL.md) | 機器可驗證模板 |
| [部署規格](docs/ssot/DEPLOYMENT.md) | 環境及成本閘門 |
| [測試策略](docs/ssot/TEST_STRATEGY.md) | 自動測試與證據 |
| [決策紀錄](docs/ssot/DECISIONS.md) | 決策及變更理由 |

開發者先讀 [AGENTS.md](AGENTS.md)。Alpha 開發以本分支鎖定的新版 SSOT 為準；main 為既有發布基線，待整合驗收後另行合併。這是公開專案，不可提交金鑰、私人對話或真實測試個資。

## Sprint 0 驗證
Node 22、Python 3.12。先執行 `python -m pip install -r requirements-dev.txt`，再執行 `npm ci`、`npm run check`。GitHub Actions 執行相同檢查。這是契約與參考算法測試，不是 Messenger、資料庫或真機測試。進度見 [SPRINT_STATUS.md](SPRINT_STATUS.md)。
