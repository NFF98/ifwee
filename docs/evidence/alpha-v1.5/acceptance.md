# IFWEE V1.5 Alpha 工程驗收

目前為整合候選版。最終判準使用 [A01–A15](../../design/cooperation-mvp/05-mvp-acceptance.md)。初始分支 `35015b1` 包含 PR #35 工程基線 `c4b718d`。本文件隨實作提交，CI 以整合 PR 的提交為準。

| 項目 | 狀態 | 目前證據與待驗範圍 |
|---|---|---|
| A01 帳號 | PARTIAL | 保留註冊、登入及登出，加入復原信件與新密碼畫面。隔離站的兩個新信箱、驗證與復原尚未執行。 |
| A02 群組 | PARTIAL | 既有群組、邀請、離開與權限保留。新合作 RPC 的跨群存取已由隔離 PostgreSQL 拒絕。Alpha 的真實邀請與雙帳號仍待測。 |
| A03 共同目標 | PARTIAL | 正式聊天畫面可提議、預覽、稍後與表態。隔離 SQL 驗證達標才產生輪次、拒絕、到期、作廢及命令重送。目標匹配與送審轉接待補。 |
| A04 個人條件 | PARTIAL | 兩個測試身分透過正式 handler 使用 PostgreSQL。別人的私密儲存前後回應完全相同，分享後可用，撤回使方案作廢。真實帳號及更廣的條件型別待驗。 |
| A05 合作數學 | PARTIAL | C01–C08 的共用候選生成單元案例通過，包含改期、分工、三能力組合與容量中止。聊天室目前接通資源共享和活動分攤，其他能力的產品輸入、授權、方案選擇仍待接線。 |
| A06 方案與履行 | PARTIAL | 正式 handler 與 PostgreSQL 跑過資源及分攤兩條流程，含同版確認、失效、本人履行回報與完成歷史。真實站與雙裝置待驗。 |
| A07 追蹤與聊天 | PARTIAL | 手機尺寸 Chromium 拿兩個隔離瀏覽器工作階段測試等待同意時繼續互傳訊息。合作追蹤政策及隔離站斷線補回待驗。 |
| A08 安全 | PARTIAL | SQL 測試權限、重送、版本衝突、撤回、到期、離群重入世代與最少通知資料。須補並發、真實 Auth 和部署後權限驗證。 |
| A09 UI | PARTIAL | 沿用核准視覺，既有及新增瀏覽器套件通過。S00–S27 尚有流程待接，實體 iPhone／Android 待 Founder 驗收。 |
| A10 證據 | PARTIAL | 本機基線、回歸、瀏覽器與權威資料庫證據已記錄。實際部署、雙帳號與整合 PR CI 依其各自結果。 |
| A11 容量 | PARTIAL | 12／20／30／50／100／200 人的單一簡單固定費用分攤驗證守恆，測試未涵蓋所有負載族、效能分位數或聊天容量。多步目前仍受 PR #35 的 12 人及候選數上限約束。 |
| A12 五引擎 | PARTIAL | 合作流程有兩個結構化目標、獨立分享、個別條件、動態畫面與權威求解。必要追問、合法偏好與 Registry／Factory 跨群重用待整合。 |
| A13 工廠擴充 | NOT RUN | 待真實批次候選、獨立驗證、真人批准與另一授權群組重用。 |
| A14 WOW | NOT RUN | 待真人以生活案例記錄原方案、新組合、操作與實際履行。 |
| A15 統一核心 | PARTIAL | Legacy 活動與 PR #35 安全投影已呼叫 `solveRound`。隔離資料庫透過同一正式 API 完成資源分配與舊活動等價策略。另有 120 組獨立枚舉對照。待完成共同版本契約、容量及真實部署驗證。 |

## 測試紀錄

- 基線以 Node 22.23.5、Python 3.12.16 執行 `npm run check`，20 項契約、175 項單元、lint、typecheck、build 通過。原合作單元 37 項通過。Windows 最早一輪缺少 `jsonschema`，修正環境後另以 UTF-8 模式與 Windows 沙箱外建置重跑。
- 整合版同一指令通過 21 項契約及 183 項單元。使用 `npm run e2e` 對應的 Playwright 套件通過 49 項，新增的雙瀏覽器案例使用隔離 API 替身。
- PostgreSQL 17.12 套用兩份 Alpha 遷移，執行 `tests/integration/alpha-cooperation-proposals.sql` 及 `node --experimental-strip-types scripts/test-alpha-cooperation-rounds.mjs <PostgreSQL 容器 ID>` 對應測試。真實 PostgreSQL 與正式權威 handler 的兩類合作都通過。首次公開共享交易因 PL/pgSQL 的版本變數參照錯誤失敗。修正變數並重跑通過。
- 兩個線上 Supabase 專案分別使用於 V6 與 B.1。Alpha 需要獨立專案與驗證信件寄送設定，現階段尚無可交付網址。
