# IFWEE Alpha 1.4 — 共用生成引擎

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
維持生成（批次+獨立驗證+人審）和即時執行分離。現行approved Graph/Typed/discovery及通用cooperation候選/solver，各有實際域及上限；不是任意功能自動生成。以5 Engines/7 LEGO/1 Core、[核心追溯](../design/alpha14-reconciliation/09-core-traceability.md) 為現行映射；A2UI與個別體驗安全不放寬。AC20/真AI/跨域未知及30人覆蓋仍待證。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 共用生成引擎

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。

[統一核心](UNIFIED_MATHEMATICAL_CORE.md) 與 [Experience Compiler](EXPERIENCE_COMPILER.md) 為數學與個別互動權威。E01–E05、七LEGO及既有安全圖Runtime不變；禁止固定場景卡與普通聊天掃描。
## 1. 不變原則
預設原語而非預設功能；預設 UI 元件而非預設整張卡。模型只產生有限規格，不執行程式、不直接決定權限、不計算權威結果。功能邏輯、互動語意、介面樣式分離，但通過同一可執行契約連結。聊天不受生成失敗影響；既有功能離線於 AI 服務仍可用（多人同步需網路）。正常聊天、已確認規格運行及確定性求解零AI；主動喬授權分析依 ON_DEMAND_COOPERATION §4。不得自動送出私聊。維持現有 PWA、Supabase、A2UI v0.9.1 及預算；不新增付費服務。
## 2. 五層責任
| 層 | 輸入 | 輸出 | 責任 |
|---|---|---|---|
| Intent | 本人確認的主動喬 typed IR（授權 Gemini 草稿或手動） | IntentSpec：目的、參與者、資料、計算、截止、完成條件、未知項 | 區分已知、推測、缺失、矛盾；不捏造數字或承諾 |
| Logic | IntentSpec、已註冊能力 | FunctionSpec：型別狀態、事件、有限 primitive graph、投影 | 可組合、可驗證、確定性規則，不按功能名分支 |
| Interaction | FunctionSpec、事件契約 | InteractionSpec：任務、輸入、結果語意、受控顯示條件 | 將人要做的事情與可執行事件連結，不自行授權 |
| UI | InteractionSpec、授權快照、宿主可用操作 | CardPlan → A2UI wire | 動態挑選已註冊的摘要、表單、列表等元件與排列；不按場景硬寫 |
| Design | 宿主設計 token、平台能力 | 一致可用的 renderer | 固定可及性、布局、安全、觸控、色彩、錯誤樣式；不接受 AI CSS |
## 3. 生成與執行：兩條分離路徑
生成：主動喬 → 選定會話與明示授權的語意草稿／手動 → 本人與相關人確認 → IntentSpec → 缺失/矛盾檢查 → capability resolution → 既有已批准規格重用或有限組合生成（確定性規格組合；新通用規格採 CEGIS 批次工廠）→ FunctionSpec + InteractionSpec → 靜態型別/資料流/資源/安全檢查 → 沙盒 Runtime 狀態測試、UI 可用性測試 → 本人預覽確認；新可重用 AI 規格另需 Founder 審核 → Registry 版本發布 → 建立群組實例。沒有可用原語或 renderer 時停止並說明缺少的能力；不偷偷降級成另一個功能。AI 輸出與真人需求的語意一致性仍需人工驗證。
執行：授權快照 → 通用 CardPlan 組合 → 本人操作 → Command(instanceId, operationId, expectedRevision, eventId, payload) → 伺服器驗證當前 actor、群組、事件、欄位、狀態、角色、期限 → 依圖執行原語 → 原子提交狀態+revision+安全投影 → 私人通知 → 重新讀取與渲染。執行不呼叫 AI；重送相同 ID+payload 冪等，版本衝突須本人確認後重試。
## 4. FunctionSpec（概念契約，待正式 JSON Schema）
- metadata：schemaVersion、runtimeVersion、primitiveVersions、componentCatalogVersion、不可變版本及 hash；title、purpose 為文字，不能控制執行。
- state：有型別且有上限的欄位/集合，明示 owner/member/private/group/system 可見性、初始值及唯一寫入者；缺值不得以 0 代替。
- events：每個事件宣告 payload schema、宿主 policyId、允許狀態、前置條件、有限 graph、錯誤碼；actor 由登入推得，不能從 payload 指定。policyId 只可引用宿主已註冊策略，不能由 AI 自訂放寬。
- graph：每節點 id、primitiveId@version、命名 inputs（型別化 literal／已宣告 event、state 或先前節點輸出引用）、outputs；只允許有限無環資料流，拓撲順序固定，禁止未初始化引用、任意公式/JS/網路/SQL/遞迴。寫入必須透過已註冊原語及宿主交易；圖驗證讀寫權限與資料敏感度，防止間接洩漏。初版不開放任意迴圈/動態事件；有界集合運算由原語內部完成。
- projections：每個輸出具型別、單位、語意（如 count/amount/rank/ratio/text/list）、可見範圍與空值意義；由宿主權威計算。模型不能把私人欄位直接投影到群組。
- lifecycle：draft/active/completed/cancelled/expired 為宿主生命週期，子狀態與轉移由受控事件定義。不得將所有互動變成全員確認；計時先以伺服器時間判定，非背景排程承諾。
- 原語登錄：每項具版本、輸入輸出型別、純運算／受控寫入、讀寫集合、授權、資源上限、錯誤、決定性測試。沿用現有 graph/typed/runtime 與七LEGO，擴充需映射機器契約並驗證；不能直接接受任意新 graph。
## 5. InteractionSpec 與 CardPlan（設計重點）
InteractionSpec 描述「誰在何時需要做什麼」及「哪些結果重要」，非指定完整卡片類型。每項 task 有 id、eventRef、意圖標籤、輸入字段引用、優先級（主/次要候選）、宿主允許狀態條件；每個 result 有 projectionRef、semantic、importance、format、空值文案。所有可見性及 enabled 由可信宿主 ACL/allowedActions 與資料決定；模型的 priority 只是建議，不能提升權限或藏起必要確認。
CardPlan 編譯器的通用算法：
1. 驗證規格與 catalog 版本；以 runtime 提供的 actor-scoped snapshot、allowedActions 為唯一授權資料，不讀完整私人狀態。
2. 依 result semantic、型別及可信資料量查元件註冊表（number+unit→Stat，rank list→RankingList，ratio 且分母合法→Progress，slot list→Choice；這些是宿主語意名，非聲稱官方 A2UI 元件）。無相容元件才用安全文字或拒絕不可完成的操作；不可發明圖表或控制項。
3. 先使用統一核心的 actor-scoped DecisionIntent（多輪策略及合法答案分割），再過濾 task：event 存在、允許且當前條件成立；由欄位型別、單位、限制組合標籤/輸入/動作；不可預填本人同意。主動作按「必須本人確認 > 阻擋流程的本人任務 > 可選下一步」排序；若多個同優先級而互斥或目的不清，呈現選擇入口，不替人決定。最多一個主要 CTA；其他動作可在詳情，不得消失。
4. 依 actor 必要資訊及一個主要動作編譯 Header/Summary/Action/Details/Settings 有限布局候選，不強制固定次序；不規定每張卡都必須有排行榜或費用。讀取/截止/撤銷/離線等狀態禁止不允許的寫入。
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
限額：既有64KiB、深度16、12人、1000筆/人、1000節點執行為兼容基線，遷移依容量實測；建議圖最多32節點/事件、16事件、32 projection/task（待基準及正式 schema 驗證），超限明確拒絕。不得使用任意運算或無上限資料處理。
## 8. 遷移順序與 GO/NO GO
Alpha 1.3 直接依 [07](../design/cooperation-mvp/07-codex-alpha-implementation.md) 工程化，在現有 graph/typed/runtime 上增補動態合作契約及獨立驗證，保留 AC-18–20/Q05/Q07 舊回歸及真批次重用。
AC-20：固定 runtime/catalog/bundle 後，至少三個結構不同的規格，含一個以前未註冊且不屬於 v0.1 兩個固定 program 的組合，及進度+排名分支資料流；新增規格只能改資料，不得改 core/新增場景 UI/發布程式碼。驗證無新 handler、原語組合執行、動態元件與安全完整操作、人工審查與雙帳號同結果；惡意/缺資料/不支援要求不得變成功卡片。AC-18（真實 AI 生成）及 AC-19（手機 UX）繼續獨立驗收。所有 AC-20 NOT RUN。設計不是已完成產品。


## Experience Compiler（Alpha 1.3）
本文件 v0.2 僅為功能圖/語意 UI 底層。真正產品品質契約以 EXPERIENCE_COMPILER.md、EXPERIENCE_LAYOUT_CONTRACT.md、EXPERIENCE_QUALITY_GATE.md 為準；以 intent provenance、task/result graph、雙表面、有限候選編譯、獨立硬閘及真機盲測取代只靠型別選元件。不可將目前兩類 CardPlan/30則測試宣稱達標。
