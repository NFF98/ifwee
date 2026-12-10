# IFWEE Experience Compiler v0.3 — 產品核心設計（待審核）

## Alpha 1.2 互動編譯契約（P0）
2026-12-10 Alpha 1.2｜[Active Cooperation Discovery SSOT](ACTIVE_COOPERATION_DISCOVERY.md) 為新版權威；以下舊契約保留作相容／安全／回歸，衝突依新版規格。架構 V1.5 不變，尚未實作或驗收。
編譯來源增加 E03 的 typed inquiry decision（recipient、purpose、answer schema、allowedActions、visibility、revision、stop），及 E02 的 Hybrid Adaptive Input。輸出只用批准元件／合法投影：原句與摘要核對、自由文字、計算候選／其他條件、私密問題、自願探索卡、等待／停止。前端不得自行猜測或選擇詢問者；不能藉呈現洩漏未共享資料。維持 V6 tokens，A18 真人驗收而非代理分數。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> E04依權威求解結果、已批准InteractionSpec及allowedActions動態渲染；不分兩套求解器UI。
目標是像精心設計的手機原生功能一樣可理解、可操作、可預測的生成式互動，而非將 JSON 轉成表單。Apple HIG 是品質參考，不代表 Apple 認證或 PWA 具全部 iOS 原生能力。此為設計，非已實作；取代 v0.2 中過度簡化的「按資料類型選元件」作為目標架構，保留其安全圖式 Runtime 契約。禁止每個 use case 新增專用程式或把生成成功當品質成功。
## 1. Experience contract：使用者應感受到什麼
人在聊天中提出一個共同目標，IFWEE 在聊天內形成可理解的共享微型應用；他人不需讀完整聊天、不需學會工具、不需自己找按鈕。打開時三個問題立即可回答：這是什麼？目前發生什麼？我現在能做什麼？完成動作之後看到權威結果，沒有可操作任務的人只看到結果；卡片跟著共享狀態演進，而非永遠顯示生成時的表單。設計不等於只顯示一個按鈕：主要行動必須突出，所有必要的其他行動必須可發現。
一個功能兩種體驗表面：Inline（聊天內摘要、本人待辦、狀態、開啟詳情）；Expanded（完整互動與規則、可逆操作、管理）；兩者同一 instance、同一可見 projection、同一事件契約；不複製業務狀態，不各寫一套功能 UI。Inline 不承諾任意複雜功能一鍵完成，複雜且有風險的操作展開後確認。
## 2. 八階段編譯，輸出有證據的 ExperiencePackage
A. Intent normalizer：從本地選定消息、本人確認的相關上下文與已同意需求擷取 goal/participants/inputs/outcome/constraints/time。每項欄位附 provenance（explicit/inferred/missing/conflicting）及來源本地訊息參考；不得把推測或預設當本人承諾。僅本地保留來源參考，送批次模型前移除識別資料；欠缺會改變規則的欄位先澄清，安全預設明示可改，無需補齊不相干資訊。
B. Capability planner：建立 goal→required capability 的證明表，查版本化 primitive/component registry，拆分「能執行」與「能好好操作」。同語意重用已批准規格；可直接以 L1 確定性組合的才即時預覽；超出本地解析但能力足夠則本人同意送人工批次 AI，非自動雲端。缺 primitive/UI 資源則 unsupported，不憑空生成。支援率與正確率分開報告。
C. Function compiler：編譯 typed DAG（FunctionSpec），狀態、事件、參數、讀寫集合、policyId、projection semantic 及終止條件；先型別/資料流/可達性/資源與隱私驗證，後獨立模擬事件與結果。AI 可組合已註冊原語，不能發明運算、權限或網路呼叫。
D. Interaction architect：以 Outcome/Task Graph 表達人的工作，不是把資料欄位變表單。每個任務具 intent、eventRef、必要輸入、precondition、effect、risk、undoPolicy、actorScope、priorityHint、completionPredicate、resultRef。依可信 Runtime 的 allowedActions 與狀態挑選可操作任務；分析哪些任務是阻擋群體完成、哪些已完成、哪些可以推遲。若有兩個互斥且同優先的必要任務，呈現決策選擇，不代做；沒有合法任務則明示原因及結果。副作用先以精確文案說明。模型提議只可引用宿主策略，不得發明可撤銷性。
E. Information architect：建立 Result Graph（goal summary、current state、own task、group progress、comparison、history、rules）；每個資訊項目連到 projectionRef 或確認過的規格常數，含 semantic/unit/nullMeaning、priority、sensitivity、freshness、explanation。沒有投影的「預測」或填充數字一律禁止。先滿足使用者決策需要，不顯示技術版本、UUID、重複狀態或未參與者無關資訊；工程診斷可另行提供。
F. Layout synthesizer：依裝置/語言/字級/可用寬度/讀寫狀態，從同一語意元件庫組合 2–6 個有限候選（並非 2–6 張業務模板）。候選由 layout grammar 生成：Stack、Pair（僅兩個同等可比較項）、GroupedList、Disclosure、ActionBar、DetailSurface。利用元件的 min/preferredWidth、estimatedHeight、文字量、輸入類型、a11y metadata 和 role 進行有限 beam search；禁止產生 CSS 或任意座標。先滿足硬閘，再對候選依可理解性、任務成本、資訊優先級、視覺一致性、穩定性排序。同一輸入與 compiler/catalog/version 得到可重現的選擇，tie-break 依 canonical candidate ID；不是讓 LLM 每次自由畫介面。具體規則見 EXPERIENCE_LAYOUT_CONTRACT.md。
G. Quality compiler：硬性檢查語意對應、必需任務可達、權限、無誤導數字、可及性、所有可達狀態的安全操作；再以獨立 deterministic 指標選最佳候選。離線 release gate 用真實瀏覽器截圖/DOM/鍵盤/無障礙樹及真人盲測校準，而非模型自評或憑主觀 90 分發布。未通過則修正有限候選或回安全、完整的文字/表單；功能無法安全完成則拒絕發布。見 EXPERIENCE_QUALITY_GATE.md。
H. Publish + evolve：確認 preview 顯示需求規則、關鍵缺失、操作結果與分享範圍，明確建立；新 AI 規格需人工批准 immutable hash。保存 ExperiencePackage（FunctionSpec、InteractionSpec、ResultSpec、版本、來源摘要、驗證證據；layout plan 為宿主編譯結果，非模型任意指定）。每次取得新 revision 只重算 actor-scoped plan 與資料差異；不再呼叫 AI，不重排已聚焦欄位，不讓輸入消失。規則修訂須新版本/確認，不暗改已進行實例。
## 3. 核心機器契約（概念，不冒充現有 schema）
| IR | 關鍵欄位 | 信任來源 |
|---|---|---|
| IntentSpec | goals[], constraints[], entities[], unresolved[], provenance | 本人確認、本地抽取 |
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
L1 只用可證明的規則和語意 registry，本地 compile cache 以 spec hash/catalog/compiler/locale/layout class 為 key（不可跨人共享私密投影）；L3 用已同意人工批次 AI 生成候選，驗證與人工批准後重用。所有已發布功能在無 AI API 時正常執行。每次同步只讀授權 revision + 差異更新，不以 AI 再生成。上限：每事件32圖節點、16事件、32 task/result、最多6布局候選、每計畫≤96元件（建議目標，正式基準測試確認）；維持現有64KiB、深度16、12人和紀錄上限。不能保證小型模型能理解所有語句；擴展 primitive/component 才擴展能力，先測覆蓋率再承諾。
## 6. 技術選擇與交付次序
P0 先批准本設計、layout/quality 契約；P1 先做機器 schema、能力 registry、驗證器、可重現排序與單元測試；P2 只新增能證明混合圖的原語、typed graph interpreter、可信 projection/allowedActions；P3 實作 semantic layout compiler、元件組合、inline/expanded 與穩定更新，實際瀏覽器驗收；P4 凍結 runtime/bundle，獨立生成未見需求、真實批次 AI + 人工審查 + 雙帳號；P5 真人盲測校準，未達標不宣布 Apple 級。保留已部署0.1相容，不把整個 PWA 改成 native、不自行接新付費模型。不做全部功能一次完成；先證明兩種不同的組合及混合圖，再擴展。
參考：Apple HIG [Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles), [Designing for iOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios), [Typography](https://developer.apple.com/design/human-interface-guidelines/typography), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Writing](https://developer.apple.com/design/human-interface-guidelines/writing)；A2UI [Catalogs](https://a2ui.org/concepts/components/), [Data Binding](https://a2ui.org/concepts/data-binding/), [Renderer SDK](https://a2ui.org/concepts/sdks/)（2026-12-06 核對）。A2UI 是宣告式 UI 協定，不提供 IFWEE 的語意品質評分或業務規則；現有 v0.9.1 繼續鎖版，新增 catalog/元件先核對對應版本 schema，不直接採用 v1.0 欄位。


## v0.4 決策深化
DESIGN_INTELLIGENCE.md 具體定義 Information、Visual、Interaction、Layout Intelligence 與 Design Critic 的依賴、選擇、淘汰與失敗規則；30 個獨立離線原型樣本非正式產品、非通用功能生成，先 Founder 審查。


## v0.5 正確性／客製化閘門（待審核）
ADAPTIVE_FUNCTION_ENGINE.md 定義 typed slot、記憶來源/有效期、個人/群組/全球 scope、差異確認與三類批准。候選內容必須先通過此閘再生成正式體驗；已批准規則的合法參數客製不需 Founder 逐卡審；新規則仍需獨立驗證與人工批准。


## v0.6 演算法實驗（待審核）
DECISION_ALGORITHM_ARCHITECTURE.md 定義多候選、差異見證、約束解碼/驗證及品質閘門。低成本文字模型60條原始需求49/60正確，支援33/44；11漏辨識。4個選定情境32布局/40操作測試通過，未達正式 AC-20–23，不將論文方法的簡化原型冒充完整系統。
