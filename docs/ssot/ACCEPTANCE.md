# IFWEE Alpha 1.4 — 驗收標準

> 2026-12-15: [UPL-A01–A05](NATIVE_FIRST_UPL.md) are additional correctness-first adoption gates. Same-source 82db11f report #7725381001: 86/100, 108/352, 20 smoke FAIL; no threshold lowered. Targeted complete-product gates before 352 rerun. No new acceptance claim.

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行完整產品固定352案：TC001–100、A13-001–005、FP-A01–14、FP-M01–18、Q06 七級各30（210）、A14-001–005。原100≥95、總352≥335、各級≥29/30、所有P0與安全 PASS；Q01–Q08、真人、Founder另驗，不平均抵銷。舊 bbd2631 85/100、109/352；新版82db11f尚未收到同版正式報告。208單元/25契約/3同步通過僅工程證據。舊407矩陣保留歷史，Business 50/100/200/500/1000另驗；原AC/A/ODC/Q不因352案而取消。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 驗收標準

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。

全部新增閘門 NOT RUN。權威 [統一核心](UNIFIED_MATHEMATICAL_CORE.md)、[ODC-01～12](ON_DEMAND_COOPERATION.md)、[A01–20/C01–08](../design/cooperation-mvp/05-mvp-acceptance.md)。原100案、原10個失敗案例與舊安全回歸均保留；只修訂已失效的自動聊天觸發、絕對禁即時AI等測試期待。不得將被修訂的舊結果算作新PASS。

## Q — 合作智慧品質硬閘（工程目標，非既有成績）
先由獨立驗證者凍結 domain、目標/效用、時間/詢問/運算預算、gold、分母、場景分層及 oracle；開發者不得見盲測答案或改標籤。所有能由合法資訊得到的 oracle 可解案例為發現率分母；超限、漏解、拒答、逾時、未知單列，不把 abstain 當正確。無可比較效用的案例以可達/非支配/字典序驗證，不製造95%比例。
| ID | 驗收指標與門檻 |
|---|---|
| Q01 語意 | 有效需求 exact match≥95%；語意 gold ≥200（原草案爭議須獨立裁決）；必要/充分、偏好、角色、否定、多語、歧義；關鍵未授權錯誤0。 |
| Q02 Registry / LEGO | 已批准 typed operator 適用匹配≥95%；七原語各正反/變動案例，未見跨原語組合可行解發現≥95%，非法資源/硬限制違反0。 |
| Q03 Core | 可行見證獨立重播100%；小域 exhaustive oracle 比較、已確認目標下最適或達預凍結品質界≥95%案例；大域界/超限、MUS最小性、MCS合法性、incumbent保留；不把截斷標無解。 |
| Q04 WHO/WHAT/WHEN/HOW/CONFIRM/STOP | 隱藏供需、偏好、零資訊、唯一資源、互補、多值回答、拒答、時間窗、動態變更；可解且有合法回覆域發掘≥95%，決策品質≥95%案例達預凍結 oracle 界；相對全問卷中位詢問減少≥50%且同目標達成率不降。獨立列無回覆分支與最壞成本。各項單獨報告。 |
| Q05 Factory | 獨立反例/凍結未見集合，通用規格驗證正確≥95%；真批次 AI 候選、人審、跨群不改 core/bundle 重用至少一例；未驗知識發布0。 |
| Q06 容量/穩定性 | Personal 2/3/5/8/12/20/30人本輪；Business 50/100/200/500/1000人未來獨立驗收；每級至少30次代表性問題；可支援域有效完整執行≥95%，權威版本/重放/跨群/安全錯誤0；超限如實標示，不能排除失敗後宣稱通過。 |
| Q07 Apple級UX | actor-specific 正確操作/內容≥95%（獨立預期與真人）；保留 AC-21 60需求/5人×3未見卡、5秒理解≥80%、無提示完成≥90%，新版主要任務以≥95%為強化目標；必要確認不省略、誤承諾0、可及性/viewport硬閘。 |
| Q08 真實合作價值 | 人工LINE式聊天、投票/問卷、純Gemini、IFWEE，對照相同資訊、權限、時間與成本；真人實際履行、詢問/時間、重用及打賞意願。原方法未成但客觀有解的案例中，IFWEE突破率≥50%為候選研究目標；未有真人結果不能宣稱MOAT。 |
六大技術 Q01語意、Q02a Registry、Q02b LEGO、Q03統一核心、Q05工廠、Q06容量穩定，各≥95%獨立通過；Q04決策與Q07 UX另行硬閘，不能平均抵銷。分母、分層、置信區間、實際覆蓋及失敗原因必報；樣本不足不宣稱普遍95%。Q08商業證據與工程正確性分開。

## 修復與盲測順序
原10案先取真實trace、逐案定位入口/語意/候選/決策/版本/UI/履行；原案例作回歸10/10目標；用未見盲測防過擬合。原100案≥95%且安全案100%、ODC全硬閘、A/AC保留，皆真實產品。獨立 oracle 可由另一驗證器完整枚舉小域、重播及計算上下界；禁止同一求解器自己判自己正確。原測試報告不能覆寫。

## 既有 AC 兼容回歸
| ID | 故事 | 通過條件 |
|---|---|---|
| AC-01 | US-01 | 兩個帳號用邀請加入同群組；外人、撤銷及過期連結不得讀資料 |
| AC-02 | US-02 | 雙裝置互傳文字、重連補回、重複請求不重複訊息；AI 關閉照常 |
| AC-03 | US-03 | 正常聊天無語意掃描、無自動建議；主動選方向與相關訊息，明示授權後才分析，手動始終可用 |
| AC-04 | US-04 | 本人可改條件；其他成員不能讀私人原值或代改 |
| AC-05 | US-05 | CONDITION_ENGINE 所有測試向量正確、無解不假造、人數與費用守恆 |
| AC-06 | US-06 | 同版本多人確認；僅實質方案變更依依賴及共同政策重新確認；未回覆或拒絕不被承諾 |
| AC-07 | US-07 | 重用模板不帶入私人資料；新版本不影響舊實例 |
| AC-08 | US-08 | 一筆真實批次 AI 生成經 schema、測試及人工批准；非法規格拒絕；停機不影響其他功能 |
| AC-09 | US-09 | 另一群組可重用授權模板；無法讀原群組資料 |
| AC-16 | US-10 | 競賽由本人提交、半分精確計分、同分並列、兩裝置一致，不需全員確認；新模板係數不改舊實例 |
| AC-17 | US-04–10 | 兩種模板經同一 Runtime 事件入口、權限驗證、原語執行及狀態同步；不新增場景專用傳輸層；未知原語/版本、惡意公式、超限、重複事件、並行修改皆安全拒絕或去重 |

## 性能及安全測試
- AC-10：iPhone Safari、Android Chrome 各用兩個真實帳號跑完整流程，保存版本、日期、裝置及結果；未測不得寫 PASS。
- AC-11：使用者明示選定內容的語意盲測≥200條獨立真人 gold（繁中/日文及實際支援語言），含歧義、否定、玩笑、條件及注入；有效需求 exact match≥95%，拒答/逾時不算正確；另報 precision/recall/coverage/CI。普通聊天零背景觸發。
- AC-12：已批准功能及核心 P95 依原200ms目標；正常連線雙裝置文字/共享狀態 P95≤2s，至少30次；AI一般≤3s、複雜≤8s為端到端研究目標，不降低品質；聊天不等待AI。
- AC-13：AI 端點封鎖，普通聊天、已有功能、手動喬、已建立輪次仍正常；普通聊天 AI請求及Token=0，網路和服務端稽核。
- AC-14：跨群組讀寫、重放、過期 revision、未授權 action、任意 JS、惡意 JSON、超限及無效邀請均拒絕。
- AC-15：實際成本、Token、每次喬/成功、核准預算硬停及未計費資源；未核准付費不得呼叫。

## 商業驗收（真人測試後）
活躍群組：一週至少兩位不同成員實際操作；第四週留存：首週有完成互動功能（如活動確認或競賽結束）的群組於第四週仍活躍之比例；功能使用頻率：每週每活躍群組的有效操作實例數（不計重複點擊）；非原作者重用率：其他群組至少重用一次的已發布模板數/已發布模板數；邀請係數：每位新啟用者帶來的下一批新啟用者數（固定觀察窗）；付費：實際已付非退款案例。目標見 BUSINESS。100 組及四週數據未達不能宣稱投資條件成立。
## 結論
所有核心 AC 通過且安全硬性閘門通過才 MVP PASS；任一缺證據為 NOT RUN / BLOCKED，不得冒充 PASS。

## V0.2 共用能力驗證
以 SOCIAL_FUNCTION_RUNTIME、SOCIAL_FUNCTION_PRIMITIVES 的測試向量驗證。跑步30、游泳20、重訓40 分鐘，係數1、2、0.5 → 90分。半分單位 180；負數、超界、無效種類、替他人提交應拒絕；同分並列且排序穩定。截止後不接受新增，重放不加分。競賽與活動皆須通過 AI 停機演練，功能只修改模板參數即可重用；待支援的原語不得算已完成。

## AC-18：真正的 UGF 驗證（US-08/09）
先以 A、B 運作版本固定 Runtime commit、前端 bundle hash 及已註冊原語版本。以本人同意的 Function C 省錢競賽需求走真實 Batch AI → DSL/A2UI 規格 → 獨立 schema、安全及功能測試 → 人工批准 → Registry 發布 → 另一群組載入並操作。兩人各自申報 1000、1500 日圓時排名正確；重用、停機、拒絕非法模板均正確。前後 Runtime commit/bundle 不變、無 APP redeploy。保存生成原始輸出（去個資）、測試結果、審核、模板版本及執行證據；只有人工手寫模板或 mock 不得 PASS。Alpha 1.3 必須重新取得實測證據。

AC-06 補充：A 與 B 依序確認同一 proposalRevision，A 確認仍保留；當費用或條件真正改變導致方案失效，舊 proposalRevision 的確認不得計入。測試並行、重放與版本衝突；產品測試仍 NOT RUN。

## AC-19：Dynamic Card Generation Engine
以 CARD_DESIGN_SYSTEM.md 為準。固定語意與版面規則，動態標題/資料/動作；30 則人工測試向量分別驗證真 DSL/Runtime/adapter 生成、待補資料、拒絕不支援能力，手機 viewport 瀏覽器與 Founder 真機 UX 分開。不可用預設功能選單、場景硬寫或假造任意需求支援替代。NOT RUN。


## AC-20：通用組合引擎（提案，NOT RUN）
詳見 DYNAMIC_GENERATION_ENGINE.md §8：凍結 core/runtime/catalog/bundle，三種結構不同的規格（至少一個未預設組合及進度+排名分支），不得新增場景 handler 或 redeploy；獨立 schema/型別/安全/行為/動態元件驗證及雙帳號 UAT，無法表達明確拒絕。AC-18 真 AI 生成、AC-19 UX 仍獨立。


## AC-21：手機級動態 UX 品質（提案，NOT RUN）
EXPERIENCE_QUALITY_GATE.md 定義不可補償的安全/語意/可達/可及性/布局/穩定性閘門、候選排序指標、60則獨立需求樣本、真實手機與至少5人3種未見卡的盲測（5秒理解≥80%、主要任務無提示完成≥90%、錯誤承諾=0）。皆是待批准目標，不是 Apple 認證或實測數字。與 AC-18/19/20 獨立，不能互相代替。


## AC-22：自適應內容正確性與少問（提案，NOT RUN）
依 ADAPTIVE_FUNCTION_ENGINE.md：30 組獨立首次/重用配對，建議重用中位必問欄位減少≥50%，無重大錯誤、未確認義務或跨群/跨人洩漏；正確結果與真實 Auth/RLS、雙帳號、確認失效及人類驗收。合成 probe 不能取代。


## AC-23：自然語言至可操作功能（提案，NOT RUN）
依 Q01、Q02。≥200條獨立自然語言、≥3種未見合法組合，支援正確≥95%、直接匹配 precision≥95%、重大錯誤與未授權義務0；報澄清/拒絕/coverage，真正 Runtime/A2UI/雙帳號/真機及人類盲測；不以合成模型、手寫合約或局部 DOM 原型代替。

## Alpha 1.3 線上自動驗收執行
見 [LIVE_ACCEPTANCE](../evidence/alpha-v1.3/LIVE_ACCEPTANCE.md)。保留原100案分母與歷史；新增5個產品回歸另計；修訂的三個觸發案例待 Founder 覆核。線上預檢固定產品 SHA，真實帳號、實際 Auth/Runtime/Realtime；本機隔離結果不算線上。自動化報告與六大技術、真人及商業證據分開。PowerShell 不消耗 Codex 額度。

## Full product supplement — draft pending Founder review
[Account Module](ACCOUNT_MODULE.md) · [Messenger Module](MESSENGER_MODULE.md) · [Full Product Acceptance](FULL_PRODUCT_ACCEPTANCE.md). Added independent FP-A/FP-M and Q06 live product tiers; never reinterpret the original 100-case score. Personal 2–30 active contributors, 30 trials per required tier, plus partial contributors and cap race checks; 50/100/200 historical tiers retained for future Business alongside 500/1000. Historical 407 inventory unchanged. Do not claim readiness from smoke, synthetic solver probes or blocked features. Run scripts/alpha13-full-product.ps1. No release or existing account data changes.


## D034–D037 新硬閘
30/31 人邊界及並行邀請、既有超限群保留；真實全員及部分合法貢獻、burst/reconnect/receipt/權限撤回、同版共用結果、每個有效 key 一次成功共同求解（重試另計）、每 actor/key 一個 in-flight read、聊天保留容量及超載明示。兩版本 Q01–Q08 各自驗收，未知不算 PASS；200ms approved core 與 2s normal chat/shared targets 保留。新增驗收未執行。