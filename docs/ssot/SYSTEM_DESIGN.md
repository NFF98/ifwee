# IFWEE Alpha 1.4 — 系統設計

> 2026-12-15: [Native-first UPL](NATIVE_FIRST_UPL.md) conditional implementation profile of existing D036–D037 across product. Single Postgres authority, authorized delta, consistent read projection, verified identity, shared calculation, bounded priority scheduling and pending UI; no additional engine, DB, external service or change to 5/7/1. Pending implementation and independent gates.

> 2026-12-15 現行基線與實作對照。產品版本統一 Alpha 1.4；保留原始規格/證據，不改批准政策。除本段明確核對的現況與範圍外，下方仍有效的設計、安全及驗收要求繼續適用；舊部署/任務/版本敘述為歷史。非正式產品驗收。

## 現行 Alpha 1.4
現行 React PWA/V6 視覺、GitHub Pages、Supabase Auth/Postgres/RLS/Realtime、Edge Runtime。聊天直接 authenticated RPC，合作經 JWT actor→有界 admission→service-only RPC→同一 DB；共用 preview lease/fence/CAS，個人投影；CDC 只通知 seq/revision/impact，版本化 snapshot 回 cards/seq/rosterSize/serverNow。獨立聊天游標補回，私人條件不廣播。實際資料44表、28 RPC、45 Edge action；[四圖](../design/alpha14-reconciliation/README.md) 與 [現行資料庫](DATABASE_SCHEMA.md)。無第二真相來源；既有 12 人能力限制與 30 人群組範圍分開。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 系統設計

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。

產品入口 [主動喬](ON_DEMAND_COOPERATION.md)，八機制 [統一核心](UNIFIED_MATHEMATICAL_CORE.md)，四圖 [設計索引](../design/cooperation-mvp/README.md)。
正常聊天 ACK/Realtime 路徑獨立；主動選定/授權→非同步 server AI worker→私人草稿 Semantic IR→相關人確認→權威 RoundSnapshot/typed hypergraph→Gap、LEGO、solver、decision policy→actor-scoped A2UI→本人同版承諾→履行/成功→獨立 RewardIntent（不扣款）。AI job 與合作/支付狀態分離，版本、冪等、CAS、RLS、撤回及預算檢查。沿用既有 React PWA/Supabase/Runtime/Registry，新增欄位需遷移、保留回歸及回滾，不建立第二套權威狀態。
## 架構
React PWA + TypeScript（手機瀏覽器）→ Supabase Auth / PostgreSQL / Realtime（身分、持久狀態、同步）。
聊天：HTTPS 持久寫入 → PostgreSQL 交易成功 ACK → 私人 Realtime 通知 → 客戶端依訊息游標補回。ACK 只代表已存入伺服器，不代表收件者已讀。
功能：本地意圖規則 → 既有 Function Registry → A2UI 渲染 → 使用者操作 → 伺服器權限與規則驗證 → Social Function Runtime → 依模板呼叫允許的 Primitives（必要時呼叫 Condition Engine）→ 原子交易提交 → Realtime 通知 → 客戶端讀取授權後的快照。競賽與條件式活動走同一路徑。
Batch AI 獨立於即時流程；僅生成受限制的 JSON 規格、測試與建議規則。IndexedDB 只作必要快取，不是權威資料庫；登出清除快取。

## 技術責任
| 模組 | 責任 |
|---|---|
| A2UI renderer | 只渲染允許元件，動作交由宿主程式 |
| Social Function Runtime | 共用事件處理、狀態轉移、原語執行及安全閘門 |
| Primitives | 受控條件、公式、排名、集合、狀態、角色及事件等可組合能力 |
| Condition Engine | Runtime 的條件求解子引擎，負責參加組合及費用 |
| Registry | 不可變功能版本、實例及分享 |
| Batch AI | 需求佇列、生成、驗證及人工批准 |
| PostgreSQL | 權威資料、交易、成員權限及事件 |

伺服器需以同一 TypeScript 規則核心或經同一測試向量驗證的實作求解，不能信任瀏覽器回傳的計算。私人條件只供有權限的伺服器計算，不廣播原值。

## 邏輯資料模型（正式 schema 待實作）
profiles；groups；group_members（角色/狀態）；invites（雜湊、期限、撤銷）；messages（群組、作者、client_message_id、序號）；function_versions（schema/version/來源/狀態）；action_instances（群組、模板版本、runtimeVersion、revision、狀態）；function_entries（本人提交的有型別資料，例如運動紀錄）；member_conditions（本人、條件）；action_results（允許公開的結果）；confirmations（本人、revision）；events（操作 ID、版本、時間）；generation_requests（已同意需求、狀態、成本）。
所有資料以不可猜測 ID 識別；訊息去重、操作冪等、版本衝突需重新讀取。計算與狀態更新須在一致的交易或版本比較機制內完成。

## 權限及安全
Auth + RLS，所有公開 API 表先預設拒絕再授權；僅群組成員可讀群組內容，個人條件僅本人及必要伺服器服務可讀。所有寫入驗證成員角色、輸入型別、版本及行為許可；不能靠可修改的 user_metadata 授權。服務金鑰不可進前端、Git 或 AI。Realtime 頻道不得公開私人條件；重連查權威快照。HTTPS、登入限流、邀請撤銷、資料清除與測試資料隔離；MVP 無 E2EE，不聲稱有。
公開功能只含已驗證規格，禁止任意程式、URL 或資料庫存取。限制 JSON 深度、大小及計算次數。功能撤銷不破壞聊天。

## 可靠性與成本
聊天先成功持久化才顯示已送達；暫時離線顯示待送，重試不重複；A2UI 故障提供文字狀態及手動入口。AI 無金鑰、逾時、停機時既有功能仍可用。設每日限流、費用告警及批次預算硬上限；基礎設施超額仍需監控。參考 https://supabase.com/docs 及 https://a2ui.org/ ，本規格不是對其 API 可用性的保證。

## 模組邊界與部署
規格詳見 SOCIAL_FUNCTION_RUNTIME 與 SOCIAL_FUNCTION_PRIMITIVES。建議 TypeScript monorepo：apps/web、packages/messenger、packages/intent-engine、packages/a2ui-renderer、packages/social-function-runtime、packages/primitives、packages/condition-engine、packages/shared、workers/ai-factory、supabase/、schemas/、tests/。採模組化單體，不上 Kubernetes 或微服務。前端靜態 Hosting（Cloudflare Pages 為候選，未部署），後端 Supabase；Batch Worker 可由 Founder 手動在本地執行。正式套件與部署選型需核對官方文件並鎖版，不在此次文件 PR 開通付費服務。
訊息及功能事件用不同 ID、共同群組權限；私人 Realtime 頻道僅發授權通知或安全投影。斷線後按游標與 revision 補回，不能將 WebSocket 當永久儲存。Runtime 要能獨立於 UI 及 AI 測試；後端計算與資料寫入以交易或 revision CAS 一致完成。
非即時能力（模型下載、外部 API、圖片/影片分析）不進 Runtime 核心路徑。Web Push、語音、媒體、E2EE 均為後續獨立工作。

## V0.3 實作契約
資料庫/API/DSL/部署/測試細節分別由 DATABASE_SCHEMA、API_CONTRACT、FUNCTION_DSL、DEPLOYMENT、TEST_STRATEGY 管理。schemas/ 是機器驗證來源。Sprint 0 建立契約、參考算法與 CI；正式 DB migration、API handler、React PWA、A2UI adapter、Realtime 及產品測試屬 Sprint 1。不得將 fixtures 或參考算法視為已部署功能。


## v0.2 通用生成引擎目標（待審核）
新架構以 DYNAMIC_GENERATION_ENGINE.md 為目標架構權威：Intent → Logic → Interaction → UI → Design。既有 v0.1 兩類 program/adapter 為相容基線而非完成通用組合。將 FunctionSpec/InteractionSpec、primitive/component registry、驗證器、graph interpreter 與語意 CardPlan 分層。文件提案不改資料庫或產品程式。


## Experience Compiler v0.3（待審核）
EXPERIENCE_COMPILER.md 補足生成系統的八階段、雙表面、Outcome/Task Graph、Result Graph、layout grammar、獨立品質閘門與增量狀態更新；Function graph/semantic UI 仍以 DYNAMIC_GENERATION_ENGINE.md 為基礎。PWA/現有資料庫及零即時雲端推論原則不變。


D036–D037：權威交易＋outbox＋delta delivery/cursor replay、跨實例 single-flight/lease/fencing/CAS、actor projection、bounded admission/queues 與 chat/solver/factory 資源預算。現用 Supabase adapter，未來可換配送/DB/worker；不新增第二真相來源。