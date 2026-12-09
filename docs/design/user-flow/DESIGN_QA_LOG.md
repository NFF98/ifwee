# IFWEE — Founder Design Q&A Log

2026-12-09｜OPEN｜基於 V0.4。先累積問題、答案及 Founder 決策；暫停修改四張整合圖及程式。所有問題確認後一次更新整套設計。以下答案為待審提案，非已批准決策。

## Q01 — 正常聊天時，何時、如何讓使用者知道有功能可用？
- Founder 問題：during normal chat, when and how to let user know there is function can be use?
- 問題核心：如果沒有適當的功能入口，使用者不會發現 IFWEE 的差異；如果頻繁提示，則會干擾聊天。
- 建議 WHEN：普通訊息立即送出，不等辨識；在本機判定有足夠明確的行動需求，且已批准功能可合理匹配時，才顯示可忽略的建議。必要參數缺失但功能方向明確時，提示可設定該功能而非聲稱已準備好。低信心、玩笑、引用、否定、重複需求或同類功能已存在時，不自動彈提示；永遠保留聊天室手動功能入口。可關閉自動建議。未知需求由使用者明確提出才走去識別 Batch AI，不自動送私人聊天。
- 建議 HOW：在發起者自己的聊天室中，於相關訊息附近或輸入區上方顯示一個低干擾的私人功能建議，例如「可建立：團體跑步進度｜設定功能 ×」。不插入公開系統訊息、不彈窗、不自動建立。使用者點選才開啟理解摘要、必要問題及預覽；明確確認建立後，才出現所有授權成員可操作的共享功能卡片。既有成員不需被重複推銷同一建議。
- 例：「大家這週一起跑100公里吧」→ 聊天照常送出 → 私人建議「建立團體跑步進度」→ 點開、補足必要條件、預覽、確認 → 群組共享卡片。
- 待 Founder 決定：提示在訊息下方還是輸入區上方？只對原發話者、所有成員，還是符合條件的操作人顯示私人建議？提示多久、如何去重？能否預覽時直接修改需求？本提案預設先向發話者顯示，其他人可手動發起。具體觸發閾值、匹配品質及測試由 Part 2 定義。
- 狀態：OPEN（未批准）

## Q01-R1 — Founder 修正：先確認是否需要 APP，再創造 APP
- Founder：聊天初期只追蹤是否有共同使用 APP 的需求，不直接推薦特定功能卡。只有超過 50% 使用者點 Yes，才建立 APP。誰決定並確保 criteria？
- 舊 Q01 的私人特定功能建議不再作為預設方向，保留為歷史提案。新方向待完整確認。
- 建議將三種判斷分開：(1) 是否需要 APP：本機辨識可能存在反覆收集、比較、計算、協調或追蹤的共同需求；不理解時不假裝理解；提議者可確認簡短需求後發出群組 Yes/No 問題。(2) 群組是否支持：建議以投票開啟時具資格的全部群組成員為分母，每人一票，嚴格 Yes > N/2；未投票不是 Yes，10 人至少 6 Yes，6 人至少 4 Yes；有效期限、成員變更與票數可見性待 Founder 確定。(3) APP criteria：超過門檻才啟動功能建立流程，不等於已批准詳細規則或替每個人承諾。
- 建議 criteria 的來源及批准：系統從本次明確需求及已批准功能庫整理目標、收集欄位、單位、計算方式、期限及權限；不得猜測未提供的必要條件。由提議者提出/補充草稿，相關群組成員查看共同規則；有爭議或影響結果的重要共同規則，建議重新取得明確群組批准（門檻待決）；每人自己的參與、私有條件及義務由本人確認。無需每個人批准每次計分。已批准規則及合法參數由非 AI validator 驗證；無合適規則時，經有權者確認去識別需求才進 Batch AI → 獨立驗證 → 真人審核 → 功能庫。未批准的 APP 不可執行。
- 建議範例：10 人聊每週跑步，先顯示「需要一個共同記錄跑步的 APP 嗎？ Yes／No」，6 Yes 後才準備規則：記錄距離 km、每週團體累積、是否排名、目標及期限；系統提出，群組確認有影響的規則，驗證後才發布可操作 APP。未達門檻不建立；聊天照常。
- 待決：是否僅限追蹤類需求或所有共同功能；誰可發起 Yes/No；分母、期限、是否允許撤票；共同 criteria 誰有批准權及是否需第二次投票。對應 SSOT 不把共識當所有功能的必經步驟；若 Founder 最終要求所有功能均須過半建立，需在統一修訂時明確變更 US/AC 及例外，區分 APP 建立投票與功能執行規則。
- 狀態：OPEN（Founder 提出的過半方向已記錄；其餘為建議，待確認）

## Q02 — Screen Transition Diagram 必須真的顯示 Screen UI
- Founder 問題：screen transition needs actually show screen UI.
- 回答：同意；純文字方框不是足夠的畫面轉移設計。最終交付採 Screen-to-Screen Wireflow：用實際可視的手機低保真線框表示每個畫面／面板，並從可點的按鈕、卡片或操作位置連線至下一畫面。沿用 V6 視覺方向，不重新設計顏色或裝飾。線框不是已開發的 APP。
- 每個畫面應有 Screen ID、可見資訊、可執行操作、主要 CTA、返回／取消、必要的錯誤／待審／空狀態。區分整頁、內嵌卡片與底部面板；不得把每個狀態都當獨立頁面。
- 範圍：M01 註冊、驗證、登入、邀請加入；M00 首頁；M02 選人、對話、群組及成員管理；M03 聊天內私人建議及理解／提問；M07 功能庫搜尋；M06 功能預覽、共享卡片、本人提交、結果／歷史；M04 分享；M05 改善、送審、AI 生成／驗證／審核狀態；M08 帳號、安全、復原。
- 待 Founder 決定：畫面入口及操作方式在 Q01 等 Q&A 定稿後再同步；本次不先畫新線框、不更新舊圖。
- 狀態：OPEN（未批准）

## Q03 — Part 2 Engine：從模糊群體 idea 產生準確 APP
- Founder 問題：10 人群組，超過 5 人同意「Let's do a group diet」，只有 idea，如何建立準確的 APP？這是 Step 2 Logic / Algorithm / MOAT。
- 過半票僅是啟動需求解析的門檻，不是具體功能規格、參與承諾或個資公開同意。不可從一句話假裝推知所有人的偏好。
- 建議引擎：Group Intent Resolution Engine（新名稱/設計提案，非已實作）。先利用本機規則及已批准功能庫解析共同目標，找出會影響功能的未知項；以最少、具有辨識力的獨立問題取得各支持者明確需求。分開共同規則、個人選項、硬限制及未回答；沉默不算同意。保留分歧，不強制所有人同意每個選配。
- 示例僅為產品功能設計而非飲食建議：六人可能各想飲食記錄、運動記錄、鼓勵、健康習慣、每週挑戰、私人進度。引擎可提出「共同習慣打卡、各人選擇適合自己的記錄內容、本人私下查看明細、僅經同意共享完成狀態」候選；不默認體重、熱量限制、減重競賽或分享健康資料。實際方案必須由成員確認；這些不是已存在的功能能力。
- 技術提案：將答案轉為可追溯的 typed intent / requirements（共同必要、個人選配、硬限制、未知）；從已批准規格與原語找可執行候選，以約束滿足及多目標比較（必要需求、個人權限、有效覆蓋、複雜度、確認成本）剔除不合格方案。沒有可行解則只問會改變候選結果的問題，或展示分歧與選配；不以加權分數抵銷硬限制。不具備語意能力或原語時誠實標待審/不支援。新規格經有權者同意去識別才交 Batch AI，產出 FunctionSpec + InteractionSpec + 候選測試；獨立 schema/數學/行為/安全驗證及真人批准後才發布。既有批准規則重用不呼叫雲端 AI，當次參數與本人承諾仍逐次確認。
- 準確性分三層：意圖是否正確（真人確認及獨立盲測）、規格是否涵蓋必要條件（可追溯需求與可執行候選）、實際運作是否正確（獨立 oracle、邊界及反例測試、真實多人 UAT）。數學驗證不能證明未說出的需求。未驗證新規格不得執行。
- 待決：是否由支持者全體確認共同規則、以何種門檻、最少問題策略、可選功能及衝突處理方式、未知需求解析由何種 AI 批次處理；Part 2 再定義正式數學規格、失敗邊界及測試。現有引擎能否滿足此群體 diet 需求未驗證，不宣稱支援。
- 狀態：OPEN（Part 2 核心引擎設計議題，非 Part 1 畫面定稿）

## Q03-R1 — 既有五大引擎能力核對（不重建）
- 2026-12-09 核對 PR #33 候選 head fc007f058e8079c8a9050abfa2d03ea298234469（未合併 main）：ROBUST_ENGINE_REFINEMENT、ALGORITHM_IMPLEMENTATION_MATRIX、ROBUST_ALGORITHM_SPEC、ENGINEERING_EXECUTION、AI_FACTORY、ADAPTIVE_FUNCTION_ENGINE、TYPED_GROUP、ACCEPTANCE、Phase B.1 refinement 工程證據與 graph-refinement.ts。Q03 的五個新名稱不應取代既有五大引擎。
- 找對功能：本機有限詞彙／主題召回、精確 metric/unit/必要及禁止輸出、可執行性閘門；尚無從多人模糊 idea 發掘各自需求的已證明能力。依目前 graph-refinement.ts 的 task、output 判定，單句 Let's do a group diet 不會觸發其 graph 功能需求判定；為靜態源碼判讀，未實際執行該案例。
- 客製內容：已批准 slot、有限 DAG、合計/排名/進度客製、獨立有限候選與反例驗證；並非任意自然語言自動生成所有功能。最少確認：對有限候選及既有問題庫做 minimax（<=12 精確），不是從未知群體 idea 自動發明正確問題，實際輪數不等於代理成本。精美介面：既有 A2UI／compiler／renderer；需正確規格，不能替代需求確認。工廠基礎設施：候選審查、Registry、Runtime、權限及安全；真實 Batch AI 與產品 AC 仍未完成。
- B.1 證據：108 同作者合成原句整體17→108，支援6/54→54/54，直接精確6/18→23/23，合法客製0/31→31/31，A2UI 編譯36/36→108/108（各版不同規格數與兩個寬度）。確認5條路徑為1/3/3/3/3輪，最壞代理成本4→3，不能宣稱實際輪數下降或未知需求泛化。詳 docs/evidence/phase-b/refinement.md。
- 真正缺口：現有 M03 前端至 M05 Batch AI 之間的多人需求形成與輸入契約（暫稱 Group Intent Intake/Resolution），把過半同意的 idea、各人明確需求、共用必要/個人選配/禁止/未知及授權，轉成既有引擎可處理的已確認 intent、候選及案例。優先補接此缺口而非重建五大引擎；對未知 topic 可由有權者主動確認去識別需求後走既有 Batch AI 路徑，生成待確認需求及候選規格為待審提案，不得宣稱目前已支援。團體 diet 的功能內容、個人健康資料分享均不得自行猜測。保留舊 SSOT 的零即時雲端 AI、獨立驗證及真人批准。
- 建議統一修訂時先補 Group Intent Intake contract：idea gate、成員資格與投票、可見性、需求問題/答案、分歧及批准的共同 criteria、至既有五大引擎的介面；對應 REQUIREMENTS、AI_FACTORY、ADAPTIVE_FUNCTION_ENGINE、ACCEPTANCE 及 DECISIONS。先用 Group Diet 及其他未見群體 idea 做獨立 UAT，區分意圖、規格、執行。尚未批准，不改正式 SSOT、不改四圖、不 coding。
- 狀態：OPEN（既有能力核對完成；新增輸入契約及門檻待 Founder 決定）

## Q01-R2 — 可配置 APP Creation Policy（取代固定過半門檻）
- Founder 修正：超過 50% 同意只是一種方式；也可以是 Founder plus XXX 等組合，建立條件需彈性化。此處暫將 founder 解讀為群組建立者／有權主辦人，而非 IFWEE 公司 Founder。
- 建議：由群組有權者按已知群組政策設定建立門檻；例：任何有權成員發起、主辦人本人批准、主辦人 + 至少 X 位其他成員、至少 X 位成員、超過 X% 成員、指定角色批准、全員同意，或允許的 AND/OR 組合。X、合格投票成員、期限、政策變更權限均可設定；50% 不再是全產品固定條件。上述是候選方式，具體預設與權限待審，不允許發起者事後單方改門檻以規避既定群組政策。
- 建立條件須在詢問前清楚展示並鎖定版本；每位合格成員的明確同意只計一次，未投票不算同意，主辦人 + X 指 X 位不同的其他合格成員；成員變動及過期由已批准政策處理。
- 達成 APP Creation Policy 只啟動 AI Requirement Discovery 及既有五大引擎，並非自動執行未審規格、確認所有共同 criteria、替別人參加或同意分享私密資料。功能規格驗證、群組規則批准及個人承諾維持分開。
- Q01-R1、Q03、Q03-R1 中固定過半或六人同意字樣今後僅為例子，統一修訂時全部替換為滿足可配置建立條件。不得寫死 50% 或每群必投票。
- 狀態：彈性化方向已記錄；具體政策預設、角色、例外及技術契約 OPEN。暫不修改四張圖及正式 SSOT。

## Q03-R2 — AI Requirement Discovery：以可操作結果發掘需求（待審）
- 日期：2026-12-09。Founder 問題：如何把模糊群體 IDEA 轉成五大引擎的正確輸入，且少問、可重用、無即時雲端 AI？本輪為研究提案，非批准、非實作。Q01-R2 可配置建立政策適用；共同規格批准、個人加入及私人資料同意各自獨立。
- 產品做法：不先問功能清單；先呈現 2–3 個有實質差異的「使用後會發生什麼」候選例子，允許多選、都不是、自訂、暫不回答。先確認希望達成的結果，接著只問會改變可執行方案、重要共同規則或權限的問題，最後以可操作預覽和反例確認。共同必要/個人必要/選配/反對/未知分開，不把沉默算同意。不強求所有人偏好相同。若候選庫缺失、所有候選被拒或語意未知，提供本人補充及同意去識別後的 Batch AI；等待期間聊天不阻塞，未取得規格不假裝成功。
- 三個推演（未執行 UAT）：Group Diet：6 位意向成員中，A/B 想共同習慣打卡、C/D 想各自記錄運動、E 想鼓勵、F 不願公開私人明細；先問期望共同結果，再釐清共享僅為本人同意的完成狀態，個人明細可不提供。不得預設減重、體重、熱量或公開健康資料。這個複合 APP 尚未證明可執行。羽球：先區分找日期/湊人/費用條件；例如 8 人、場費6400日圓，若 7 人參加則約914.29日圓（整數分攤規則待確認），每人上限900且有人要求至少7人，8人可行但7人不可全數符合；個人條件由本人確認，日期與場地外部事實需證據。共讀：區分共同累積與競賽；例 30+20=50 頁，若只需共同合計則不顯示排名；現有 GraphIntent 單位 enum 沒有 page，count 的替代語意須正式確認/支援，不直接宣稱可用。另家庭分工可區分領取任務/輪值/提醒，缺已批准任務事件或外部提醒能力則標不支援。
- 核對 PR #33 候選 fc007f058e8079c8a9050abfa2d03ea298234469：讀取指定 13 份 SSOT、refinement.md、graph-refinement.ts、card-factory.ts 及 typed-factory.ts 的相關段落。assessGraphRequest 的 task/output 無法把該英文 diet 句判為 action（靜態分析）；retrieveCapabilityTopics 只做有限檢索。GraphIntent 0.2 精確八欄 schemaVersion/metricKey/unit/required/forbidden/slots/deadline/unresolved；required 只能 total/ranking/progress，unit 只 m/km/min/yen/count/point；context 最多12人；不存在任意多人偏好/隱私欄位。chooseQuestion 已有分割有限候選、<=12 精確 minimax、較大集合單步上界；沒有新問題生成或真實人類成本校準。typed-factory 的 Signature(functionKey,inputs,outputs) 支援精確介面匹配及候選審核，不是任意 APP 組合。重用 existing planProduction/proposeGraphCustomization/chooseQuestion/compileExperience/Registry/Runtime/typed factory，不改它們。B.1 同作者合成測試與 1/3/3/3/3 確認輪數非真人證據。
- 新增契約提案（不改現有 API）：DiscoveryRecord = policyVersion, sessionRevision, authorizedParticipants, requirement entries(id, outcome, scope, owner/role, necessity, value/status, visibility, provenance, confirmation), candidate refs, unresolved, approval refs。狀態 unknown/proposed/confirmed/rejected/conflicting；是否偏好與是否授權分開。服務端權威驗證成員資格及版本，私有資料不進公開知識。只將已確認、可編碼的子需求投影到原有 GraphIntent 或 typed Signature/inputs；每條需求對應 spec/action/projection/test，跨功能組合與安全投影需實際證明；不能映射就回 unsupported/needs_batch/clarify，不把個人必要功能降成選配或丟掉。
- 數學補強：令 H 為有限候選的完整方案/可行偏好配置集合；問題及答案由已批准對比案例生成，對同一成員的互斥答案可形成現有 chooseQuestion 分割；多選/多成員/未知回答不可假裝互斥，需新外層更新狀態。群體候選先通過必要功能、禁止、授權、相容及資源硬約束，再比較實際參與者覆蓋、可選需求、成本，保留 Pareto 候選，由有權者選；不自行指定公平權重，不以多數抵銷私人 veto。必要個人限制只約束其本人/資料，群體可選不納入其參加但不能代其同意。若問答會影響可行性/授權/共同結果，應問受影響者，否則略過；現有 minimax 可重用於有限已知候選，未校準成本前不聲稱全域最佳。有限搜尋預算用盡為 unknown；新候選/問題來源未覆蓋的真意圖無保證。
- 研究參考：Constructive Preference Elicitation (2017), https://www.frontiersin.org/journals/robotics-and-ai/articles/10.3389/frobt.2017.00071/full （以具體例子與評議形成偏好）；Boutilier et al. constraint-based utility elicitation (2006), https://www.sciencedirect.com/science/article/pii/S0004370206000245 （最壞後悔與少問）；Lu & Boutilier (2011), https://ijcai.org/proceedings/2011/58 （群體增量偏好）。僅借鑑，未移植或驗證；投票研究不等於個資同意。
- MOAT 提案：在現有 Registry 旁存經審核的匿名 DiscoveryPattern（抽象目的、可能歧義、對比情境、問題/答案及分支、必要條件/能力 refs、反例、適用與失敗邊界、版本、批准及獨立驗收證據）。不保留私人聊天、群組或成員 ID、個人健康值或罕見可識別組合。未知 idea 由本人同意後 Batch AI 草擬 pattern 和候選；獨立審核/盲測批准才全域發布；下次本機檢索、重用問題及現有 engine，不用雲端；本次參與/私隱/規則仍重新確認。用陌生群組成功重用率、問答負擔、真實完成率、覆蓋與失敗率證明護城河。
- 驗收提案（未執行）：第三方/真人先獨立密封各自必要/禁止/選配/期望輸出，再提交模糊 idea；測相同句不同群組、未知 topic、相互矛盾、拒答、少數私隱、不同政策/成員異動/版本、跨功能以及越界。對照固定問卷/直接生成/既有 B.1；比較必要需求召回、禁止/授權違反（測試集零容忍）、可執行真成功率（拒答/待審/不支援不算成功）、各人問題及操作數 p50/p95、時間、跨群重用與真裝置任務完成。獨立 oracle 逐條需求和行為反例，真人確認原意；任何目標數字/樣本量待 Founder 批准。
- 待 Founder 決定：以結果對比而非功能問卷作為初始 UX；共同規則批准政策、個人必要 vs 群體必要的呈現、待批次的可接受體驗、測試門檻。狀態 OPEN；僅本紀錄更新，四圖、正式 SSOT、V6/B.1、五大引擎及 main 不變。

## Q04 — 產品本質重審：從 Chat-to-APP 到可執行的訊息（待審）
- Founder：聊天中可創造有用 APP、小程式、表單、圖片；首先釐清私人及群組聊天中 WHAT / WHEN / HOW，以及何時開始、何時結束、資料紀錄。現在只研究剛需、WOW、藍海及取代 LINE 的可能性，資料收費另題，暫不研究。單純把常見功能集合不夠。
- 競品核對（2026-12-09）：LINE Schedule/notes https://help.line.me/line/smartphone/categoryId/20007851/pc?lang=en ；WhatsApp 2026-08 投票截止/匿名 https://about.fb.com/news/2026/08/were-upgrading-your-whatsapp-group-chats/amp/ ；Google Labs @Q 2026-03 shared software 原型 https://labs.google/code/experiments/atq ；Wabi 已推出聊天與生成 mini-app https://apps.apple.com/jp/app/wabi-ai-assistant-for-anyone/id6747768928 ；HeyGroop 群體決策與限制 https://play.google.com/store/apps/details?hl=en_US&id=com.steamboat.heygroop 。不宣稱 Chat-to-APP 或條件式群體決策本身是藍海。
- 提案：Living Message / 可執行訊息。聊天中的自願、明確條件及多人互相依賴的行動，可由已批准規則生成有狀態的訊息；訊息在必要條件成真時通知相關人，在本人授權範圍內執行可逆操作，直到完成、取消、到期或失效。不是所有聊天都轉為工具；無明確需求則聊天照常。表單、圖片、小程式是載體而非產品核心。差異假說：把原本需反覆追問、協調、交接、核實及回報的人際責任轉為有界狀態機，而非只生成介面。
- 概念案例：家庭接送交接（未接受/已接受/已完成/無人接手；不可將沉默當完成）；有條件承諾（每人獨立授權、達條件才進待確認或執行已授權低風險操作）；跨聊天室接力（僅傳遞經批准的最少狀態，非轉傳私人聊天，涉及外部服務或新原語則未支援）；雙方共享任務閉環。這些是待驗證假說，非既有引擎全數支援或市場唯一。
- 起訖：發起者明示開始，涉及別人責任由本人接受；依預先確認完成條件、截止、取消或失效結束；記錄最少必要且有授權的事件/版本/結果，私隱及保存期限待審，資料收費獨立。個人授權不被群組政策取代，無即時雲端 AI，未知需求經同意 Batch AI；未批准規格不得執行。
- 先驗證重複性且不可忽略的交接/承諾場景，與 LINE 人工處理比較追問次數、時間、漏接/未完成率、每週真實重用及是否整組自願移轉；未驗證剛需、藍海、留存、技術可行性。狀態 OPEN；只更新本 Q&A，不改正式 SSOT、四圖、V6/B.1 或五大引擎。

## Q04-R1 — Founder 確認產品差異化主軸與中層五大引擎
- 2026-12-09 Founder 明確同意優先驗證 Living Message × Conditional Promise × Social Relay，作為 IFWEE 區別其他 Messenger、創造 WOW 的產品主軸。五大既有核心引擎（找對功能、客製內容、最少確認、精美介面、工廠基礎設施）保留為共用中層技術；圖片、表單、圖表、計算器、小程式、APP 是按需選擇的交付載體，不是差異化本身。
- 概念圖 01 Product Master Architecture：Private/Group Chat → 三大產品能力 → 五大共用引擎（協作而非固定串行）→ 適合情境的工具／可操作訊息 → 真實結果 → 經批准的可重用需求及功能知識。三大能力可單用或組合；不能宣稱市場唯一、已實作或已驗證剛需。
- 概念圖 02 Living Interaction Lifecycle：正常聊天 → 本地辨識或手動發起（WHEN）→ 確定需要的結果與工具（WHAT，必要時 discovery）→ 按影響/權限選擇交付方式（HOW）→ 發起者確認且受影響者本人授權、依政策批准（START）→ 已批准規格運行/條件等待/最少授權跨聊天室接力 → 完成、取消、到期或失效（END）→ 最少必要、授權的事件紀錄與可重用規格；不同工具按風險使用不同確認，不要求每張圖或表單投票。工具尚未批准、未知能力或不符授權時不啟動；聊天始終照常。跨聊天室接力須另驗證目標群組權限、接受條件、最少狀態投影、失效及避免重複執行；尚未證明支援。
- 方向 APPROVED（Founder 同意三大差異化方向及五大中層引擎）；兩張概念圖及具體 WHAT/WHEN/HOW/START/END/DATA、群組政策、權限、交付範圍仍 OPEN。資料收費另題。待 Founder 確認後統一更新既有四張 M00–M08 整合設計圖（Sequence、Business Flow、Data Flow、實際 Screen Wireflow），不額外建立九張獨立圖。僅本 log 更新，不改四圖、正式 SSOT、V6/B.1 或程式。

## Q04-R2 — Founder 更正：三大 Killer Functions 僅 Candidate #01；比較十個方向
- 2026-12-09 Founder 明確更正：Q04-R1 對三大產品能力的 APPROVED 標記太早；Living Message × Conditional Promise × Social Relay 只是其中一個構想。須比較十個產品級方向後再決策。保留 Q04-R1 歷史；其產品批准標記由本條取代為 OPEN。五大引擎保留；未批准任何 Killer Function 為最終定位。
- 候選（全部 OPEN，尚未驗證）：01 Executable Messenger（承諾/條件/接力）；02 Mutual Intent Network（雙方私下表達意願，僅互相符合才揭露）；03 Change Repair Network（生活安排變更後，找出受影響的已確認依賴並提出最低成本修復）；04 Human Search Network（一次發出需求，經同意的熟人能力及轉介網路找到願意幫忙的人）；05 Shared Resource OS（熟人共享稀缺實物及使用時段，避免重複占用）；06 Fair Burden Engine（多人責任及可用時間分配，受本人私下限制約束）；07 Agreement Diff（既有共同規則有變更時，只要求受影響者重確認變動部分）；08 One Update Many Worlds（同一份事實的不同授權視圖同步，減少重複回報而不外洩）；09 Shared Reality（圖片/平面圖中具名實物或位置成為共同可操作對象，標註/確認/任務；初版手動選區，不依賴 CV）；10 Social What-if（各人輸入不可公開的限制，比較可行方案及代價，未承諾不執行）。
- 評估剛需/頻率、WOW、熟人網路移轉理由、競品重疊、累積 MOAT、單人七天可測 MVP、零即時雲端 AI；全部是產品假說，不是市場數據。初步優先比較 01/02/03；具體分數、順位及淘汰仍待 Founder 決策。重疊核對：Wabi https://play.google.com/store/apps/details?id=ai.wabi.android.app ; WhatsApp https://about.fb.com/news/2026/08/were-upgrading-your-whatsapp-group-chats/amp/ ; Howbout https://apps.apple.com/us/app/howbout-shared-calendar/id1477248221 ; Caring Village https://caringvillage.com/app/ ; Agreements https://apps.apple.com/jp/app/agreements/id6816173653 ; TrustUp https://trustup.org/app 。不宣稱任何候選已證實藍海。
- 尚未驗證市場需求/留存、技術覆蓋、定價；資料收費獨立。只更新本 log，正式 SSOT、四圖、V6/B.1、程式不改。

## Q04-R3 — 三輪合併：45 個 Killer Functions（全部 OPEN）
- Founder 要求：第一輪5個、第二輪10個、新增30個共同排名；不提前批准任何候選。保留五大核心引擎。產品與功能層級混合比較，重疊功能不能當作獨立市場。
- 權重：剛需25%、WOW20%、藍海15%、MOAT15%、LINE替代力15%、MVP10%；各項0–10，總分100。同分依剛需、LINE替代力、WOW 排序，其餘維持原順序。分數全是主觀研究假說，不代表市場需求、實作或付費證據。初步競品核對：Howbout https://play.google.com/store/apps/details?id=app.zyng.app ; Pocket Friends https://apps.apple.com/us/app/pocket-friends-hang-out-irl/id6790568910 ; HangWith https://hangwith.app/ ; Cozi https://www.cozi.com/chores/ ; Slack https://slack.com/features/workflow-automation 。時間配對、投票、家務、工作流程已有重疊。
- 下表 I=第一輪、II=第二輪、III=新增；全部 OPEN。
| Rank | Round | Concept | Human value | Need | WOW | Blue | MOAT | LINE | MVP | Total |
|---:|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | III | Atomic Commitment（原子式共同承諾） | 多人條件同時成立才一起生效，否則全部不生效 | 9 | 10 | 8 | 9 | 10 | 8 | 91.0 |
| 2 | II | Change Repair Network（生活自動修復） | 生活變動時修復相關人際安排 | 10 | 10 | 8 | 9 | 9 | 5 | 89.0 |
| 3 | II | Executable Messenger（可執行訊息） | 整合活訊息、條件承諾與跨群接力 | 9 | 10 | 7 | 9 | 10 | 7 | 88.5 |
| 4 | I | Social Relay（跨聊天室接力） | 一個群組完成後觸發另一群組的下一步 | 9 | 10 | 8 | 9 | 9 | 6 | 87.5 |
| 5 | I | Conditional Promise（條件式承諾） | 條件成立才啟動本人授權的行動 | 9 | 9 | 8 | 9 | 9 | 8 | 87.5 |
| 6 | III | Failure Recovery Chain（自動備援接力） | 接送或交接無法完成時，按預授權尋找替補 | 10 | 9 | 7 | 8 | 9 | 7 | 86.0 |
| 7 | I | Living Message（活訊息） | 訊息持續追蹤責任及完成狀態 | 9 | 9 | 7 | 8 | 9 | 9 | 85.5 |
| 8 | III | Exception-Only Chat（只在例外時聯絡） | 例行協作正常運行，只有異常才通知需要處理的人 | 9 | 9 | 7 | 8 | 9 | 8 | 84.5 |
| 9 | III | Responsibility Transfer（責任移交） | 下一人明確接手後，前一人才解除責任 | 9 | 8 | 7 | 8 | 9 | 9 | 83.5 |
| 10 | III | Social Circuit Breaker（人際連鎖熔斷） | 上游取消或授權撤回時，停止所有未執行的依賴行動 | 9 | 9 | 8 | 8 | 8 | 7 | 83.5 |
| 11 | II | One Update Many Worlds（一次更新多方同步） | 不同群組同步各自有權知道的資訊 | 9 | 8 | 7 | 8 | 9 | 8 | 82.5 |
| 12 | I | Private Intersection（私人條件交集） | 不公開各自限制也能找出共同可行解 | 9 | 9 | 6 | 8 | 8 | 9 | 82.5 |
| 13 | III | Need-to-Know Routing（最小必要傳訊） | 多人合作只傳遞各人真正需要且有權得知的狀態 | 8 | 9 | 8 | 8 | 9 | 7 | 82.5 |
| 14 | I | Self-Evolving Message（自動演化訊息） | 每次重用時只更新真正變動的規則 | 8 | 8 | 7 | 10 | 8 | 8 | 81.5 |
| 15 | III | Shared Attention Queue（共同注意力佇列） | 區分真正需本人處理的請求與純資訊，減少打擾 | 9 | 8 | 6 | 8 | 9 | 8 | 81.0 |
| 16 | III | Plan Fork & Merge（計畫分支合併） | 意見不一時可分組活動，能共享的部分繼續共用 | 8 | 9 | 7 | 8 | 9 | 7 | 81.0 |
| 17 | II | Mutual Intent Network（雙向意願網路） | 雙方有意願且同意揭露才連結 | 8 | 9 | 5 | 9 | 9 | 8 | 80.5 |
| 18 | II | Social What-if（人際情境模擬） | 決定前先看對各人的實際影響 | 8 | 9 | 7 | 8 | 8 | 8 | 80.5 |
| 19 | III | Conditional Exchange（條件式互助交換） | 你同意代辦A、我同意代辦B，雙方條件成立才啟動 | 8 | 9 | 7 | 8 | 8 | 8 | 80.5 |
| 20 | III | Verified Receipt（明確收悉與接受） | 把看過、理解確認、接受責任分開，不以已讀代替承諾 | 9 | 7 | 6 | 8 | 9 | 9 | 80.0 |
| 21 | III | Evidence-linked Completion（證據式完成） | 以本人回報、照片或接收方確認證明任務狀態 | 9 | 8 | 6 | 8 | 8 | 8 | 79.5 |
| 22 | III | Micro-Delegation（有限代理權） | 給朋友一次性、限目的、可撤回的操作權限 | 8 | 9 | 7 | 8 | 8 | 7 | 79.5 |
| 23 | III | Silent Negotiation（無壓力協商） | 各自私下提出可接受的讓步，反覆尋找可行協議 | 8 | 9 | 7 | 8 | 8 | 7 | 79.5 |
| 24 | III | Conflict-Free Changes（並行變更協調） | 多人同時修改不同安排，自動合併相容部分並標衝突 | 8 | 9 | 7 | 8 | 8 | 7 | 79.5 |
| 25 | III | Collective Alternatives（群體替代方案交換） | 任何成員可提出能解除阻塞的替代條件，由受影響者選擇 | 8 | 9 | 7 | 8 | 8 | 7 | 79.5 |
| 26 | II | Agreement Diff（協議差異） | 只讓受影響的人確認修改部分 | 8 | 8 | 7 | 8 | 8 | 9 | 79.5 |
| 27 | III | Portable Group Rules（可移植群組規則） | 經審核的成功群組規則可被陌生群組重用及客製 | 7 | 8 | 7 | 10 | 8 | 8 | 79.0 |
| 28 | III | Reversible Agreement（可撤回協議） | 改變心意時按事先規則撤回尚未執行的承諾 | 8 | 8 | 7 | 8 | 8 | 8 | 78.5 |
| 29 | III | Consent Routing（同意路由） | 每次涉及不同人的決策，自動送給真正需批准的人 | 8 | 8 | 7 | 8 | 8 | 8 | 78.5 |
| 30 | III | Capacity Shield（個人責任容量） | 只在本人設定的可承接容量內接受新的請求 | 8 | 8 | 7 | 8 | 8 | 8 | 78.5 |
| 31 | II | Fair Burden Engine（公平分工） | 依能力及限制重新平衡責任 | 9 | 8 | 5 | 8 | 8 | 8 | 78.0 |
| 32 | III | Dependency Map（人際依賴地圖） | 看清哪些安排卡在誰的哪項已接受任務 | 8 | 8 | 7 | 8 | 8 | 7 | 77.5 |
| 33 | III | Temporary Alliance（臨時合作聯盟） | 不同朋友圈為一次具體事情建立限時合作空間 | 7 | 8 | 7 | 8 | 9 | 8 | 77.5 |
| 34 | III | Collective Skill Assembly（多人能力組裝） | 把不同熟人的互補技能組成完成任務的小隊 | 7 | 9 | 7 | 9 | 8 | 6 | 77.5 |
| 35 | III | Time Swap Network（時間交換） | 朋友或家庭成員交換既有責任時段，雙方確認後同步 | 8 | 8 | 6 | 8 | 8 | 8 | 77.0 |
| 36 | III | Boundary Firewall（人際界限防火牆） | 本人預設何時、何種請求可送達，不必反覆拒絕 | 8 | 8 | 6 | 8 | 8 | 8 | 77.0 |
| 37 | III | Physical Relay（實物交接鏈） | 鑰匙、文件等經多人實際傳遞，每次接收獨立確認 | 8 | 8 | 6 | 8 | 8 | 8 | 77.0 |
| 38 | II | Human Search Network（熟人能力搜尋） | 經同意找到願意幫忙且具能力的人 | 8 | 8 | 5 | 9 | 8 | 7 | 76.0 |
| 39 | III | Reciprocal Help Memory（互助記憶） | 經雙方確認記錄互助，不強制欠人情或公開排名 | 7 | 8 | 6 | 9 | 8 | 8 | 76.0 |
| 40 | III | Shared Object Memory（實物共同記憶） | 同一件實物的保管、借還與維護歷史由授權者更新 | 8 | 8 | 6 | 8 | 7 | 8 | 75.5 |
| 41 | III | Cross-language Action（跨語言共同操作） | 各人用自己的語言理解同一份已確認規則與操作 | 8 | 8 | 5 | 8 | 8 | 7 | 74.5 |
| 42 | III | Contextual Access Pass（情境通行權） | 臨時分享指定資料，到期或任務結束後自動撤銷 | 8 | 8 | 6 | 7 | 7 | 7 | 73.0 |
| 43 | II | Shared Reality（可操作的共同現實） | 圖片中的物品可被指派、交接及追蹤 | 7 | 9 | 6 | 8 | 7 | 6 | 73.0 |
| 44 | II | Shared Resource OS（共同資源管理） | 共用實物的占用、預約與交接 | 8 | 7 | 4 | 8 | 7 | 8 | 70.5 |
| 45 | III | Future Mutual Message（雙向時機訊息） | 私人內容只在雙方事先同意的時機及條件下交付 | 6 | 8 | 7 | 7 | 7 | 8 | 70.5 |
- 產品級方向 Executable Messenger 包含 Living Message、Conditional Promise、Social Relay；原子式共同承諾屬條件承諾的更嚴格協議，備援/熔斷/責任移交可屬活訊息或跨群接力能力；不能把重疊分數相加。Atomic 指 IFWEE 內部已授權狀態的原子提交，不保證外部物理行動可回滾。私人條件交集不保證由結果無法推知私人資料。所有方向須本人明示授權、可安全停止、無即時雲端 AI，未知規則走既有同意後 Batch AI/獨立審核；實作能力未驗證。
- 建議依前幾名做真實群組對照實驗，觀察一週重複使用、追問成本及是否願意邀請親友；不宣稱藍海或取代 LINE 已證實。僅本 log 更新，四圖/正式 SSOT/既有程式維持不變。

## Q04-R4 — Founder 挑戰 TOP 4 的工程與經濟可行性
- 01 Atomic Commitment HOW：PR #33 的 CONDITION_ENGINE 已定義 2–12 人非空子集枚舉（最多4095），AND、實際整數費用、最低人數、指定成員及角色條件；10人最多1023非空組合。現有規格要求所有入選者明確確認同 proposalRevision，並非預先授權即自動承諾。建議先重用求解器與同版確認，僅最後一人確認後原子提交共同狀態；預先授權自動生效是待審的新政策，需明確範圍、到期、撤回、變更、競態及確定選擇規則，不能自動下單或付款。不得假設日期、可用場地或未回覆者同意。原子性只及 IFWEE 資料庫承諾，不及物理履行。
- 02 Change Repair Network：需要使用者事先建立可靠的責任與依賴關係、替代選項；系統不能從隨意聊天準確推斷所有生活安排。若設定與維護成本超過節省時間，則 NO-GO。例每月4次變動，每次節省10分鐘，每小時時間價值1500日圓，年毛時間價值12000日圓，未扣設定成本、失敗及運營，也不代表付費意願。低頻朋友活動可能不成立；先驗證重複責任交接，不全面自動修復生活。商業證據未有，建議 HOLD。
- 03 Executable Messenger：發起人定義目標與當次條件；AI/已批准知識提出可操作任務與規則候選；責任人確認本人責任及期限；共同規則由有權者批准；IFWEE 開發者及授權審查者驗證新可重用規格；Runtime 執行而非 AI 猜測物理完成。每任務需有 actor/role、action、deadline、completion evidence、failure/cancel rule、visibility；未指定完成判準不得假裝完成。已批准模板重用，本次參數仍核對；未知走同意後 Batch AI。現有 Runtime 文件定義版本、事件、權限及狀態，但未證明通用任務 DSL/通知/排程均可用。若每次都要人工定義六欄，產品可能失敗，須測實際設置負擔。
- 04 Social Relay：不靠 AI 自動推斷聊天室間關係。明確且獲授權的來源 instance/event → 最少資料投影 → 目標 group/instance/action；兩側有權者批准此連結，目標責任人仍本人接受。例「車輛已確認可借」來源權威事件 → 只傳借車時段及可用狀態 → 搬家群組建立待確認集合請求，而非自行宣告朋友集合/完成。來源撤銷、到期及群組資格變更需重新驗權；事件與 outbox 同交易提交、重試及唯一事件/連結鍵去重、明確 pending/delivered/accepted/failed/revoked；禁止循環或設定有界路由；不保證裝置通知必達或外部行動恰好一次。現有 Runtime 以群組為權限邊界，跨群 relay 未證明實作，需獨立設計與測試。若設定鏈路比轉傳更費工，無商業價值；先驗證固定反覆交接。
- 建議技術/商業狀態：01 有現有求解基礎，先驗證手動同版確認再評估預授權；02 HOLD；03 共用架構方向，先證明最少設置；04 高差異化假說但跨群授權與事件可靠性未證明，先做單一明確連結。全部 OPEN，無正式批准。僅 Q&A 更新，SSOT/四圖/程式不變。

## Q04-R5 — Product Spirit：理解條件、共同目標與差距
- Founder 最新方向：IFWEE 的目的不是讓人類自動執行任務，而是讓人類理解彼此的條件、發現共同目標、找出彼此的差距，並協助大家達成原本難以達成的事情。Conditional Promise 很重要。自動執行是可能的手段而非目標；不得強迫共識，保留分歧、拒絕及私人條件。
- 按此產品精神重新從45候選選 TOP5（主觀適配度排序，非原加權分數重算，尚待 Founder 確認）：1 Conditional Promise（原5，理解有條件意願）；2 Private Intersection（原12，找共同可行方案）；3 Social What-if（原18，辨識差距及替代條件效果）；4 Silent Negotiation（原23，讓相關成員自行選擇可接受的調整）；5 Atomic Commitment（原1，確認相依承諾能同時成立）。Change Repair/Executable Messenger/Social Relay 保留為輔助候選，不列新主軸 TOP5。
- 例：8人羽球，場費8000日圓、全8人參加每人1000；若有人最多900且最低8人，當前條件無解。可提示總費用至少需降低800至7200，或由本人自願調整限制（不得自行公開是誰、施壓或變更條件），或改用有證據的其他場地；找不到可接受方案則維持無解。現有 CONDITION_ENGINE 支援有限子集、整數費用、最低人數、指定成員等條件與同版確認；差距解釋/反事實最小改變/協商協議尚未證明已實作；私人條件的聚合結果亦可能間接洩漏，需另設可見性及推論風險驗證。未回覆不算同意；外部價格不捏造。
- 產品候選流程 Understand → Find Common Ground → Discover Gap → Bridge Gap → Confirm Common Goal；若既有共同解可直接確認，不必協商；未有共同目標或不可行時不強行成功。五大共用引擎保留，待審設計與驗收；只改本 log，不改正式 SSOT、四圖或程式。所有 Killer Functions 仍 OPEN。

## Q04-R6 — 市場證據、藍海、MOAT 與 USD1M Pre-seed（待審）
- 2026-12-09 公開市場核查：Howbout 2024 $8M Series A、公司當時公布4M users/50M events https://howbout.app/blog/howbout-moments/we-raised-8m-in-funding-led-by-goodwater-/ ；Partiful 2022 >$20M、2025 Q1新增>2M users https://www.theverge.com/report/960635/partiful-app-event-planning-data-palantir https://time.com/collections/time100-companies-2025/7289589/partiful/ ；Wabi 2025 $20M pre-seed https://a16z.com/announcement/investing-in-wabi/ ；Splitwise 2021 $20M Series A https://techcrunch.com/2021/04/28/splitwise-raises-20m-series-a-to-help-everyone-in-the-world-divvy-expenses/ 。相鄰市場融資及使用證據，不代表 IFWEE 需求或任何 VC 已有意向。
- 直接競品 YESIF https://www.graystontechnologies.com/products/yesif ：private If Cards、條件式規劃、分開揭露與承諾、版本及再確認；官網為 walkthrough web preview、native coming soon，畫面為合成案例，未核實使用/營收/融資。HeyGroop https://heygroop.com/how ：聊天萃取決策及限制；Compromise https://www.compromise.app/ ：共同偏好、方案及理由；Smartsettle https://www.smartsettle.com/smartsettle-modeller ：談判偏好、方案比較與分析。不可聲稱 conditional promise/private intersection/gap analysis 數學理念市場唯一。
- 市場證據排序（非 IFWEE 真人實測或市占排名）：1 Private Intersection（時間/預算協調相鄰需求有強證據，私人限制未單獨驗證）；2 Conditional Promise（YESIF直接構想但無可核實 traction）；3 Social What-if（決策比較/專業談判工具存在，消費級反事實修復需求未證明）；4 Silent Negotiation（專業談判及消費群決策工具存在，付費頻率不明）；5 Atomic Commitment（未查得相同消費級原子承諾之獨立規模/付費證據）。順位屬判斷非統計。
- 評估：整體藍海5/10、目前MOAT 2/10、具證據後潛在MOAT 8/10、現階段USD1M募資準備度3/10（主觀分數非機率，沒有 VC 接觸/term sheet）。LINE 日本2026年3月底約1億MAU https://www.lycorp.co.jp/en/company/global/ 。Carta 2026 Q3 pre-seed 報告 https://carta.com/data/state-of-pre-seed-q3-2026/ 支持募資級別存在，非對本案承諾。投資建議為先驗證後募資，避免宣稱市場唯一或已驗證。
- 差異化假說：從找交集提升到找出經驗證可使無解變可行的最小變更/可選交換，且不公開私人限制、不強迫讓步；可重用需求/反例/修復知識與低設定成本有機會形成護城河；數學算法、普通聊天及資料量本身非MOAT。初步測試建議100真實群組、4周、與LINE人工流程對照、衡量原本無解轉可行且真完成的比率、每人操作/時間、自然重用及邀請、真實付費；具體門檻為內部假設非投資規則。所有方向OPEN，未改正式SSOT、四圖或程式。

## Q04-R7 — Conditional Promise × Gap Intelligence × Common Goal Achievement 投資評估
- Founder 要求依此組合重新評估全部投資指標與 USD1M 融資級別。主觀策略評分（舊→新，非機率或實測）：剛需8→8、WOW8→9、藍海5→6、目前MOAT2→2、長期潛在MOAT8→9、LINE替代潛力6→7、Solo Founder MVP可行性8→7（新增差距修復及低負擔輸入驗證）、目前$1M募資準備度3→3。構想投資吸引力7/10，尚無新增真人/付費/VC證據。整體未驗證。
- 融資級別：USD1M 為有競爭性的 pre-seed round，非已獲承諾的單一支票；Carta 2026 Q1 18% pre-seed rounds 在$1–2.5M區間 https://carta.com/learn/startups/fundraising/pre-seed-funding/ 。假設測試里程碑：可操作demo 4/10、10–20真實群組有可重現價值 5–6/10、100群組4週及原本無解轉真完成/留存/邀請/付費證據 7–8/10，均為內部評估非VC門檻或成功機率。沒有接觸VC或term sheet證據。
- 藍海仍受 YESIF https://www.graystontechnologies.com/products/yesif 、Compromise https://www.compromise.app/ 、HeyGroop https://heygroop.com/how 等重疊限制。差異化假說：安全找出最小可行改變、重新組合資源、驗證反事實及真正完成，不能宣稱競品均無此能力。優先衡量與LINE對照的額外成功率、設置負擔及重複使用；不強迫共識、不公開私密限制。仍OPEN，僅更新本log，正式SSOT/四圖/程式不變。

## Q04-R8 — Gap Intelligence 實際數學探針（非正式工程、待審）
- Founder 要求證明從理解條件到創造原本不存在的合作機會，且準確、低成本、跨場景重用。核對 PR33 CONDITION_ENGINE：2–12 人、有限子集、固定費用/人數/指定成員/角色，不能宣稱已支援跨資源重組或最小修復。原五大引擎及正式 SSOT 不改。
- 本輪獨立 Python 沙盒實際執行（合成資料，同作者測試與 oracle，未整合 production）。Gap probe：固定需求轉為資源餘量向量 b，候選已允許評估的變更為 A 的列，二元選擇 x；所有維度 b+Ax>=0、前置依賴、互斥與授權硬閘；按選取數量分層枚舉，回傳所有最少變更可行集合。這個最少僅指候選數，不代表人類最公平或最少成本。最多12候選，超限回 unknown；完整有限域無解不得擴張為現實絕對無解。
- 實測10/10預先指定案例：旅行兩車補4座位及4800日圓缺口；照護早晚交接避免同人衝突；搬家車與協助者依賴；讀書場地；設備借租；聚餐餐食及預算；未授權資源；已有可行方案；互斥無解；兩個同等最小解。600 seeded隨機案例與獨立實作的全布林真值枚舉 oracle 一致600/600（407可行，其中100原本可行、307原本無解後有解；193仍無解）。本次本機求解中位0.0114ms、p95 0.1924ms、12候選全4096子集無解例8.4016ms；無API。計算時間不含網路、裝置、資料庫與AI，合成修復率不代表市場。
- 第二探針：已知有限候選方案，每項資源可用意願為未知/Yes/No；用子集狀態DP求最壞詢問數最小的決策樹。已確定一個可行方案或全部排除即停止。6個未知、120合成方案族、每族64完整意願世界，共7680/7680可行/無解判定與真值oracle一致；均勻枚舉平均2.2437問題 vs 全問6（少62.6%），最大最壞仍6；例平均2.25最壞3。僅證明二元意願且候選已知時的詢問選擇；不證明最佳方案、真實人類點擊或新候選生成。
- 可重現證據 SHA256：ifwee_gap_probe.py f98ec555281017d95e86bfbb3034e02bf9c0c4181d6f5e3932c3c2c0f877c6f0；ifwee_gap_probe_results.json 3aa71db6354837af6bf8a5f2d4c486f8e63bc3ca717de0ba98ae61f97934fab8；ifwee_question_probe.py 2aa7858408c009ee4959abc26b3a0354c2f000927c42ac9d52a9842d28a54e6a；ifwee_question_probe_results.json 7af7f66afa6624bc0fcbec1a5110eaaf00ad85bc342647d947debf0b54997928。檔案本輪聊天沙盒提供，未提交 repo；hash非repo可重現路徑。
- 研究參考 Human-centred feasibility restoration in practice https://link.springer.com/article/10.1007/s10601-023-09344-5 ；Counterfactual explanations for unsatisfiable producer/consumer problems https://cora.ucc.ie/items/c2eaaadb-5827-4235-b6d9-99a8b3f9152e 。非IFWEE發明數學，不宣稱完整移植或專利獨占。
- 未證明的核心：自然語言正確轉換、從未見idea發現隱藏資源/替代方案、低負擔本人輸入、跨場景語意及授權驗證、私人條件推論風險、多人真實完成/留存/付費。建議將已批准 DiscoveryPattern 的資源替代/組合規則接現有五大引擎：先指出缺口，檢索候選資源類型，針對可能提供者私下詢問而非假定其具備或同意，已確認候選才數學求解；未知類型由本人同意後批次AI提出候選並獨立審查。最終需同版本人確認；不自動付費、預訂或外部操作。若無足夠資訊誠實標 unknown。
- GO 數學方向研究；完整技術壁壘、藍海及USD1M募資未證明，不提高市場/募資分數。後續獨立盲測以不同作者凍結隱藏需求、可用資源和成功判準，對照LINE人工和普通投票/條件交集，衡量額外真正完成、每人操作、時間、付費。僅更新本log，正式SSOT/四圖/V6/B.1/五大引擎不變。狀態 OPEN。

## Q04-R9 — 不依賴生成式 AI 的合作機會創造（OPEN）
- Founder 問：除 AI 外，如何主動發現未提出的合作方法並驗證？候選：有限型別資源/意願 + 可組合的操作原語（借用、分享、交換、拆分、合併、改期等，每個有前提/效果/消耗/授權）+ 反向目標搜尋及圖論/約束最佳化。不是逐一預寫完整情境解法；從原語生成新組合，再用獨立驗證器檢查。Automated Planning 在學術上也屬符號AI，這裡指無LLM/模型推論/API。參考 https://www.cambridge.org/core/journals/knowledge-engineering-review/article/reformulation-techniques-for-automated-planning-a-systematic-review/E212DBCBDA3179FC41BFAD86A8E4332F 及 https://developers.google.com/optimization/cp 。
- 本輪獨立 Python 小例實際枚舉3! = 6種分配：A持相機要帳篷、B持投影機要相機、C持帳篷要投影機；假設三人均願意在取得所需品的前提下交換且物品可交換。沒有任何雙人交換同時滿足雙方，唯一全滿足分配 A得帳篷/B得相機/C得投影機（3人環交換）。這是合成例，只證明有限已知意願下可生成未預寫的組合，不是實物交付或通用引擎驗證。
- MVP候選：重用現有條件引擎/五大引擎，以TypeScript有限圖搜尋及原語組合，先測交換、共享、排程；未知物品能力及條件要由本人或經審核字典提供，不可從無資料推知；無解只限已知域，超限回unknown。初期可用結構化輸入完全無AI；自然語言任意理解仍不保證。既有正式SSOT、四圖、程式不改，未批准。

## Q04-R10 — Mathematical Cooperation Discovery：有限資源分配探針（OPEN）
- Founder 要求繼續無生成式AI的數學合作機會發掘。候選方向 Graph Matching → Combinatorial Planning → Constraint Optimization，利用人已確認需求、資源、條件生成合作候選，而非預寫完整方案。參考 TTC https://www.sciencedirect.com/science/article/abs/pii/S0304406824000466 、domain-independent planning https://www.cambridge.org/core/journals/knowledge-engineering-review/article/planning-in-bdi-agents-a-survey-of-the-integration-of-planning-algorithms-and-agent-reasoning/66B76DBDC23B31C14D378C020FF37831 、constraint optimization https://developers.google.com/optimization/cp 。數學已存在，產品差異化未驗證。
- 本輪實際本機 Python 沙盒：通用單位容量二分圖分配（每資源最多滿足一需求，邊代表已知允許/相容，不是已取得實際授權）。bitmask DP 先最大化滿足需求數，再最小化已分配項與基準方案不同的數量（不是最少人類成本，未分配項不算修改）；不給完整候選組合。以另一實作笛卡兒積暴力枚舉 oracle 對照。7/7手工合成例：三方交換0→3/3、家庭分工2→3/3、器材1→3/3、技能2→3/3、無授權邊1/2、已可行2/2零修改、重複占用1/2。500 seeded隨機案例500/500目標值與oracle一致，232可行，其中148由原始分配不滿足轉為可行。p95 0.118112ms（隨機1–5資源/需求），12x12稠密例192.753ms/28672 DP狀態；超過12回unknown；API=0。性能非手機或正式服務，無真人授權/隱私/自然語言/外部執行測試。所有案例同作者，非獨立盲測。
- 證據聊天沙盒（未提交 repo）：ifwee_opportunity_probe.py SHA256 037086af9fe4cd65deb5f5d21558f96543e20e80f57e3022069f8021d2a18812；ifwee_opportunity_results.json SHA256 b3f88346d62f086a8d660eabfe2b849ea0653e8302437f464e99c42a09346754。
- 重要範圍：本次只有單位容量匹配，不是通用多步規劃、交換的原子交易或自動產生相容關係；需要群體全部必要需求成立、本人確認同版本才可執行，部分匹配只表示缺口。下一研究：以可審核操作原語（分享/拆分/交換/改期/替代）生成多步候選，檢查資源守恆、前置條件、時間、授權及失敗邊界；先有限2–12人、已知資源，之後驗證最少輸入與真人價值。五大引擎保留，僅更新本log；正式SSOT、四圖及程式不改。

## Q04-R11 — Founder 同意 Solo Founder 開發方向；Human Cooperation Algebra 探針
- APPROVED（限開發方向）：Founder 同意保留五大引擎、有限2–12人研究、零新增付費AI API、無模型訓練、以通用合作積木及數學組合搜尋深化。未批准具體算法、產品最終方案或正式工程/圖更新。候選名稱 Human Cooperation Algebra 非既有學術算法；具體技術仍 OPEN。
- 本輪實際 Python 沙盒 ifwee_composition_probe.py：owner:type 整數資源狀態、已提供的同型別轉移許可及已批准轉換配方（消耗/產出），BFS 自行組合操作求達成目標最少步數；不是事先提供完整方案。獨立實作 dict-based iterative depth DFS oracle 比較深度內可行及最短步數，另重播可行結果驗證前置條件和目標。操作數最少不等於人類成本最低。限深/狀態上限回 unknown，完整已知狀態搜尋耗盡才回 infeasible。
- 實測10/10指定例：雙車交通、空間與教學時間組合、家庭時間轉換、設備時數拆分共享、三方交換、缺許可、禁止重複使用、已有解零步、深度上限unknown、狀態上限unknown。400 seeded隨機合成例與 bounded oracle 一致：124 feasible（84需非零步）、208 exhausted infeasible、68 unknown；oracle 不獨立區分後兩類，僅證明限深內有解及最少步數。p95 0.363245ms，median 0.044429ms，max 1.079019ms，無API；不含網路/真機/正式Runtime。全部同作者非第三方盲測。
- 限制：配方及授權候選輸入已知；數學不會自己發明未知物理轉換或知道人有什麼資源。整數時數不是正式不重疊時槽模型；三方交換只是提案，不代表實際原子提交。8個合作積木為候選設計而非全部實作；本輪僅一般轉移和已知轉換。不能直接放寬個人限制或執行。檔案在本輪聊天沙盒，未提交repo。
- 核心待證明：以需求反向搜尋缺少的前置資源類別 → 只詢問對結果有影響的本人 → 重新組合 → 驗證（含資源守恆、時間、權限、版本）→ 本人確認；優先以有限共享/交換/時間案例驗證真實使用成本。若資訊缺失回unknown，不用猜測。重用五大引擎，未知能力不假裝支援。市場、MOAT及募資仍未驗證。僅更新本log，正式SSOT/四圖/程式不改。

## Q04-R12 — 正式研究：目標回歸、組合規劃及自適應詢問（OPEN）
- Founder 要求直接研究至博士專業等級再回報。候選核心 Goal Regression × Combinatorial Planning × Adaptive Questioning × Feasibility Restoration，保留既有五大引擎及已批准的 Solo Founder 方向；非宣稱全新數學或博士審核。
- 文獻：Monitoring the Execution of Partial-Order Plans via Regression https://ijcai.org/proceedings/2011/330 ; Human-centred feasibility restoration in practice https://link.springer.com/article/10.1007/s10601-023-09344-5 ; Counterfactual explanation through constraint relaxation https://cora.ucc.ie/items/80af6e2d-83d6-4eff-ae14-e513a1982d39 ; Optimal Decision Tree and Adaptive Submodular Ranking with Noisy Outcomes https://www.jmlr.org/beta/papers/v25/23-1484.html ; Cooperative games with overlapping coalitions https://www.sciencedirect.com/science/article/pii/S0004370219300219 。未實作所有文獻算法；不假定自適應次模性或合作博弈穩定性。
- 新探針 finite grounded STRIPS，正向狀態 s，action pre/add/delete，add/delete互斥；未知初始事實 U 不可被action增刪。目標 G 為正事實合取。有效回歸 R=(G\add)∪pre，delete∩G=∅ 且 add∩G非空；BFS 在回歸目標集合搜尋最短證據。R⊆K∪U 時產生所需未知事實集合 R\K，保留其最短 witness；集合包含極小候選只用於存在性詢問，非全域最短方案。任意世界 W⊆U，可行 iff 存在已完成搜尋的證據需求⊆W（限給定步數及有限動作域；狀態截斷不得證明無解）。按歸納法前置條件與不刪除必要目標保證 replay；正向 BFS oracle 對照。完整模型不代表現實完備。
- 自適應詢問：yes/no 事實集合 Y,N；若任一候選需求⊆Y 則有解；所有候選與N相交則限域無解；否則 V(Y,N)=1+min_q max(V(Y∪{q},N),V(Y,N∪{q}))。等成本二元回答、獨立初始可能世界、存在性任務；精確最壞詢問數最小化，非期望最優、不是總人類成本。拒答/未回覆正式產品應為UNKNOWN，不當成NO；探針只測二元完整世界。未知資源不是實際承諾，最終需本人同版確認。
- 實際 Python 執行：12固定案例56世界，500 seeded隨機模型7464世界，3個結構化壓力模型1344世界；所有可行性及最短步數與正向BFS一致，所有可行 witness 重播通過。固定12例另以完整世界標籤樹枚舉核對minimax；狀態上限截斷正確標不完整。500隨機模型中103非恆定模型1728世界，詢問2246 vs 全問7512，減70.1%；6/8/10未知壓力例222/384、1050/2048、4686/10240，減42.2/48.7/54.2%，最壞6/8/10。p95 0.083865ms、median0.0156495ms 為小型隨機回歸搜尋本機耗時，不含決策樹、網路/裝置；API=0。合成資料與oracle同作者，非市場或第三方盲測。
- 證據：聊天沙盒 ifwee_regression_probe.py SHA256 0316bfe6f4f8396701faedc4a9a23a8dc2edf7f0683c519bc7ee61c005a326e；ifwee_regression_results.json SHA256 8dfbf16f8b279c1b0153cb8a8f302facab934585cd88abe21620b94c1862e5b7。未提交repo。
- 主要反例：同一時間token不能用兩次；循環配方無初始資源不能自生；action刪除必要目標不可誤判；缺本人意願不產生已確認解；步數上限只能稱bounded no-plan；state cap未知。規模最壞回歸2^|facts|，詢問狀態3^|U|，不能宣稱通用線性或快速；2–12人不等於未知數≤12，須另設事實/候選/時間/記憶體限制。
- 下一核心設計：將已審核合作積木表達成typed precondition/effect、資源及時段守恆、授權範圍；目標/條件由本人選擇或確認；需求反推缺失事實，針對缺口發問；可行候選及差距解釋經隱私投影、獨立證據重播、同版確認。不能從無資料發現未知物理規則，不能自動放寬硬限制；必要的未知語意/新積木由人工審核（可選batch AI，不依賴）。本探針未實作完整MUS/MCS、多維公平、真實排程、隱私推論防護、UI/DB。技術有限域GO；產品與市場證據仍未驗證。只更新本log；正式SSOT、四圖、既有引擎/程式不變。

## Q04-R13 — 七大合作能力追蹤及 Founder 驗收（OPEN）
- Founder 要求每種能力明確交代實作、測試、可重現、可審查及可操作方式，不以整體96分代替逐項驗收。
- 審查 PR #35 固定版本 c4b718d96018001bd2e7cb96490bff38ba889d5f：底層只有三種公開操作 kind（transfer、convert、reserve），非七個獨立引擎。SHARE（容量/已知時段）、SWAP（已知交換邊的循環）、SPLIT（已提供分割量）、MERGE（已提供相容資源）、SUBSTITUTE（已提供替代選項及修復成本）為有限數學能力 PASS；RESCHEDULE（已知時段互斥與相鄰交接，無自動候選改期生成）及 DELEGATE（已知分工、人力、前置依賴及本人意願，無自主技能/責任匹配）為 PARTIAL。七項均未完成正式產品整合/真人UAT，不宣稱7/7。
- 對照測試：tests/support/cooperation-cases.mjs 的 transport-capacity、three-party-exchange、venue-and-materials、replacement-outlet、room-handover、care-coverage、creative-pipeline；tests/unit/cooperation-domain.test.mjs 的「三方交換逐步組合」、「重疊時段不能重複佔用」、「通用轉移累計同時扣帳，組合拆分後合併且每個提議只可使用一次」、「修復需要分析意願」；cooperation-discovery.test.mjs 12個凍結案例及相鄰反例；cooperation-gap.test.mjs 128修復模型及8反事實。
- PR #36 研究UI獨立分支 research/mci-ui-playground，head 30c564187cc11fc8ffbd69e027e64593190ff571；CI 48266621488 已實際查詢 bootstrap/postgres-rls success、Pages skipped，bootstrap日誌175/175 unit、50 Chromium passed（含新增2項研究UI測試）。PR #36直接呼叫domain.ts之 discoverCooperation/explainCooperation；12案例不是7能力逐項UAT，拆分後合併仍主要是單元測試。無本輪獨立重跑、無真人/真機驗證。
- 下一候選改進：Founder Capability Dashboard，七項逐一顯示目前能力、可測輸入/預期輸出、成功與失敗對照、實際執行結果、版本及證據連結；另明列未實作能力。不以英文資源ID/JSON要求Founder理解。尚未批准正式產品方案。只更新本log，不改正式SSOT、四圖、既有引擎、不合併或部署。

## Q04-R14 — MVP 七大合作能力範圍確認
- APPROVED（限MVP能力範圍）：Founder 確認 SHARE、SWAP、SPLIT、MERGE、SUBSTITUTE、RESCHEDULE、DELEGATE 為初期基本合作能力，未來可擴充，並非最終完整清單。此決策不等於七項已完成驗收，亦不批准正式SSOT、四圖或產品發布。
- 建議下一步（OPEN）：凍結七項能力的可觀測產品行為與正反例；保留PR35通用數學核心，優先補候選時段生成及有條件的人力/責任匹配，並研究如何由已確認需求/資源/許可自動生成有限基本合作候選（非猜測意願、非硬編碼完整場景）。建立七項可操作的Founder UAT入口，先驗證單項再驗證跨能力組合；通過後才提正式聊天整合及四圖候選更新。未來新增合作能力優先以版本化已審核的資料契約及原語組合擴充；若表達不足再研究底層原語，不預先建造七套獨立引擎。
- 狀態：PR35 96/100限結構化研究域；PR36隔離UI CI已綠，七能力仍5項有限數學PASS、2項PARTIAL，Founder UAT未完成。僅更新本log，不改正式SSOT、四圖、既有引擎、不合併/部署。

## Q04-R15 — Founder 授權整體 MVP 產品設計重設
- APPROVED（重設方向）：Codex 額度有限，停止分開研究七能力及逐模組重複開發；一次規劃最小完整 MVP。舊聊天／工具生成導向產品流程可全部推倒，保留已批准 UI 配色、版面風格及視覺設計。重用已有工程以節省額度，不因重設產品流程而刪除引擎或基礎設施。
- OPEN（具體設計）：新版 Cooperation-first 四張整合圖及共同驗收契約，見 [V1.0 設計索引](../cooperation-mvp/README.md)。M00–M08、S00–S27、七能力共用同一候選生成及數學求解、本人授權及同版承諾、履行回報、可選追蹤政策、批次改善非必經。新導航與 MVP 界線待 Founder 整體審查；不宣稱已完成實作。
- 本次使用獨立 design/cooperation-mvp-v1 分支，原 design/user-flow-v1/正式SSOT/PR33/35/36/V6/B.1保持不變；新版提案待確認後才作統一工程依據。未合併、未部署、不修改程式。四圖以同一流程及ID核對；視覺渲染/真機/產品驗收另計。

## Q04-R16 — 正常聊天是預設；合作按需啟動及結束
- APPROVED（產品原則）：沒有共同目標就是正常聊天；有需要、本人提議且同意條件成立時才開始合作，合作可結束，前後及進行中皆可聊天。否決上一版強制合作首頁／聊天降為次入口。保留批准 UI 視覺，七大能力及單一MVP不變。
- V1.1 四圖及契約已同步：S07聊天列表、S11聊天室、S13A提議卡、建立政策成立才啟動S14。建立同意、私人資料分享、方案承諾分離；不固定50%，提議者＋另一相關人作為候選預設待審。未達政策、取消、逾期不啟動；結束回原聊天，保留合法歷史。正常聊天不需合作資料或求解器。
- PR37設計分支更新，未修改程式、原正式SSOT或已批准UI視覺；未合併部署。具體政策預設與畫面仍待Founder整體審查。

## Q04-R17 — 12人限制（OPEN）
- PR35 的數學模型明確限制2–12 members、12個未知事實、64個候選等，13人輸入會被拒絕；並非證明13人起效能崩潰。既有條件子集引擎最壞2^n-1，12人4095、20人1048575，不能當作PR35新規劃器實測。未驗證更大群的效能臨界。
- 建議把聊天群組容量與每次合作求解人數分離。超過12名合作參與者先清楚提示不支援，可由本人選擇獨立小組；若有跨組依賴不可宣稱全域解。聊天更大群容量須另核對既有DB/RLS與壓測，未確認上限。僅記錄討論，暫不改四圖或程式。

## Q04-R18 — 大規模合作求解設計（OPEN）
- Founder 否決每次合作最多12人的產品限制；指出人數增大後應控制選項及求解複雜度，而非報廢數學核心。12人僅是PR35現有已驗證模型契約；核對domain.ts 仍限制members 12、accounts 64、offers 64、facts 12、assets 16、depth 12、向量256，planner.ts work limit 12000。不是已知性能崩潰點。
- 候選設計：聊天與共同目標均不設12人產品限制；大群組共同目標用同一入口進入依結構選擇的求解策略。共同時段/固定分攤/同類整數容量等簡單結構使用直接計算；可證明互相獨立的子問題按資源與條件依賴分解，小型耦合子問題重用PR35；跨組依賴、共享資源、全域限制需保留並以整體可行性驗證，不能任意切組。高耦合且超出可驗證工作量時，針對必要未知詢問、讓本人選擇合理的候選範圍或改條件，仍超限回UNKNOWN。不得暗中刪除可能影響解的候選或聲稱全域最優；UI只呈現少量有意義已驗證方案，與求解完整性分離。
- 一次MVP整合時先做最薄的求解路由/結構辨識、簡單大群路徑、複用PR35、清楚超限及全域驗證；非七套新引擎，不另開95分研究。建議凍結12/20/50/100人之簡單及耦合正反例、原PR35回歸、超限unknown、實機性能與權限；100人為驗收目標候選而非已驗證容量。須調整相關契約及實際群組宿主，未驗證不承諾。暫記錄候選，待Founder確認後同步四圖、README、acceptance，不改程式或正式SSOT。

## Q04-R19 — 超過12人的具體 Coding 方案（OPEN）
- 不以人數切換功能或先要求全體投票。把共用決策（例如日期×地點）表示成有限候選，逐候選檢查全部相關人的已授權硬條件，再做可證明正確的直接計算（同型且完全可互換的容量供需、固定分攤等）。例如30人、5日期×3地點共15候選，逐人條件檢查450次（不含資源分配等其他運算），不是2^30個參加者子集；不得自動排除不符合條件的必須參與者。未知不得當yes或no。
- 在現有domain.ts外新增薄層 solveRound(snapshot)：枚舉已確認共用候選；用直接算式處理適用型別；有特定配對限制時不能只比較總量，需實際匹配／分配；剩餘依賴建圖，只有證明獨立才分解；每個符合PR35完整契約（members≤12且accounts/offers/facts/assets/depth等均合規）的耦合子問題可呼叫discoverCooperation；組合後重驗全域條件、資源守恆、時段、成員及授權。跨組耦合無法處理、候選過多或任何搜尋截斷時保留UNKNOWN，不強制分組或任意刪選項，不宣稱無解/最優。只回已驗證可行方案；UI最多展示3個是呈現限制，不是求解候選限制。
- 具體MVP交付：先用固定共同候選＋全員條件檢查＋同類可互換資源容量計算；既有求解器處理可安全分解的小型耦合部分；全域驗證及明確unknown；對照12/20/50/100人的合成正反例與既有回歸。未實測大群規模，不承諾任意七能力混合均可達100人。設計提案，不新增大型研究、不另建七引擎。僅更新log，四圖尚待確認。
 
## Q04-R20 — 大群組以可行方案優先（OPEN）
- Founder 要求以人話改善12人以上的設計，不接受籠統收斂或人數導致能力下降。候選：以全體硬條件、已知可行分配及待修復差距為輸入，優先尋找第一個完整可驗證的合作方案，而非必須窮盡所有方案或證明全域最佳。可暫保留已滿足部分，但若有共享資源/交叉依賴或修復需調整原安排，必須納入搜尋及重驗；不能假定其獨立。每個候選均驗證全體必要條件，不排除必要成員、不強制投票或分組。展示少量可行方案，超限但已有經驗證方案可標可行、最佳性未知；未有見證則UNKNOWN，不能宣稱無解。
- PR35現有12人硬契約需由大群組外層/宿主及適用求解方法處理，非只刪除數字或修改UI；原有小模型精確算法保留。候選MVP策略須有12/20/50/100人及交叉依賴反例、全域驗證、搜尋限額與原始回歸，尚無大群實測。僅記錄提案，未修改四圖、正式SSOT或程式。

## Q04-R21 — 整體 MVP 開發藍圖 V1.2（OPEN）
- Founder 要求整體MVP開發藍圖及規劃。以聊天預設、按需合作、七能力共用、保留批准UI和既有引擎、一次整合為範圍，新增 [06-mvp-development-blueprint.md](../cooperation-mvp/06-mvp-development-blueprint.md)。
- 容量採先壓測再修瓶頸：12/20/30/50/100/200人；100人典型合作及代表性核心p95≤200ms為候選目標，非實測或Apple標準，不能只改硬上限即宣稱支援；不強制分組。超限如實標示。V1.2為規劃候選，V1.1四圖中12人產品限制待整體確認後同步。
- D1–D6單次Codex整合，D7 Founder實機UAT；7天為目標非工期保證。Token有限以完整垂直流程/安全優先，停止無關研究；保存commit和明確續接點。A01–A10＋A11容量，不能用96/100研究分數代替產品驗收。
- 本輪僅文件，未修改原四圖、正式SSOT、程式、V6/B.1或部署。規劃待Founder批准。

## Q04-R22 — 五大引擎中期目標與七大LEGO（產品方向確認／細部工程待審）
- Founder 指定產品定位 Messenger × On-demand；Conditional Promise × Gap Intelligence × Common Goal Achievement。否決只針對目前瓶頸修補的開發方向。五大引擎：找對功能、客製內容、最少確認、精美介面、工廠基礎設施，七大合作能力是第一批可組合LEGO，非七個獨立功能或取代五大引擎。數學核心跨引擎共用。
- V1.3 [開發藍圖](../cooperation-mvp/06-mvp-development-blueprint.md) 新增五引擎最小MVP實證及中期目標、版本化LEGO契約、A12五引擎/A13新組合擴充驗收。工廠核心屬P0，批次便利性可延後。重用同一已批准規格、兩群不同內容、最少確認、動態介面，並驗證至少一個既有原語可表達的新組合經實際AI候選、獨立驗證、人工批准及跨群重用，不改core/bundle。中期目標不是現況或已達成。
- 容量需滿足中期擴充架構，實測只用於選擇必要實作，不是工程目標本身。未驗證100人不承諾。既有引擎與已批准視覺保留；單次整合規劃，7天及各數值門檻均為候選目標。原V1.1四圖/05尚待整體確認同步，正式SSOT與程式不改。
 
## Q04-R23 — V1.4 產品核心與全套設計統一（設計同步完成；工程待驗）
- Founder 確認 Messenger × On-demand；Conditional Promise × Gap Intelligence × Common Goal Achievement 為產品核心。五大引擎、七大合作LEGO、數學引擎及UI/UX共同服務WOW，非各自技術分數或固定七功能。
- 經核對V1.3藍圖與V1.1四圖，發現版本、12人產品限制、五引擎責任、動態互動及工廠驗收不一致。依Founder本輪指示將README、四張整合圖、05驗收、06藍圖全部同步V1.4。E01–E05協同、本人條件式意願、數學見證、合法個人化與動態UI、真人審核及重用、容量目標與現況分離均已納入。原視覺設計保留。
- A01–A14同版；新增A14以實際手動協調對照、原方案不成立而新組合有效且真人完成、操作/詢問/時間/評價記錄作WOW候選驗收；沒有基準不宣稱改善。原數值門檻及具體政策仍待審，未取得真人WOW證據。
- 七份文件讀回確認皆V1.4、無舊版或12人產品上限標記殘留；Sequence區塊配對檢查通過（非獨立Mermaid渲染）。未改正式SSOT、程式、原PR33/35/36、V6/B.1；未合併、部署、實機或真人驗收。
 
## Q04-R24 — 舊條件求解與 PR35 數學核心整合（OPEN）
- 核對固定PR35 c4b718d：packages/reference-primitives.mjs solveActivity 及 packages/social-function-runtime/runtime.ts solve 都枚舉參與者子集；前者是參考實作，後者為既有Runtime活動求解。正式 CONDITION_ENGINE.md 定義最大人數、費用分攤、指定成員/角色等條件。新 packages/cooperation-intelligence/domain.ts discoverCooperation 呼叫 planner.ts 數值目標回歸及 questions.ts minimax，能組合給定的transfer/convert/reserve、修復差距，但不是已證明完全取代舊活動條件及排序語意的超集。
- 建議 CONSOLIDATE：統一產品求解入口、資料契約、權威Runtime、方案證據/確認/安全投影；PR35為多步合作核心，舊精確子集法先保留作簡單活動專用求解策略與回歸基準，不維護兩套產品流程。先對照費用守恆、最大人數、相依條件、排序、拒絕/未回覆、同版確認；等價驗證及遷移後才移除重複舊實作（若專用策略仍有效率優勢則留在同一核心）。不為統一而把簡單問題強制轉複雜搜尋，不刪未覆蓋的功能。納入單次MVP整合而非另開研究。尚未批准或實作，不改四圖/正式SSOT/程式。
 
## Q04-R25 — Founder 批准 V1.5 完整 Alpha 實作（APPROVED）
- 正式產品目標保持 Messenger × On-demand；Conditional Promise × Gap Intelligence × Common Goal Achievement。最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。
- 批准 Q04-R24 統一數學核心。舊專用策略、PR35多步策略經同一入口及共用權威結果；舊相容回歸與安全不降級。七積木非七套APP，五引擎皆P0。
- Founder 要求所有當前設計文件、SSOT及圖統一，直接交Codex完成可操作產品Alpha。只讓Founder測產品，不要求操作研究Lab、JSON或逐引擎測試。隔離Alpha交付與真人UAT分開，未測不能宣稱MVP PASS。
- 新版SSOT與四圖、A01–A15、07 Codex實作任務鎖定；舊設計標歷史、舊實測保留；main/V6/B.1不動。設計批准不代表程式已完成或Codex已啟動。

## 更新規則
1. 本檔為設計討論紀錄；不是正式 SSOT 或開發命令。
2. 每題標記 OPEN / APPROVED / REJECTED，保留問題與最終決策。
3. Founder 指示開始統一更新時，再同步 Sequence、Business Flow、Data Flow、Screen Transition（實際 UI wireflow）及相關模組文字；確認所有圖一致。
4. 本記錄保留歷史；Q04-R25已批准新版四圖及Alpha工程實作。不得直接修改正式環境或已發布V6/B.1；新版實作在隔離整合分支。
