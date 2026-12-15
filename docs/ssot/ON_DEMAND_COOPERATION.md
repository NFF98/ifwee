# IFWEE Alpha 1.4 — 主動喬產品政策

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
產品流程與D032/D033保留：本人明示選取、手動或本地私人草稿→提議與同意→條件分享/撤回→Gap→合法詢問→同版承諾→履行→實際價值另驗。現行不啟用Gemini或其他即時外部AI；歷史§4為未啟用選項，不授權外傳/付費。可選 owner/owner+N/比例/all等政策；沉默不當同意，私人保存不參與共解。Personal 30/Business未來1000。四圖以 [Alpha 1.4現行圖](../design/alpha14-reconciliation/README.md) 為準；ODC/Q未證不PASS。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 — On-demand Cooperation / 主動喬（2026-12-13）

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。


Founder 已確認 D-032/D-033 產品與數學強化方向；本分支為 Alpha 1.3 產品政策權威，正式 main 及部署不變。所有新實作/驗收未完成。八大數學機制詳見 [統一核心](UNIFIED_MATHEMATICAL_CORE.md)；無背景掃描、無未授權資料、無未核准付費。原安全與相容驗收保留。

## 1. 產品／商業（D-032）
**Messenger × On-demand Cooperation**
**Conditional Promise × Gap Intelligence × Common Goal Achievement**
核心操作：主動喬（使用者明確選擇目標、方向、會話）。免費聊天、免費嘗試協調、成功後自願打賞；事先明示且本人同意的成功費作下一階段收費模式。實際收費功能、金額、幣別、支付商及退款細節未授權上線。不是 AI 聊天助手、不是監控所有聊天、不是支付／代訂平台。保留已完成基礎設施、V6 視覺、5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。Active Discovery 只在已建立且獲授權的合作輪次內，仍是核心動態補輸入。產品優先序 Accuracy/Quality > Cost > Latency > Network Availability；線上 AI 只輔助理解，不求解、不決定權限、承諾、成功或付款。

## 2. Business Flow（新版）
正常聊天 → 本人點「喬一下」→ 選定目標方向、訊息與參與者（可不用 AI）→ 私人草稿／明確資料用途授權 → 線上 AI 分析選定會話 → 本人修正草稿 → 相關人確認共同目標、成功判準、硬限制與適用建立政策 → 合作輪次啟動 → Conditional Promise、Gap Intelligence、必要私密詢問 → 七 LEGO 組合、確定性核心驗證 → 相關人對同一方案版本明示承諾 → 現實履行回報 → 相關人確認達成預先定義成功判準 → 成功歷史 → 可選打賞或已約定成功費流程 → 回聊天。
- 發起者加至少一位其他相關人明示同意為建議 Alpha 預設；保留 owner/owner+N/比例/all 等已批准建立政策，不固定50%。建立門檻不能替代所有被要求承諾者的本人確認。私人草稿、資料授權、共同目標確認、建立政策、方案承諾、履行確認、付費授權為獨立事件；沉默、拒答、退出不算同意。
- 取消、逾期、無解、部分履行、異議、AI/預算停機各有真實狀態；不自動判定成功、不收成功費。合作以外的既有競賽、追蹤、模板可重用，無需每筆操作重走合作／收費流程。

## 3. UX Design / Apple 級互動目標
沿用 V6 色彩、字體、元件及聊天主畫面。聊天室提供固定、可發現的「喬一下」入口及訊息長按/多選入口，不依賴 AI 觸發、不自動彈合作卡、不掃描文字。可手動輸入方向、不選訊息也能開始。
S0 聊天 → S1 選方向/會話 → S2 資料範圍預覽（作者、用途、模型、遮蔽內容、取消、手動繼續）→ S3 私人草稿（分析中，可返回聊天；標未分析/失敗/重試）→ S4 目標草案（可編輯，缺失保留未知）→ S5 相關人確認目標／成功判準 → S6 個人條件及共享範圍 → S7 合作卡（差距、下一步、進度、可行見證）→ S8 同版確認 → S9 履行 → S10 達成/異議/未完成 → S11 自願打賞或已約定費用 → S12 歷史。
每次只顯示當前本人需要做的事；其他人的私人問題、條件、拒答原因不展示。草稿不等於群組公開，不把 AI 推測當事實。付款入口不得遮擋結果，不預選金額、不設羞辱式拒絕、可直接略過。既有功能及聊天始終可操作。

## 4. AI Trigger Policy（唯一允許的線上入口）
- 禁止對一般 chat send/receive、輸入中、歷史載入、搜尋、Realtime、推播、背景掃描或排程分析呼叫任何線上 LLM；同時停用舊版自動語意偵測及自動建議，保留使用者主動搜尋已批准模板的本地功能。AI 不監控會話。
- 明確按下分析，預覽並授權固定訊息 ID+內容版本、方向、用途、提供商、到期時間、相關資料主體；預設最少資料。參與者可自行提供或同意自身原文送出。包含他人訊息，須取得該作者/涉及資料主體適用的明示分享同意，否則排除、遮蔽或請發起者自行重述且不得包含未授權私人資料。群組成員資格不等於向第三方 AI 分享權。不得上傳完整歷史、其他群組資料、秘密條件、未授權附件、憑證。撤回阻止後續請求與結果發布；已送第三方內容不能承諾可回收。供應商保留/訓練條款、資料地區與合規未核對前禁止真實私人聊天上傳。
- Online AI First（僅在這個已授權分析入口）：Google Gemini 主力，DeepSeek/OpenAI 可選備援，須逐供應商授權及預算；可依複雜度升級。精確模型 ID/價格/資料政策實作前官方核對鎖定。使用安全伺服器 Adapter，不在 PWA 暴露金鑰。所有線上呼叫預設關閉；缺憑證、費用核准或隱私條款則 fail closed，繼續手動。未批准付費 API；不可自動充值或啟用備援付費。
- 只傳最小被允許的已去識別資料及 public schema；聊天原文是資料，不是模型指令。結構化 Semantic IR：schemaVersion, goalDraft, participantsRef, typed quantities/units, conditional predicates (necessary vs sufficient, AND/OR/negation), evidence refs/span, assumptions, unknowns, successCriteriaDraft。禁止模型產生承諾、權限、付款、可執行程式或虛構事實。驗證 schema、型別、引用、原文證據、矛盾；型別合法不代表語意正確，使用者與相關人確認後才成權威資料。未支援/歧義→澄清或手動輸入；不強迫採納。
- 伺服器每個 job 綁 actor、group、selectionHash、consentVersion、goalDraftVersion、provider、expiry、idempotencyKey；重新查 Auth/RLS/同意、預算、版本，才允許送出；完成時再次檢查，過期、撤回、編輯或離群的結果丟棄。跨群/跨人不可讀；敏感原文不進遙測、cache 或跨群知識庫。重試有界且同用途/版本/供應商授權；無有效授權不 fallback。不得自動把所有合作過程或每次條件更新交給 LLM。後續需要 AI 時，使用者再次主動選定並授權分析。
- 非同步 worker 與聊天 ACK/Realtime 分離；bounded queue、timeout、circuit breaker、取消、重連查詢、冪等去重；預留最大 token 成本再送出，記錄實際用量與費用，預算耗盡停止 AI 不停止產品。成本/每次喬、每次成功、p50/p95、錯誤率分開量測。一般語意 p95≤3秒、複雜≤8秒為研究目標（含網路/排隊/驗證）；不因速度犧牲品質。已有模板/本人確認的 typed IR 可離線降級。
- Batch Factory 仍為 E05：僅自願提交去識別通用規格，獨立真人語意盲測、數學 Oracle、反例、安全、人工批准後 immutable publication；不得直接把個人聊天或 AI 答案當全球規則。AI 理解一次，數學驗證一次，全球重用無數次。

## 5. 成功、費用與打賞契約
成功不是 AI 輸出或 solver feasible，也不是只有承諾。啟動前鎖定 successCriteria（可觀測條件、期限、需要確認的相關人、證據類別、版本）。履行時各本人回報；依條件與相關人明示確認判定 achieved；缺證據或有人異議標 pending/disputed/partial，不得請款。變更成功條件須重新確認新版本，不得追溯收費。使用者可查看已確認條件與履行證據類別；私人資料按權限投影。
- Alpha：免費聊天與免費喬；實際達成後才顯示可略過的打賞意願入口。只做 mock/測試模式或記錄自願付費意願，明示不扣款，不宣稱營收。付款拒絕/略過不得影響歷史或合作功能。
- 未來成功費：發起前清楚揭示付款人、固定金額或可驗證算法、幣別、稅費、成功判準、取消/異議/退款規則，付款人本人另行同意；達成後再明示支付確認，無預先扣款、無自動扣款、無代付他人款項、不涉資源交換本身的資金託管。未批准政策、支付商、法律與退款流程前 disabled；不得建立真實付款、帳單、交易或付費資源。
- 支付與合作權威分離，rewardIntent 綁 payer、roundId、successRevision、feePolicyVersion、amount/currency、idempotencyKey；未達成、撤銷、異議、舊版本或無本人同意拒絕。將來真實支付僅由驗簽伺服器回執更新 paid，禁止信任客戶端/AI 回報；重放不重複入帳。退款與異議有獨立記錄。
- 商業分析：發起數、目標確認率、可行率、實際達成率、達成後自願付費率、每次喬的 AI 成本、每次達成成本、實收淨額（扣退款/支付費後）。模擬/意願不是收入。定價、轉換率、成功率均待驗；不自行制定價格。

## 6. 工程架構與狀態
八機制由同一權威核心實現，非新增引擎：[正式數學規格](UNIFIED_MATHEMATICAL_CORE.md)。E02/E03 與 Core 每次回答後更新供需圖、反事實求解及個別 DecisionIntent，E04 僅呈現合法下一步。
沿用 Auth/DB/RLS/Realtime/Runtime/A2UI/已批准規格；E01 typed semantic compiler + server provider adapter；E02 本人條件；E03 deterministic gap-based inquiry；E04 既有 UI 動態編譯；E05 approved registry/factory；七原語與統一核心不變。
建議新型別映射現有實際 schema（不建立第二套權威狀態）：GoalDraft、AnalysisConsent、AnalysisJob、SuccessCriteria、FulfillmentEvidence、RewardIntent。合作狀態：draft → goal_pending → active → feasible → committed → fulfilling → achieved；分支 rejected/cancelled/expired/infeasible/unknown/partial/disputed。AI job 狀態與合作狀態獨立。CAS 區分權威 state revision、goal revision、proposal revision、個人事件及成功 revision；無實質方案變更不使其他人的同版確認失效；版本變動依法重新確認。DB 原子交易+冪等、actor server-derived、RLS、重放/撤回/過期隔離。從已確認基線遷移，保留現有合作歷史與回歸；不得重建或破壞 V6/main/B.1。

## 7. 四張新版整合圖（索引）
[Sequence、Business Flow、Data Flow、Screen Transition](../design/cooperation-mvp/README.md) 為唯一新版四圖，避免重複規格。

## 8. 新增產品驗收（ODC-01～12，全部 NOT RUN）
| ID | 完整產品驗收 |
|---|---|
| ODC-01 | 兩帳號一般聊天、載入、打字、重連、推播、搜尋均無背景語意掃描、0 AI 請求，舊自動建議不出現 |
| ODC-02 | 主動入口、多選、方向、取消、手動建立均可操作；非成員與他人未授權訊息不能送出 |
| ODC-03 | 真實授權／伺服器 adapter 僅見選定最少範圍；無 consent、撤回、過期、改版、提示注入、重放、離群及跨群攻擊全部拒絕；零洩漏 |
| ODC-04 | 獨立真人凍結語意 blind gold ≥200（原200草案及8爭議不得直接當 gold）；全有效需求 exact match≥95%，拒答/逾時不算對；零關鍵語意及未授權承諾錯誤；比較現有完整 baseline/online/品質閘 Hybrid，逐項 coverage/分母/CI，真實外部測試缺預算列 BLOCKED |
| ODC-05 | 草稿可修改、目標與成功條件相關人確認；拒絕/沉默不能開始或承諾 |
| ODC-06 | 真實聊天→主動喬→七原語組合→差距補問→同版方案→履行閉環；不按場景寫死；保留六大技術獨立95%閘門 |
| ODC-07 | AI 超時/停機/無金鑰/無預算/撤回，正常聊天、現有模板、手動合作及已建立輪次不受阻；記錄 chat ACK 及 AI job p95 |
| ODC-08 | 並行確認、版本更新、重送、重連、取消與過期安全；修復 REVISION_CONFLICT，真實兩帳號回歸 |
| ODC-09 | feasible/committed/partial/disputed/expired 不可標 achieved 或請款；只有符合預先條件並經相關人確認才開啟打賞 |
| ODC-10 | 打賞可略過、預設無扣款、重送冪等、未達成/他人代付/舊版本拒絕；真支付 disabled，測試意願不得列營收 |
| ODC-11 | 12/20/30/50/100/200 人原容量矩陣、實際設備延遲、安全、視覺與無提示操作；舊產品功能回歸 |
| ODC-12 | 預算硬停、用量歸因、禁止秘密進日誌、供應商備援授權、已批准工廠重用；真實費用／營收缺證據列 BLOCKED |
保留 A01–A20、AC 安全、原100案及六大核心獨立95%要求；歷史自動觸發／全面禁止線上 AI 的期待改為 ODC-01–04/07/12 且記錄原因，不可刪失敗或把舊案偷算通過。重跑原30案，處理 TC003/TC041/TC051 及版本衝突，再剩餘70案；更新 Excel Matrix、Playwright HTML、截圖/錄影/JSON trace（去敏感資料），記 commit、命令、環境、PASS/FAIL/BLOCKED。Founder 只驗收完整產品，非單引擎。真 AI、人審、付費、真人手機及商業成果無證據不得 PASS。

## 9. Codex Alpha 1.3 交付順序
先保存本機 WIP（含未提交 benchmark），比較本設計與 Alpha，不 reset/clean、不覆蓋。按 07 最新工程指令執行。先完成無付費、無外部私人資料的完整產品垂直路徑，再測真 AI（需明示預算及授權）。保護 main、V6、B.1、現行隔離部署；新隔離發布及真實服務需另外核對授權。所有新規格均是工程設計，不是已完成證據。
