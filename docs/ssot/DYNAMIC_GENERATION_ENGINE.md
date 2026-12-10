# IFWEE 共用生成引擎 v0.2 — 目標架構

## Alpha 1.2 Dynamic Interaction（P0）
2026-12-10 Alpha 1.2｜[Active Cooperation Discovery SSOT](ACTIVE_COOPERATION_DISCOVERY.md) 為新版權威；以下舊契約保留作相容／安全／回歸，衝突依新版規格。架構 V1.5 不變，尚未實作或驗收。
Intent → confirmed typed Promise → approved FunctionSpec + DiscoveryRule → E03 decision → InteractionSpec/CardPlan → E04 UI。自由輸入＋計算選項依資訊狀態編譯，未知時不假裝語意正確；角色非固定。每人只見授權下一步、可修改／拒答／稍後；不得逐卡硬寫。已確認與假設候選分離。批次 AI 可生成新語意及探索/互動規格，獨立驗證真人批准後才可重用，不生成任意程式或權限。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> 七LEGO與E05共用規格、驗證、執行；統一數學核心驗證目標及合作方案，禁止七套固定場景。
狀態：設計提案，待 Founder 審核；尚未實作。v0.1 CardPlan 是既有兩類能力的狀態驅動 UI 編譯器（非通用功能生成）。此文定義下一階段契約；不將未實作能力宣稱已交付。不要求所有聊天都能立即生成。
## 1. 不變原則
預設原語而非預設功能；預設 UI 元件而非預設整張卡。模型只產生有限規格，不執行程式、不直接決定權限、不計算權威結果。功能邏輯、互動語意、介面樣式分離，但通過同一可執行契約連結。聊天不受生成失敗影響；既有功能離線於 AI 服務仍可用（多人同步需網路）。即時雲端推論 0。不得自動送出私聊。維持現有 PWA、Supabase、A2UI v0.9.1 及預算；不新增付費服務。
## 2. 五層責任
| 層 | 輸入 | 輸出 | 責任 |
|---|---|---|---|
| Intent | 本人確認的需求／本地聊天辨識 | IntentSpec：目的、參與者、資料、計算、截止、完成條件、未知項 | 區分已知、推測、缺失、矛盾；不捏造數字或承諾 |
| Logic | IntentSpec、已註冊能力 | FunctionSpec：型別狀態、事件、有限 primitive graph、投影 | 可組合、可驗證、確定性規則，不按功能名分支 |
| Interaction | FunctionSpec、事件契約 | InteractionSpec：任務、輸入、結果語意、受控顯示條件 | 將人要做的事情與可執行事件連結，不自行授權 |
| UI | InteractionSpec、授權快照、宿主可用操作 | CardPlan → A2UI wire | 動態挑選已註冊的摘要、表單、列表等元件與排列；不按場景硬寫 |
| Design | 宿主設計 token、平台能力 | 一致可用的 renderer | 固定可及性、布局、安全、觸控、色彩、錯誤樣式；不接受 AI CSS |
## 3. 生成與執行：兩條分離路徑
生成：聊天 → 本地抽取或本人明確送出已去識別需求 → IntentSpec → 缺失/矛盾檢查 → capability resolution → 既有已批准規格重用或有限組合生成（L1 本地確定性編譯；L3 人工批次 AI）→ FunctionSpec + InteractionSpec → 靜態型別/資料流/資源/安全檢查 → 沙盒 Runtime 狀態測試、UI 可用性測試 → 本人預覽確認；新可重用 AI 規格另需 Founder 審核 → Registry 版本發布 → 建立群組實例。沒有可用原語或 renderer 時停止並說明缺少的能力；不偷偷降級成另一個功能。AI 輸出與真人需求的語意一致性仍需人工驗證。
執行：授權快照 → 通用 CardPlan 組合 → 本人操作 → Command(instanceId, operationId, expectedRevision, eventId, payload) → 伺服器驗證當前 actor、群組、事件、欄位、狀態、角色、期限 → 依圖執行原語 → 原子提交狀態+revision+安全投影 → 私人通知 → 重新讀取與渲染。執行不呼叫 AI；重送相同 ID+payload 冪等，版本衝突須本人確認後重試。
## 4. FunctionSpec（概念契約，待正式 JSON Schema）
- metadata：schemaVersion、runtimeVersion、primitiveVersions、componentCatalogVersion、不可變版本及 hash；title、purpose 為文字，不能控制執行。
- state：有型別且有上限的欄位/集合，明示 owner/member/private/group/system 可見性、初始值及唯一寫入者；缺值不得以 0 代替。
- events：每個事件宣告 payload schema、宿主 policyId、允許狀態、前置條件、有限 graph、錯誤碼；actor 由登入推得，不能從 payload 指定。policyId 只可引用宿主已註冊策略，不能由 AI 自訂放寬。
- graph：每節點 id、primitiveId@version、命名 inputs（型別化 literal／已宣告 event、state 或先前節點輸出引用）、outputs；只允許有限無環資料流，拓撲順序固定，禁止未初始化引用、任意公式/JS/網路/SQL/遞迴。寫入必須透過已註冊原語及宿主交易；圖驗證讀寫權限與資料敏感度，防止間接洩漏。初版不開放任意迴圈/動態事件；有界集合運算由原語內部完成。
- projections：每個輸出具型別、單位、語意（如 count/amount/rank/ratio/text/list）、可見範圍與空值意義；由宿主權威計算。模型不能把私人欄位直接投影到群組。
- lifecycle：draft/active/completed/cancelled/expired 為宿主生命週期，子狀態與轉移由受控事件定義。不得將所有互動變成全員確認；計時先以伺服器時間判定，非背景排程承諾。
- 原語登錄：每項具版本、輸入輸出型別、純運算／受控寫入、讀寫集合、授權、資源上限、錯誤、決定性測試。現有 runtime 僅兩種 config 與固定 program，必須先重構為可驗證圖；不能直接接受任意新 graph。
## 5. InteractionSpec 與 CardPlan（設計重點）
InteractionSpec 描述「誰在何時需要做什麼」及「哪些結果重要」，非指定完整卡片類型。每項 task 有 id、eventRef、意圖標籤、輸入字段引用、優先級（主/次要候選）、宿主允許狀態條件；每個 result 有 projectionRef、semantic、importance、format、空值文案。所有可見性及 enabled 由可信宿主 ACL/allowedActions 與資料決定；模型的 priority 只是建議，不能提升權限或藏起必要確認。
CardPlan 編譯器的通用算法：
1. 驗證規格與 catalog 版本；以 runtime 提供的 actor-scoped snapshot、allowedActions 為唯一授權資料，不讀完整私人狀態。
2. 依 result semantic、型別及可信資料量查元件註冊表（number+unit→Stat，rank list→RankingList，ratio 且分母合法→Progress，slot list→Choice；這些是宿主語意名，非聲稱官方 A2UI 元件）。無相容元件才用安全文字或拒絕不可完成的操作；不可發明圖表或控制項。
3. 過濾 task：event 存在、允許且當前條件成立；由欄位型別、單位、限制組合標籤/輸入/動作；不可預填本人同意。主動作按「必須本人確認 > 阻擋流程的本人任務 > 可選下一步」排序；若多個同優先級而互斥或目的不清，呈現選擇入口，不替人決定。最多一個主要 CTA；其他動作可在詳情，不得消失。
4. 固定 Header（目的/狀態）→ Summary（最重要結果）→ Action（下一步）→ Details（次要操作/規則）→ Settings（授權管理）排序；不規定每張卡都必須有排行榜或費用。讀取/截止/撤銷/離線等狀態禁止不允許的寫入。
5. 由宿主 registry 驗證每個節點、資料綁定、event payload、輸入的可達性、空狀態與手機布局，編譯 A2UI wire，parseSurface 再驗證。樣式及 tokens 由 CARD_DESIGN_SYSTEM 管理。若功能不能被安全且完整操作，不發布；不要用裝飾性 UI 冒充功能。
Renderer 只渲染，不理解「羽球」「投票」「省錢」等場景名；不能新增 arbitrary HTML、外部 catalog 或自訂 CSS。v0.9.1 現有 Column/Text/Button/ChoicePicker/TextField 先保留；其他語意元件需要經官方 schema 相容驗證及獨立 renderer PR，未實作前不可生成。行動文案須與實際效果一致。
## 6. 非預設功能的組合例（目標，不是既成產品）
| 需求 | 型別資料 | 邏輯原語組合 | 互動、呈現 |
|---|---|---|---|
| 大家比誰最省錢，每円一分 | 本人金額紀錄、總分 | Collection.append → Formula.weight → Counter.sumByMember → Ranking.rank | 加入、金額輸入、排行榜（現有 metric 路徑可做；圖式組合未實作） |
| 週末找全員都有空的時段 | 本人可選時段集合 | Collection.upsert → Matching.intersect | 多選時段、交集列表、選定；需新增有界集合交集原語與多選元件 |
| 大家合計完成100公里 | 本人距離紀錄、目標值 | Collection.append → Counter.sumGroup → Condition.threshold | 距離輸入、共同進度與達標狀態，不需要排行榜；需 group sum/threshold 與 progress 語意 |
| 輪流負責打掃 | 有序成員、輪次、完成旗標 | State.advance → Role.currentAssignee → Timer.check | 當值者、完成按鈕、下次輪值；需輪次狀態及宿主權限契約，不承諾背景通知 |
| 一起達成100公里，同時比較個人貢獻 | 上述同一距離集合 | append → sumGroup/threshold + sumByMember/rank（分支資料流） | 一張卡同時有共同進度與個人排名；不新增場景 handler；兩摘要語意由規格控制 |
## 7. 發布與失敗規則
靜態：JSON schema + 獨立語意驗證（引用、型別、無環、預算、policy、projection、元件/事件可達性）。行為：至少兩成員，正負值、上限、未授權、過期、重放、競爭版本、無資料及跨群組；驗證 UI 所有可達狀態至少有合法下一步或明確終止。生成：未填/歧義→needs_clarification；未知能力→unsupported_capability（列缺的 primitive/component）；驗證失敗→rejected；合格新規格→needs_review；人工批准才 published。規格版本綁定 primitive/catalog 版本及 hash；舊實例不被重寫。權限依真實成員重查，不把 hidden UI 當安全。
限額：沿用64KiB、深度16、12人、1000筆/人、1000節點執行；建議圖最多32節點/事件、16事件、32 projection/task（待基準及正式 schema 驗證），超限明確拒絕。不得使用任意運算或無上限資料處理。
## 8. 遷移順序與 GO/NO GO
P0 本文件及關聯設計審核；不改程式。P1 定義 primitive/component registry、FunctionSpec/InteractionSpec 機器 schema、獨立驗證器；保留 v0.1 可用與相容。P2 有界通用 graph interpreter、server 權限與 projection、UI semantic resolver；至少先補共同進度用原語，不一次擴十個場景。P3 以一條合併進度+排名圖證明通用組合，通過全回歸與兩人真實 UAT，再凍結 Runtime/前端 bundle。P4 由實際 AI 從未見需求生成僅資料規格，驗證/人工批准/Registry 發布；不更改 core 或 redeploy，兩個帳號在另一授權群組使用。若無法表達或需新 primitive，標不支援，不能算成功。
AC-20：固定 runtime/catalog/bundle 後，至少三個結構不同的規格，含一個以前未註冊且不屬於 v0.1 兩個固定 program 的組合，及進度+排名分支資料流；新增規格只能改資料，不得改 core/新增場景 UI/發布程式碼。驗證無新 handler、原語組合執行、動態元件與安全完整操作、人工審查與雙帳號同結果；惡意/缺資料/不支援要求不得變成功卡片。AC-18（真實 AI 生成）及 AC-19（手機 UX）繼續獨立驗收。所有 AC-20 NOT RUN。設計不是已完成產品。


## v0.3 深化：Experience Compiler（待審核）
本文件 v0.2 僅為功能圖/語意 UI 底層。真正產品品質契約以 EXPERIENCE_COMPILER.md、EXPERIENCE_LAYOUT_CONTRACT.md、EXPERIENCE_QUALITY_GATE.md 為準；以 intent provenance、task/result graph、雙表面、有限候選編譯、獨立硬閘及真機盲測取代只靠型別選元件。不可將目前兩類 CardPlan/30則測試宣稱達標。
