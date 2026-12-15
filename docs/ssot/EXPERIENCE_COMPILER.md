# IFWEE Alpha 1.4 — Actor-specific Experience Compiler

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行 adapter、card-plan、typed-result 和 round React投影；同一權威state、本人條件、allowedActions、digest及revision。pending/read stale/ACK floor阻止錯版本提交；拒絕存取清理round。八階段 ExperiencePackage與layout最優是目標，不能把已有畫面宣稱全部實作；Q07、AC19–22真人及可及性獨立驗。

---

## 保留原規格及歷史紀錄（原文）

# Alpha 1.3 Experience Compiler — Actor-specific A2UI

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。

輸入核心為 [統一數學核心](UNIFIED_MATHEMATICAL_CORE.md) §§6–7 的 DecisionIntent，不由前端決定問誰或猜偏好。主動喬政策見 [ON_DEMAND_COOPERATION](ON_DEMAND_COOPERATION.md)。保留 V6 與 Inline/Expanded 共用同一權威狀態；Apple 級為可測目標，非認證。以下為有效編譯契約，舊研究/排程已移除。
## 1. Experience contract：使用者應感受到什麼
人在聊天中主動選擇「喬一下」並確認共同目標，IFWEE 在聊天內形成可理解的共享微型應用；他人不需讀完整聊天、不需學會工具、不需自己找按鈕。打開時三個問題立即可回答：這是什麼？目前發生什麼？我現在能做什麼？完成動作之後看到權威結果，沒有可操作任務的人只看到結果；卡片跟著共享狀態演進，而非永遠顯示生成時的表單。設計不等於只顯示一個按鈕：主要行動必須突出，所有必要的其他行動必須可發現。
一個功能兩種體驗表面：Inline（聊天內摘要、本人待辦、狀態、開啟詳情）；Expanded（完整互動與規則、可逆操作、管理）；兩者同一 instance、同一可見 projection、同一事件契約；不複製業務狀態，不各寫一套功能 UI。Inline 不承諾任意複雜功能一鍵完成，複雜且有風險的操作展開後確認。
## 2. 八階段編譯，輸出有證據的 ExperiencePackage
A. Intent normalizer：本人主動選取及授權的 Gemini typed IR 草稿或手動輸入，經本人／相關人確認後才編譯；goal/participants/inputs/outcome/constraints/time、provenance、unknown、consent/revision，來源最小化，不猜承諾。
B. Capability planner：依 Unified Core typed operator hypergraph、反事實求解及 Registry 產生有證據的候選與 DecisionIntent。缺原語或元件明示 unsupported；新通用規格由 E05 生成並審核，不把語意AI當求解器。
C. Function compiler：編譯 typed DAG（FunctionSpec），狀態、事件、參數、讀寫集合、policyId、projection semantic 及終止條件；先型別/資料流/可達性/資源與隱私驗證，後獨立模擬事件與結果。AI 可組合已註冊原語，不能發明運算、權限或網路呼叫。
D. Interaction architect：先以可信 actor-scoped DecisionIntent 的多輪策略選擇問題、合法答案分割、時間、理由與確認，再 以 Outcome/Task Graph 表達人的工作，不是把資料欄位變表單。每個任務具 intent、eventRef、必要輸入、precondition、effect、risk、undoPolicy、actorScope、priorityHint、completionPredicate、resultRef。依可信 Runtime 的 allowedActions 與狀態挑選可操作任務；分析哪些任務是阻擋群體完成、哪些已完成、哪些可以推遲。若有兩個互斥且同優先的必要任務，呈現決策選擇，不代做；沒有合法任務則明示原因及結果。副作用先以精確文案說明。模型提議只可引用宿主策略，不得發明可撤銷性。
E. Information architect：建立 Result Graph（goal summary、current state、own task、group progress、comparison、history、rules）；每個資訊項目連到 projectionRef 或確認過的規格常數，含 semantic/unit/nullMeaning、priority、sensitivity、freshness、explanation。沒有投影的「預測」或填充數字一律禁止。先滿足使用者決策需要，不顯示技術版本、UUID、重複狀態或未參與者無關資訊；工程診斷可另行提供。
F. Layout synthesizer：依裝置/語言/字級/可用寬度/讀寫狀態，從同一語意元件庫組合 2–6 個有限候選（並非 2–6 張業務模板）。候選由 layout grammar 生成：Stack、Pair（僅兩個同等可比較項）、GroupedList、Disclosure、ActionBar、DetailSurface。利用元件的 min/preferredWidth、estimatedHeight、文字量、輸入類型、a11y metadata 和 role 進行有限 beam search；禁止產生 CSS 或任意座標。先滿足硬閘，再對候選依可理解性、任務成本、資訊優先級、視覺一致性、穩定性排序。同一輸入與 compiler/catalog/version 得到可重現的選擇，tie-break 依 canonical candidate ID；不是讓 LLM 每次自由畫介面。具體規則見 EXPERIENCE_LAYOUT_CONTRACT.md。
G. Quality compiler：硬性檢查語意對應、必需任務可達、權限、無誤導數字、可及性、所有可達狀態的安全操作；再以獨立 deterministic 指標選最佳候選。離線 release gate 用真實瀏覽器截圖/DOM/鍵盤/無障礙樹及真人盲測校準，而非模型自評或憑主觀 90 分發布。未通過則修正有限候選或回安全、完整的文字/表單；功能無法安全完成則拒絕發布。見 EXPERIENCE_QUALITY_GATE.md。
H. Publish + evolve：確認 preview 顯示需求規則、關鍵缺失、操作結果與分享範圍，明確建立；新 AI 規格需人工批准 immutable hash。保存 ExperiencePackage（FunctionSpec、InteractionSpec、ResultSpec、版本、來源摘要、驗證證據；layout plan 為宿主編譯結果，非模型任意指定）。每次取得新 revision 只重算 actor-scoped plan 與資料差異；不再呼叫 AI，不重排已聚焦欄位，不讓輸入消失。規則修訂須新版本/確認，不暗改已進行實例。
## 3. 核心機器契約（概念，不冒充現有 schema）
| IR | 關鍵欄位 | 信任來源 |
|---|---|---|
| IntentSpec | goals[], constraints[], entities[], unresolved[], provenance | 本人確認、授權分析或手動 |
| FunctionSpec | stateSchema, eventSchemas, graph, projections, lifecycle | 生成候選＋獨立驗證 |
| InteractionSpec | tasks[{eventRef,requiredFields,effect,risk,priorityHint,resultRef}], states | 生成候選＋宿主事件契約 |
| ResultSpec | items[{projectionRef,semantic,unit,importance,nullMeaning,explainRef}] | 已驗證投影 |
| ViewContext | actor-scoped snapshot, allowedActions, viewport, locale, fontScale, network, focus, pending | 宿主/伺服器；絕不信任 AI 或使用者指定 actor |
| ExperiencePlan | summary + sections + slots + component bindings + task ordering + stable node IDs | 確定性編譯器 |
| QualityReport | hardGateResults, candidateMetrics, fixtureCoverage, browserEvidence, reviewVersion | 獨立測試工具、人類驗收 |
每個元件綁定已宣告的安全資料與事件；生成器只能建議語意，不能使用 actor 私人資料以外的值。不同成員同一權威 revision 的共享數值相同；本人任務/私人輸入可不同。版本與 hash 不包含私人聊天、不得由快照生成可公開的私人資訊。
## 4. WOW 證明：同一功能會隨人、時間、目的變形
需求「週末大家一共跑100公里，個人也排名；完成後不再記錄」。先澄清截止、100公里達標是否立即關閉、距離單位/精度；不擅自決定。假設本人確認達標即關閉、以0.1km精度（使用整數100m）、週末截止。Function Graph：append own entry → sumGroup → threshold + sumByMember → rank，threshold → 受控 complete（同交易）；排名來自同一紀錄，不另存一份人工榜。
- 尚未加入：Inline「共同目標100km｜尚未開始紀錄」；主要行動加入，無提交欄位。
- 已加入，群體62km，本人12km：Inline 顯示62/100km、剩38km及本人待辦；Expanded 進度、個人排名、數值輸入；他人資料與本人欄位分開。
- 本人提交5km：先顯示送出中，服務端 ACK＋權威 revision 之後67km（不假裝成功）。同一群其他成員只更新結果，不搶走輸入焦點；未完成的本機草稿在衝突時保留但要求重審。
- 達標：同一張卡由輸入模式轉為成果回顧，顯示100km或實際超過的距離、貢獻排名；不再有提交按鈕。若截止未達標，呈現實際成果而非假裝成功。
再用「大家選同時能參加的時間，且兩人願意開車」驗證另一種結構：集合交集＋角色條件 → 時段可用性列表；個人只選自己的時段與意願；缺 driver 時明示原因。兩者都應由同一 compiler 生成，不新增跑步卡/約時間卡 handler。現況缺 group sum、threshold、受控 complete、時間交集/角色與多選元件；不可冒充已經支援。
## 5. 演進及成本：Apple 級品質不是無限模型成本
正常聊天無AI分析，主動授權 Gemini 僅生成草稿，已確認規格與決策/布局確定性編譯；cache 綁 spec/catalog/compiler/locale/layout 及 actor/consent/revision（不可跨人共享私密投影）。批次規格按 CEGIS 驗證、人審後發布。每次同步僅重算 actor-scoped plan，不呼叫 AI。原64KiB、深度16、12人等為既有實作界線，容量遷移依統一核心實測；每事件32節點、16事件、32 task/result、最多6布局候選、≤96元件為待基準校驗的上限。

## 6. 交付
與現有 compiler/catalog/Runtime 整合，Q07、A18、AC-19–22 真人與瀏覽器獨立驗證；不另建產品。依 [唯一工程任務](../design/cooperation-mvp/07-codex-alpha-implementation.md)。A2UI 鎖定現有版本與 schema，參考 https://developer.apple.com/design/human-interface-guidelines/ 及 https://a2ui.org/；版本變更先驗證相容性。
