# IFWEE

**Don't just chat. Create together.｜不只聊天，一起創造。**

讓人與人之間的對話，變成可以共同操作、修改、分享及重複使用的功能（User Generated Functions，UGF）。共識只是用途之一；競爭、分歧、交換、創作與娛樂同樣重要。

核心：Social Function Runtime × Social Function Primitives × A2UI。Conditional Action 是第一個子引擎，Batch AI 負責創造與改善功能，不負責每次執行。

- 版本：V0.3 技術基線（Sprint 0）
- 狀態：Sprint 0 Harness Bootstrap；產品 Sprint 1 尚未開始。
- 產品方向：獨立社交通訊 APP，利用 LINE 分享邀請連結，不依附 LINE Bot。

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

開發者先讀 [AGENTS.md](AGENTS.md)。正式規格以 main 分支的 SSOT 為準。這是公開專案，不可提交金鑰、私人對話或真實測試個資。

## Sprint 0 驗證
Node 22、Python 3.12。先執行 `python -m pip install -r requirements-dev.txt`，再執行 `npm ci`、`npm run check`。GitHub Actions 執行相同檢查。這是契約與參考算法測試，不是 Messenger、資料庫或真機測試。進度見 [SPRINT_STATUS.md](SPRINT_STATUS.md)。
