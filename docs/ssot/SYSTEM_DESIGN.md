# IFWEE 系統設計 V0.2

> 新版入口、非同步分析 Worker、Semantic IR、SuccessCriteria、RewardIntent 與權威版本契約見 [主動喬 SSOT](ON_DEMAND_COOPERATION.md) §§4–6。重用既有 Auth/DB/RLS/Realtime/Runtime/A2UI；新增契約需與 schema/migration 同步，AI 及支付與聊天隔離，真支付 disabled。


## Alpha 1.2 系統架構
2026-12-10 Alpha 1.2｜[Active Cooperation Discovery SSOT](ACTIVE_COOPERATION_DISCOVERY.md) 為新版權威；以下舊契約保留作相容／安全／回歸，衝突依新版規格。架構 V1.5 不變，尚未實作或驗收。
聊天→本人提議及建立政策→E01 verified semantic compiler／approved registry→E02 雙向 Conditional Promise／Hybrid Adaptive Input→七 LEGO 已知候選＋假設 repair→統一核心 Gap/反事實→E03 robust inquiry（誰、什麼、何時、停止）→E04 actor-scoped 介面→本人同版承諾、履行。E05 批次 AI 工廠只發布語意、功能、探索、互動知識；所有正式 runtime 為 deterministic Non-AI，聊天與工廠、求解資源隔離。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> 目標架構：聊天→本人提議及建立同意→E01/E02、七LEGO候選→單一M06求解契約（內部直接/舊條件及PR35多步策略）→E03必要詢問、E04安全動態介面→承諾與履行→回聊天；E05工廠跨群重用。下方舊架構描述為基線。

狀態：設計基線，尚未實作。第三方版本及 API 在實作前以官方文件核對並鎖版。

## 架構
React PWA + TypeScript（手機瀏覽器）→ Supabase Auth / PostgreSQL / Realtime（身分、持久狀態、同步）。
聊天：HTTPS 持久寫入 → PostgreSQL 交易成功 ACK → 私人 Realtime 通知 → 客戶端依訊息游標補回。ACK 只代表已存入伺服器，不代表收件者已讀。
功能：本地意圖規則 → 既有 Function Registry → A2UI 渲染 → 使用者操作 → 伺服器權限與規則驗證 → Social Function Runtime → 依模板呼叫允許的 Primitives（必要時呼叫 Condition Engine）→ 原子交易提交 → Realtime 通知 → 客戶端讀取授權後的快照。競賽與條件式活動走同一路徑。
Batch AI 獨立於即時流程；僅生成受限制的 JSON 規格、測試與建議規則。IndexedDB 只作必要快取，不是權威資料庫；登出清除快取。

## 技術責任
| 模組 | 責任 |
|---|---|
| Local Intent Engine | 小型規則及有限上下文、本地建議，不擋聊天 |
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
