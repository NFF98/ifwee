# IFWEE AI 工廠 V0.2

> 新版 AI Trigger Policy 以 [主動喬 SSOT](ON_DEMAND_COOPERATION.md) §4 為準：平時聊天零分析；明示授權的選定會話採 Online AI First（Gemini 主力；DeepSeek/OpenAI 可選備援）。API 預設關閉，預算、資料同意及供應商條款先核對；無授權/無預算不呼叫。批次工廠及既有確定性執行維持。下方零即時 AI 絕對禁令及背景辨識屬舊政策。


## Alpha 1.2 AI / Non-AI（P0）
依 [Active Cooperation Discovery §§2,4,7](ACTIVE_COOPERATION_DISCOVERY.md)，Founder 強 AI 僅離線批次生成／修訂 Semantic Rules、FunctionSpec、DiscoveryRules、InteractionSpec、反例與測試；不自行訓練模型，不增加付費 API。真人語意盲測、數學 Oracle、隱私安全及批准後才發布。正式產品全部日常聊天、有限語意解析、動態選項、Gap、問誰／什麼／何時／停止、求解、UI、承諾及履行為 deterministic Non-AI。AI 停機仍可使用已批准功能；未知需求只 abstain／本人選擇批次，無 online fallback。AI 理解一次，數學驗證一次，全球重用無數次。A19/A13 實際批次跨群證據待驗。

---


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> E05為P0；七LEGO與統一核心契約為批次規格輸入，獨立驗證與真人批准才可重用，零即時雲端AI。

## 兩條完全分開的流程
即時：真人聊天 → 本地有限規則 → 建議既有功能 → 使用者點選 → 確定性執行。
批次：本人主動提出功能需求 → 確認送出的內容 → 佇列 → 生成 JSON DSL 與 A2UI 規格及測試 → 驗證 → Founder/授權審查者批准 → 發布新版本。

## 本地辨識
第一版只辨識高信心的活動、人數、費用、條件詞及競賽/計分詞；有限最近上下文（建議上限 5 則，由實作測試確認），不阻塞傳訊。否定、引用、玩笑、已存在卡片、資訊不足時不自動觸發；提供手動入口。使用者關閉建議後尊重選擇。不要把建議誤當理解所有語言。初期繁中及日文關鍵句，其他語言保留手動操作；準確率見 ACCEPTANCE。

## 批次工廠
狀態 queued / running / rejected / needs_review / published / failed。
先查功能庫有無可用版本；只生成允許欄位、元件及規則，使用 SOCIAL_FUNCTION_PRIMITIVES 已實作且版本相容的原語，不允許新增任意程式或權限。AI 生成的測試不是唯一品質證據，須另有獨立維護的固定測試及安全案例。以 schema、邊界測試、費用守恆、授權測試及回歸測試為閘門。無法表達的需求標為不支援，不偽造功能。允許手動提供規格，無模型時仍可建立已支援模板。
模型、供應商未定：優先使用 Founder 可控本地或批次服務，雲端僅在本人同意、預算允許時。MVP 可由 Founder 手動執行批次工作，再逐步自動化；真正 AI 生成至少需有一筆經驗證輸出，否則標未完成。
不得自動上傳私人聊天或使用其訓練；只送出使用者確認的需求文字與公開 schema，移除個資、群組 ID 及不必要內容。日誌不留原始聊天。
## 成本
即時雲端 AI 呼叫與 Token 為 0；批次每月上限 10 美元（目標，預先核算及硬停），記錄每次請求 Token/費用或本地執行時間。超額、模型失敗或供應商停機停止批次，不停止 APP。未獲准不得開付費服務。

## 三層成本策略
L1：本地規則及小型功能索引；L2：本地輕量語意搜尋/分類是後續候選，MVP 不下載模型、未驗證前不得依賴；L3：新需求經本人送出才進批次 AI。既有模板直接開啟，無雲端推論。低信心不打擾，手動搜尋與需求入口始終存在。
批次可修改模板規則、A2UI 與本地辨識建議，不可自動擴張宿主權限或安裝新原語。新增 primitive 必須由開發者改 Runtime、通過 PR/CI 後才開放 AI 使用。

## Sprint 0 批次契約
輸入：generation request（已同意、去個資、文字 ≤2000 字元、允許的 DSL 及 catalog 版本）；輸出：單一 Function Template JSON，先經 schemas/function-template.schema.json 及獨立語意、安全檢查；AI 不能自行設定發布狀態或角色權限。錯誤時保留去個資摘要並標 failed/rejected，不自動重試至超額。fixtures/requests/function-c.json 是待生成需求，不是 AI 輸出。MVP 手動批次由 Founder 執行即可；供應商/憑證仍未確認，不接即時路徑。

## MVP 人工批次實作（候選）
先由 Founder 確認去個資需求；使用既有 ChatGPT 手動生成純 JSON，不配置新模型 API；原始輸出保留 SHA-256。執行 python scripts/validate-batch-schema.py candidate.json（獨立 Draft202012、重複 key 拒絕）及 node --experimental-strip-types scripts/validate-batch.mjs candidate.json --savings（只限省錢測試；其他 metric 省略 flag）。Runtime/adapter/surface 實際執行固定授權、計分、排名、重放與期限測試，輸出 needs_review。人工檢查規格/私密內容；報告加入 independentSchema=PASS（僅實際 Python PASS 才可記錄）。Founder 明確批准同一候選與指定群組後，資料庫管理員透過 private publish_reviewed_metric 原子發布；service_role 和客戶端不得呼叫。這是離線/人工 MVP，不含 app 自動佇列、模型 API、任意活動模板、版本 fork 或直接自助發布。人工審核無法由程式自動宣稱，禁止把測試 fixture 當 AI 輸出。


## vNext 生成目標（待審核）
AI 產出經本人確認的 IntentSpec 對應 FunctionSpec + InteractionSpec，不產生任意 CSS、可執行程式或權限。僅可使用發布 registry 的 primitive/component，未知能力回 unsupported_capability；先獨立驗證後人工批准。遵循 DYNAMIC_GENERATION_ENGINE.md，不將舊 metric-only 工廠當通用生成。


## Graph factory 人工批次候選（取代未合併 PR13 的舊 queue）
聊天原文僅在本地匹配已審查 catalog 標籤（詞彙檢索，非語意證明），不自動送出。本人選擇既有規格後伺服器依 immutable hash 開啟同一確認工廠；本次值/截止仍確認。群組 owner 可自行寫去識別功能規則及 consent，服務端私有 graph_batch_jobs，3/day、20 lifetime。管理員 claim 後在既有 ChatGPT 人工生成 candidate；獨立 Python schema + TS reviewCandidate，report 綁原始候選及 request SHA256，管理員 review/publish；同一 hash 經另一群組 owner 送審及人工批准可新授權，不複製 instance、memory 或私人資料。不使用即時模型 API、不自動執行/發布。正式 UI GraphFactoryChat 接用既有 runtime-api、同一 graph runtime、同一 compiler。舊 Edge 未提供 graph API 時不啟用新入口，原聊天室仍運作。尚待 CI、live migration、Edge/真機 UAT；不稱正式 AC PASS。

型別化 DAG 的獨立結構驗證與人工送審指令見 [型別化 Factory 整合](TYPED_FACTORY.md)。這個離線入口產出待審報告，正式 Registry 授權與群組實例接線仍待驗證。
