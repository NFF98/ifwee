# IFWEE Alpha 1.4 — 社交功能執行引擎

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行 legacy/Graph/Typed/cooperation各有受控handler，共用Auth、權威DB、版本與安全；合作由round-host/solveRound、lease/fence/CAS及個人投影。新versioned snapshot、scoped notices、paced reads與有界admission見API/DB。原0.1/0.2是相容規格，不是現行未開發狀態。禁止client提交權威actor/state、未知版本降級、任意code；保留各domain界線與獨立驗收。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE 社交功能執行引擎 V0.2

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。

> 權威Runtime統一合作輪次、求解/驗證、同版承諾及履行；舊活動策略仍受相容性閘門保護。

狀態：設計規格；尚未開發。這是所有社交功能的共用底座，不是另一個 AI Agent。

## 1. 人話定義
使用者可以像用積木一樣創造功能。AI 在批次工作中把需求變成安全的規格；A2UI 決定畫面；Runtime 負責執行規則、權限、狀態與多人同步。已發布的功能，即使 AI 停機也能使用。共識、分歧、競爭、交換、創作等可有各自的規則，不需要全員同意每次操作。

## 2. 四個契約（概念欄位，非正式 JSON Schema）
| 契約 | 必要內容 |
|---|---|
| Template | templateId、version、runtimeVersion、primitiveVersions、參數 schema、事件 schema、角色權限、狀態 schema、規則 DSL、A2UI、安全投影 |
| Instance | instanceId、groupId、templateVersion、已驗證參數、revision、狀態、成員及截止時間 |
| Command | operationId、instanceId、expectedRevision、eventType、payload；actor 由伺服器登入身分推得，不能信任客戶端 |
| Result | operationId、revision、成功/錯誤碼、授權後快照或通知；不洩漏其他成員私人資料 |

模板規格不可變；實例狀態可變。功能種類只決定載入哪套規格，不應新增一套傳輸或 UI 程式。條件引擎是可被呼叫的受控原語，見 CONDITION_ENGINE。原語能力及邊界見 SOCIAL_FUNCTION_PRIMITIVES。正式 schema 於實作 PR 提交。

## 3. 共同執行路徑
1. 驗證登入、群組成員及功能參與資格；讀取不可變模板及目前狀態。
2. 檢查 operationId 重放、expectedRevision、事件種類、欄位、資料大小、角色權限及截止條件。
3. 以固定版本原語執行純運算與允許的狀態變更；所有私人輸入只留在授權邊界。計算不呼叫 AI、不直接呼叫網路或裝置。
4. 以交易或 CAS 原子提交事件、狀態、revision 與結果。若狀態變了，回傳衝突；由客戶端補回再由本人重試，不暗中改寫意圖。
5. 私人 Realtime 頻道發通知；每位成員依權限讀取安全投影。斷線後讀權威快照，不依賴通知必達。
6. A2UI 依結果更新畫面；失敗顯示可理解的錯誤，不影響聊天。

共用生命週期：draft / active / completed / cancelled / expired；模板自定義受控子狀態。例如活動有 collecting、feasible、confirming；競賽有 accepting_entries、closed。活動的方案確認是自身規則，不是全域閘門。本人參與同意與確認實際承諾不可省略。伺服器時間決定截止；MVP 可在讀取/操作時判斷過期，不保證背景計時通知。

## 4. 安全 DSL 原則
資料及規則分離，只允許 schema 通過、宿主註冊的版本化原語、型別化參數及有限事件轉移；不接受任意 JS、eval、SQL、網路、檔案、動態權限、無限迴圈或遞迴。權限由宿主政策決定，不能由 AI 或模板放寬。未知原語拒絕發布或執行。每個事件有輸入/輸出 schema、可讀寫欄位、上限及錯誤碼。
MVP 初始限制：每群互動 2–12 人、單一模板規格 ≤64 KiB UTF-8、JSON 深度 ≤16、每次規則節點執行 ≤1000（條件求解另有 4095 子集上限與時間限制）、每人競賽紀錄 ≤1000 筆/實例；實際資源與效能測試後可經 PR 調整。不得以截斷資料假裝計算成功。
預覽與權威執行分離；使用整數或明確固定小數精度；不得信任前端計分。未完成交易不廣播成功。錯誤或撤銷版本應安全停止該功能，聊天仍可用。

## 5. 兩種 MVP 證明
A 條件式活動：個人條件 → 求解參加組合 → 本人確認同版本。
B 運動競賽：各自加入 → 提交運動分鐘 → 公式 → 排名 → 截止。每次計分不需其他人同意，並列名次不任意製造勝者。
兩者共用 command handler、模板驗證、事件、revision、權限、A2UI adapter、資料同步及 Function Registry；不同部分是規格、允許原語及資料投影。條件式特有求解器允許是宿主子模組，競賽不得另寫獨立 handler 規避 Runtime。模板內可修改允許的參數與原語組合，超出能力需另開開發 PR。

## 6. 驗收
- 同一事件入口載入兩種模板，兩個帳號在兩裝置看到一致結果。
- 重放相同 operationId 不重複計分或確認；不同內容重用 ID 拒絕；並行修改不遺失已提交事件。
- 權限拒絕、未知原語、無效型別、超限、撤銷版本、過期、跨群組存取均有測試。
- AI 憑證移除、批次停止，兩種已發布模板仍正常運作。
- 新模板參數或原語組合可發布為新版本，舊實例結果不變；不得將兩種硬編碼畫面當作通用引擎證明。
正式門檻以 ACCEPTANCE 為準；所有測試目前 NOT RUN。

## Sprint 0 機器契約
schemas/function-template.schema.json、schemas/command.schema.json、schemas/result.schema.json 是初版機器契約，見 FUNCTION_DSL、API_CONTRACT。模板中事件序列只能使用白名單且遵守固定安全順序；不是任意程式語言。Runtime 按 event program 執行，不依 templateId 或產品名稱硬編碼。Sprint 0 參考算法不是權威伺服器 handler。

V0.3 補充：共用 instance revision 用於 CAS 及事件一致性；條件活動的 proposalRevision 獨立追蹤方案內容。個人確認事件不得因普通 command revision 變動而使其他人的同方案確認失效。參照 CONDITION_ENGINE、DATABASE_SCHEMA。

## Sprint 1 Day 3 純轉移核心
packages/social-function-runtime/runtime.ts 以現有三份機器契約中的 template/command schema 為驗證來源（限定目前所用關鍵字，新增關鍵字須同 PR 支援及測試）。createInstance 固定模板；execute 接收可信宿主提供的已驗證 actor、有效成員與伺服器時間，產出新 state + result，錯誤不改 state；readProjection 與 readMyCondition 分離。所有事件經同一入口及已註冊 primitive；狀態尚未接入 DB、CAS、真實 Auth、Registry 或 A2UI。內部 operation log 暫存 canonical command 供比對，正式持久化前須改為 canonical hash 並依資料庫存取權保護，不暴露原始私人 payload。模板撤銷、成員變動及版本由可信宿主強制驗證；不能讓客戶端自行提交 state/context。初版以每實例最多 12 個曾參與者限制累積範圍；後續 membership lifecycle 需設計並測試。A/B 單元測試非產品 AC 驗收。


## 可組合圖的下一版設計（待審核）
DYNAMIC_GENERATION_ENGINE.md 定義註冊原語、型別化無環圖、受控狀態/事件/權限/安全投影與版本。v0.1 固定 program 為相容基線；未經機器契約、獨立安全測試、正式遷移與相容證據，不接受新 graph。
