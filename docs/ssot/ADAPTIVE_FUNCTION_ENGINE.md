# Adaptive Function & Intelligent Confirmation v0.5 — P0 設計提案

## Alpha 1.2 E01/E02/E03（P0）
[Active Cooperation Discovery §§2–5](ACTIVE_COOPERATION_DISCOVERY.md) 是新版語意與探索權威。IDEA 經 verified compositional semantic compiler 匹配已批准規格；Conditional Promise 以本人原句或系統候選＋可編輯開放輸入為主，保留需求／供給／雙向及未知。Hybrid Adaptive Input 按已知狀態選擇自由表達、摘要確認、反事實選項或不問。從 Gap 反向生成假設 repair 與合法詢問，不要求全員先填 slots；無先驗時 opt-in open discovery／公平輪替，不能猜誰擁有資源。E03 依有限 robust policy 動態詢問及停止，而不是多加表單。型別化驗證不能替代獨立人類語意盲測。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。
狀態：Founder 同意深化共用規則＋客製內容方向；本次設計、獨立決策探針，不是正式功能。現有 APP 仍兩類固定 program。Apple 級設計需同時滿足「看起來好、做得對、少問又不亂猜」。目標不是記住所有聊天，而是把已確認的知識變成可重用、可追溯、可撤銷的規格。
## 1. 四層契約：全球共用，不全球共享資料
| 層 | 儲存 | 誰確認 |
|---|---|---|
| Core capability | 版本化 primitive/component、型別、權限策略、資源上限 | 開發者＋獨立測試，不能由 AI 或使用者升權 |
| Reusable function | 無群組/個人資料的不可變 FunctionSpec、InteractionSpec、可客製 slot schema、語意/驗證案例 | 新規則由 AI 提案、獨立驗證＋授權人審；已批准版本重用不需 Founder 再逐卡審 |
| Group context | 群組核准的活動偏好/慣例、用途、有效期限及權限 | 有權群組成員按群組政策確認；發起人只能提議本次規則，不代表全員 |
| Person context | 本人主動同意保存的偏好及條件、可撤銷 | 本人；絕不跨人、預填同意或公開原值 |
每個實例 immutable spec hash + 本次已確認參數；執行用權威狀態。私密值不放公開模板、公開 hash 或日誌；不從別群組慣例補欄位。相同函數規則在不同群組有不同參數、內容與選項；不是複製同一 UI。
## 2. Adaptive Function Engine：先匹配「語意和可執行性」
每個 FunctionSpec 附 typed SlotContract：id/semanticId/version/unit/type/range/options、requiredWhen、purpose、scope、whoCanPropose/approve、impact、freshnessPolicy、allowedSource、defaultPolicy、dependencies、confirmationPolicy。選項來源僅為已批准枚舉、明確使用者輸入、該群組授權名單、已註冊計算輸出；不由模型捏造真實地點、費用或可用時間。
由 IntentSpec 建立 goal/constraints/required capabilities/expected outcome；先以語意鍵、輸入輸出型別、單位、事件及必要規則匹配既有版本。所有必要需求須可表達；無匹配時不硬套、列缺少的能力或本人同意的批次候選。高詞彙相似不是同義（省錢折扣 vs 減少支出，運動分鐘 vs 距離）。相同可客製 slot 改值走實例驗證，不需 Founder；改算法、權限、事件或未受允許的 slot 必須新規格版本＋獨立驗證/人工批准。AI 可以提議，不批准。全部走 Experience Compiler 的語意/操作/布局品質閘。
## 3. Context Memory Engine：記住「經本人批准的可重用知識」
MemoryRecord: recordId、semanticId/version、scope(person/group)、owner/group、purpose、typed value、source(reference private)、confirmedBy/at、consent scope、expiresAt、status(active/revoked/superseded)、revision。伺服器授權過濾後才提供本地 resolver；不得以 UI filter 作安全邊界。記憶不是承諾。地點偏好可建議，實際預訂/營業/價格/可用時間需本次證據；個人同意每次本人執行。相同字串不同用途不共用（活動總費用 vs 個人預算）；過期、撤銷、版本不相容、角色異動、跨群組一律排除。衝突同等來源不按最近或模型信心擅定。
保留／修正：每次建立後可另行選「只這次」(預設)、「記住我的偏好」或有權者「提議群組慣例」。群組批准策略待實作；先不允許自動寫共享習慣。使用者可查看來源、修正、撤銷與刪除記憶；已建立且需留存的歷史依政策隔離，刪除不暗改進行中的活動。無明確授權不因重複行為、沉默、完成率推測永久偏好。初版不訓練個人模型，不自動保存聊天或個資；本地快取登出清除。
## 4. Intelligent Confirmation Engine：不是信心百分比，而是「證據 × 影響」
每個 slot 出具 FieldDecision: state(proposed/needs_clarification/hidden/blocked/omitted)、value(僅可見且可提議時)、provenance、reasonCode、impact、freshness、approvalRequired、dependency list。初版決策順序：
1. 驗證當前身份/群組、用途、版本與讀寫權限；他人私密欄位不可見，不以缺值提示泄漏；成員退出或權限撤銷阻擋。
2. 本次有權者明確提供值：型別與約束驗證，矛盾/無效先問，不用舊資料掩蓋；只作待確認草稿。
3. 個人參加承諾、付款/不可逆或會對本人產生義務：歷史與預設不能批准，本人當次明確操作。MVP 不做付款/外部預約。
4. 本次易變事實（日期、實際價格/場地可用性等）：過往僅作提示，不作目前事實；缺新證據必問或標未確認。不能暗自從歷史日期加七天當有效預訂。
5. 合法、同用途、同語意版本且尚有效的已批准記憶：可預填建議，明示沿用，仍可改；矛盾先問。
6. 全球已驗證規則允許的低影響預設：可提議（例排序方向在規則明定時），展示可改；不默認金錢、義務、結束條件或評分含義。
7. 未知必需欄位→待確認；非必要→不顯示。AI inference 只作選擇候選、不能作已確認值。
建議生成的實際內容、必需選項、計算影響全部可在預覽查看。群組發起人確認本次規格/內容，不替任何個人批准。規格驗證證明程式行為，不能證明需求原意或現實事實。來源錯誤時由人修改，不讓模型自評取代。
## 5. WOW：把詢問集中在「會改變結果」的差異
依 typed dependency graph 過濾阻塞欄位；優先問會改變結果/權利/成本的欄位，關聯問題合併成一個可編輯區塊，低影響預設只列於摘要。不要為了追求一鍵而隱藏矛盾。重要資料同屏預覽：本次明確提供、沿用的群組習慣、待確認。使用者可查看完整規則、來源及選項；有實際計算時顯示至少一個可核對例子。修改規則後自動列受影響欄位和前後結果，重新驗證；未受影響的草稿不清空。
例：首次「週末打羽球」先問日期/費用/地點及規則必要值，不代填；發起人批准可記住場地偏好及群組習慣。下次「照舊」只預填合法慣例，實際日期與價格仍待本次確認。若改為「本次8000円」優先本次輸入，直接以同一規則重算費用；若參加人數改變或費用造成新義務，受影響的本人確認失效，不暗中替他人接受。每人預算仍私密。競賽「照舊但游泳2倍」可在已允許的係數 slot 範圍內形成新的實例規格，舊競賽不改；若改成團隊排名且舊能力沒有，就拒絕或送批次生成。未建立此能力前不得宣稱正式 APP 支援。
## 6. 三類批准：可擴展而非每張卡由 Founder 批准
A. Capability/新 reusable spec：開發者或授權審查者批准 immutable hash（MVP Founder 承擔此角色；今後可分權但不取消安全驗證），跨群組公開分享需獨立同意與去個資審核。
B. Instance：發起人審查本次完整 draft、規則、選項、結果例子及分享範圍；可客製化的已批准 slot 通過 validator 即可使用，不再要求 Founder 審個別內容。對重大共同規則依宿主政策取得所需同意。
C. Commitment：各人只批准自己的條件、加入、個人紀錄及承諾。確認綁定 specVersion、canonical instance config、proposalRevision、actor、scope、權威資料 revision；伺服器驗證並原子提交。規則/實際義務改變時，按經驗證 dependency graph 失效相關批准；無法判斷影響時保守要求重新確認，不能只比較文案。UI 不是權限來源。
## 7. MOAT feedback loop：以有用證據而非資料量衡量
修正→本人確認→實際運作→自願保存適用 scope→下次合法沿用。匿名化的可重用規則另行提出，不直接以群組/個人記憶訓練或分享。全球 library 的證據只包括經同意的規格版本、驗證案例、完成/重用的最小事件；不公開 raw chat、ID、私密條件或小群體可識別聚合。先證明同一群組重用有價值，再評估跨群組網絡效應（非既定護城河）。監測 first-use vs repeat 必問欄位數、實際修改率、誤沿用率、任務成功率、完成耗時、審核人時/每新規格、跨群組重用、撤銷/隱私事件；不能以「少問」單獨最佳化。
## 8. AC-22（新增提案，未產品驗收）
- 相同 immutable 規格、兩群不同合法參數/選項；不改 core、不部署、不混資料；修正後只影響授權範圍。
- 至少30組獨立首次/重用配對：同需求比較必問欄位、實際修改、正確完成；建議重用中位必問欄位減少≥50%，所有重大錯誤/未經確認義務/跨群洩漏=0，功能結果正確率另報。不得靠省略必填欄位或假裝未支援需求達成。
- 反例：矛盾、過期、語意版本、跨群、跨人、未批准、撤銷、非法輸入、缺新事實、修改影響、並行確認/重放；真實 Auth/RLS 與雙帳號、盲測需另驗證。
- 本次獨立決策 probe：design-lab/adaptive-confirmation.mjs，30 欄位案例＋3 流程 PASS（合成資料與預先給定授權、slot、來源；同一函數生成）。首次3個必要缺項、重用1個、新事實填完只可進入人工預覽，從不 autoCommit。這不是自然語言解析、機器 schema、真實權限、完整依賴圖、持久記憶、確認 hash、風險規則驗收或產品成效；未測 AC-22。正式優先 P1：slot/memory/confirmation schema、auth policy 與獨立 validator、依賴失效測試，再接 Experience Compiler。維持零即時雲端 AI，無 DB/APP/付費變更。


## v0.4 工程候選：明確重用與只改本次
graph_memory_list 只回傳可信 SQL context 過濾後的有效偏好及可撤銷旗標，不回傳 owner/approver。graph_get memoryOptions 從權威已操作 instance 和當前授權產生；前端不得自造記憶值。MemoryConsentView 預設不保存，選 personal/group、30/90天，再明確同意；変更期限重置 consent。撤銷透過既有授權 RPC。graph_revise_slot 僅 ready preview、revision+challenge hash+合法 slot，重新計算 plan 及 preview hash；只覆寫本次，舊 hash 不可建立功能、原偏好不變。仍需真人明確最終確認；無新 schema 或付費服務。SQL/HTTP 合成 Auth 測試及元件瀏覽器測試分別驗證，不冒充真人 AC-22。
