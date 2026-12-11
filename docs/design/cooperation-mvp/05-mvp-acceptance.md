# 05 — 最小 MVP 工程及驗收契約

**Alpha 1.2（2026-12-10）**｜[Active Cooperation Discovery SSOT](../../ssot/ACTIVE_COOPERATION_DISCOVERY.md) 為新增權威設計；5 Engines + 7 LEGO + 1 Unified Core 不變。Conditional Promise 主輸入 → Gap Intelligence → Active Discovery 動態補輸入 → Common Goal Achievement 最終輸出。零即時 AI；所有新能力仍待實作及 A16–A20 驗收。
## Alpha 1.2 增補驗收（P0；全部初始 NOT RUN）
A01–A15 原安全及功能閘保留，以下為追加而非取代。A05 已確認候選與假設候選分開；A12 五引擎必須涵蓋本次規格，A13 與 A19 聯動，A14 需真人 Conditional Promise → Active Discovery → 實際完成。
| Gate | 判準（詳細指標與失敗邊界見核心 SSOT §8） |
|---|---|
| A16 | Verified semantic compiler；獨立真人 gold labels/盲測，否定、條件、多語、未知、錯誤直接接受、coverage/abstain；不以 schema 通過冒充理解。 |
| A17 | 零資訊、對稱、公平或 opt-in、唯一提供者在最後、雙向供需、互補、多步、拒答/稍後、停止、容量；獨立 exhaustive oracle 與問卷/順序/PR35/全資訊基準。 |
| A18 | Hybrid Adaptive Input；實機自由表達及動態選項、正確理解、操作次數、時間、無不必要詢問、可及性；原視覺保留。 |
| A19 | 真實 AI 批次生成 semantic/function/discovery/interaction、獨立驗證、真人批准、跨群重用、版本／回滾、工廠停機及 runtime model calls=0。 |
| A20 | 個人詢問/通知/排序不洩漏私人資料，授權、CAS、拒答／撤回、同版承諾、真實兩帳號全流程。 |
新版資料契約須包含 PromiseSpec、DiscoveryRule、InquiryDecision（recipient/scope/predicate/answer domain/cost/revision/deadline/stop reason）、假設／已確認候選與 certified bounds。原 CandidateBuilder 只根據確認資料產生可執行候選；新的 hypothesis builder 只供 E03 探索，不得當方案見證。驗收須凍結獨立測試域與預算；95%/50% 等候選目標非目前成績。Alpha READY 需新舊工程硬閘，真人項目如未驗列明，MVP PASS 需全部通過。


**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 統一合作求解入口、版本化資料契約、合法授權、數學見證及結果狀態；簡單活動沿用經驗證的直接計算／條件枚舉策略，複雜合作以 PR35 多步規劃、Gap 修復及必要詢問為核心。兩種策略是同一數學核心內部實作，不是兩套產品或權威狀態；舊語意等價驗證後才移除重複實作。 [統一數學核心 SSOT](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)｜[Alpha 實作任務](07-codex-alpha-implementation.md)。
[索引](README.md)｜V1.5 Alpha 工程規格；Founder 已批准產品與統一架構，交 Codex 一次整合。不重跑96分研究，不為七能力建七套 APP。

**Messenger × On-demand；Conditional Promise × Gap Intelligence × Common Goal Achievement。** E01找對功能、E02客製內容、E03最少確認、E04精美介面、E05工廠基礎設施共同使用七大LEGO與數學核心；WOW為實際使用者價值，不是單項技術分數。

## 一套最小共用資料模型
- GoalDraft: groupId, proposer, type/version, confirmedGoal, hardConstraints, deadline, revision, status。先有聊天內 proposal（creation policy/version/eligible members/explicit votes/expiry），僅成立時原子建立 active round；未成立不收集合作資料、不求解；完成/取消/到期轉歷史。聊天獨立。
- MemberInput: actor（由服務端推導）, need, resource(type/unit/amount/reserve), timeWindows, willingness（含本人明示條件式意願及其前置條件）, allowedOperations, explicitShareScope, revision。未知、拒絕、未回覆各自區分；意願不等於承諾。
- CapabilitySpec: id/version, typed input, preconditions, effects, allowed mappings, consent requirements, candidate bounds, positive/negative tests。只宣告映射到既有安全原語；新增 primitive 要另審，不執行任意程式。
- CandidateBuilder: 由已確認資料按版本化規則生成基本操作（不是完整方案）。檢查資源類型/單位/數量、相容性、時段、本人許可，產生 provenance。超限返回 UNKNOWN 而非截斷後宣稱最優／無解。
- RoundSnapshot: trusted membership, authorized inputs, rule versions, finite model, fact states, deadline, optional confirmed baseline。只有可信原方案才可宣稱差距改善；否則只報可行性。
- Proposal: digest + revision + witness steps + involved actors + assumptions + cost + validUntil；只有已知可行且選中才進同版確認。
- Command: opId, expectedRevision, proposalDigest, action/payload；Auth actor server-side，CAS 與權威狀態。分開記錄建立合作同意、資料分享／分析同意、承諾、履行。
- TrackingPolicy: immutable creation rule & voter scope，明示 Yes；不影響必要承諾；追蹤模板為已批准版本。
- UI Projection: 群組可見摘要、本人問題、可行/限域無解/未知、證據、待辦、allowedActions；E04依批准InteractionSpec／CardPlan／A2UI動態生成，不向其他成員輸出未共享資料。
- ReusableContext: 只保存本人批准、可撤銷、有scope／用途／期限／語意版本的偏好；不得用舊記憶確認新事實或義務。

## 七能力最小範圍、正反例及驗收
| ID | 能力 | 現有 PR35 證據 | MVP 需要補的最小候選生成及可見驗收 |
|---|---|---|---|
| C01 SHARE | 共享 | 已知容量／時間資源分配 PASS | 由已許可資源及需求產生可共享數量／時段；6人、兩車各3可用席，成功；撤回一車則正確無解或未知；不能假設車主願意 |
| C02 SWAP | 交換 | 已知交換邊的三方環 PASS | 由已確認欲提供及欲取得的相容類型/數量建立單邊轉移候選，再求環；3方需求皆達成，拒絕其中一方不得承諾；不代替現實物品交付 |
| C03 SPLIT | 拆分 | 已給定拆分量與守恆 PASS | 限可分割的整數容量／明示子工作，從6份與2/4需求生成候選；只有5份時拒絕；不拆任意未建模任務 |
| C04 MERGE | 合併 | 同類單位容量合併 PASS | 同類相容資源4+6→10；單位或類別不相容則拒絕；異類只有已審核轉換規則才允許 |
| C05 SUBSTITUTE | 替代 | 已給定替代／成本、128模型 PASS | 只從已核准等價類／配方＋本人資源與限制產生替代；保留原物、可用備品成功；備品不可用或無審核映射時無解／未知；成本為使用者明示代價非猜測 |
| C06 RESCHEDULE | 改期 | 時段衝突及相鄰交接 PARTIAL | 從明示可接受時間窗及固定時長生成有限候選；原時段重疊、新時段不重疊且仍在期限；無共同時段時拒絕；不得替本人接受改期 |
| C07 DELEGATE | 委託 | 已知協助、依賴、意願 PARTIAL | 僅明示工作需求／技能標籤／時間容量／本人意願匹配；A不能做、B已確認有能力及時間，候選轉移；無能力或衝突時間拒絕；責任轉移須本人同版確認 |
| C08 COMPOSE | 跨能力 | 已有多步有限搜尋；未驗證新候選層 | 一個未預寫完整方案的生活模型，至少組合三種不同能力，對照現狀／單步及獨立重播；移除一項關鍵資源後正確不成立；不要求所有七能力硬塞同一情境 |
所有7項由一個候選生成入口與共用數學求解接口執行；重用PR35並按A11改善容量；每項至少正例、反例、條件變更，並保留版本、輸入、實際結果及命令。Founder UAT 用生活語言，不要求 JSON；實際主流程中使用這些同一元件，不另造第二個產品。PR36 研究 UI 只作開發診斷，可留 developer route。

## 一次整合的最小驗收（不是全功能平台）
| Gate | 實際完成判準 |
|---|---|
| A01 帳號 | 新使用者註冊、Email驗證、登入、復原、登出；兩個獨立帳號，非預設登入；錯誤可返回。 |
| A02 群組 | 建群、邀請、加入/拒絕/過期/撤銷、離群；外人無法讀取。聊天容量與數學求解容量分離，依A11實測；12人僅為現有PR35硬契約。 |
| A03 共同目標 | 平時正常聊天；本人從聊天提議，鎖定建立政策與期限，其他人明示表態；未達政策、拒絕導致不成立、取消、到期均不建立輪次。成立才進條件收集。模糊時最少修正，不支援可返回聊天或自願送審。 |
| A04 個人條件 | 兩帳號各自輸入、拒絕、暫不回答、分享預覽；未共享值不影響其他人輸出；不允許群組 owner 代答。 |
| A05 合作數學 | C01–C08全部通過；原PR35固定測試全部回歸；超限 unknown；已知可行與有條件可行明確區分。 |
| A06 方案與履行 | 同版所有受影響人確認、拒絕／過期／變更失效；無假承諾；履行回報獨立；完成歷史。 |
| A07 追蹤與聊天 | 無目標的正常一對一／群組聊天、重連；等待及合作中仍可聊天，結束後回原聊天。追蹤是選配；建立合作、追蹤建立政策、本人承諾分開；沒有追蹤亦可完成合作。 |
| A08 安全 | 真實授權宿主／RLS／CAS／重放／並發／時限／私密投影測試；無即時 LLM、無外部支付、無隱私越權。 |
| A09 UI | 保留既有批准配色與版面風格；S00–S27（含S13A提議卡）主流程、返回/取消/等待/錯誤均可用；Chromium E2E＋iPhone Safari/Android Chrome真機由Founder驗收。 |
| A10 證據 | capability → code → test → commit → CI → UAT，所有未驗證項目如實列出。以真實兩帳號端到端流程為 release gate；不能用研究96分替代。 |
| A11 容量 | 12/20/30/50/100/200人分級壓測，100人代表性問題與核心p95≤200ms為候選目標；不任意拆群/排除必要人員；全域驗證、超限UNKNOWN、原回歸、聊天不中斷。公開實測支援範圍。 |
| A12 五引擎 | E01正確匹配與組合、E02兩群不同內容及合法偏好、E03必要詢問與本人同意、E04動態可操作UI、E05版本／驗證／權威執行，逐項出具真實端到端證據。 |
| A13 工廠擴充 | 至少一個未登錄但既有原語可表達的新規格，真實AI批次候選→獨立驗證→真人批准→另一授權群重用；固定core及bundle，不把fixture當AI結果。 |
| A14 WOW | 以真人生活情境對照手動聊天/既有協調方式：記錄原方案或基準、全部硬限制、發現的新合作組合、操作/詢問次數、耗時、履行結果及本人評價；至少一個原方案不成立而新組合有效且實際完成的真實案例。若無可靠基準不宣稱改善。另記負例、拒絕、無解及未完成；不能把技術測試等同WOW或市場驗證。 |
| A15 統一數學核心 | 活動條件／費用及PR35多步策略經同一正式求解入口與共用權威資料、結果契約、確認及安全投影；舊語意與PR35完整回歸；不維護兩套產品流程；測超限、變更、未知及全域見證，遷移後才清理重複實作。 |

A14 是Founder產品驗收候選門檻，不是已取得真人證據；中期30組首次/重用配對與必問欄位中位減少50%為另階段目標。五引擎逐項驗收與整體WOW皆必須保留，不以其中一項代替另一項。

Alpha READY 不等於 MVP PASS：工程與安全硬閘、實際隔離部署及雙帳號端到端 E2E 必須有證據；A14真人及真機Founder UAT、真人批准的A13如未完成需明列待驗，不虛報。Founder 不需操作 JSON、研究Lab或Engine測試，只使用正式Alpha介面。

## Codex 一次工程交付（不開多輪獨立研究）
1. 建獨立 integration branch，核對 base、PR33/35 的依賴及差異；合併策略先用可追蹤的整合分支，不直接 merge main。PR36僅測試資產。檢查已有 Auth、DB、RLS、Realtime、UI，不重寫能用的部件。
2. 凍結上述契約、C01–C08 及 A01–A15；以一份 typed capability registry/候選生成薄層接統一數學核心，保留PR35與舊條件相容策略，不再優化無關研究分數。用有限模型，人工結構化輸入為核心；不先做通用 NLP。
3. 對應現有 Runtime、Auth、權威DB/CAS、安全投影與同步，補缺的 endpoint/schema/migration（隔離環境驗證）。做一條垂直端到端流程，擴展至所有7能力共用畫面。
4. 使用原 UI 視覺元件重組 S00–S27（含S13A提議卡）（可共用畫面/面板，不需28個獨立路由）；接帳號／群組／目標／結果／確認／履行／歷史；可選追蹤及聊天重用；五引擎與LEGO擴充證明為P0，批次便利性為P1，不重建工廠。
5. 凍結回歸與新測試，跑本機/CI；維持原始安全閘；提交一份整合草稿 PR、驗收清單、可重現命令與 Founder 測試入口；在已核對隔離環境、憑證及免費範圍後交付Alpha測試網址；不得部署正式環境或購買服務。真人及真機 UAT 由 Founder 使用產品進行。
Token 節省：不做新研究長文、不新增七套引擎、不重做已通過的PR35算法、不開全新AI工廠、不做獨立Dashboard產品、不做公開市場、複雜好友搜尋、通話、支付、外部資料搜尋、原生雙端、通用語言解析或背景推送。遇到真實阻礙保留未完成項；不降標、不為追分重複生成報告。
