# Card Factory v0.3 — 確認回合與語意視覺（工程候選）

> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。
沿用 ENGINEERING_EXECUTION / ADAPTIVE_FUNCTION_ENGINE / EXPERIENCE_QUALITY_GATE。US-08/09/10、AC-21/22/23 部分實作。沒有新增場景卡、即時雲端 AI、SQL 或自動發布。
- beginProduction/answerProduction/previewProduction：可信宿主的 revision-bound session；候選上限不同時以具體數值的可接受性做 minimax 分割，答覆只接受當前問題與選項，不能替代語意重新審查；缺目標/截止可直接回答，無需再次 AI；規則集合/記憶失效或 actor/group 不一致使 challenge 過期。問答後仍須發起人本次確認。原子 CAS、session 持久化及身分驗證為正式 host 的必要責任，本地 hash 不是簽章或 Auth。Preview hash 增加實際摘要及 provenance，防止摘要與規格不一致；無自動加入。群組記憶僅限明確批准的同 scope 本次目標，截止永遠新確認。候選槽不得與保留 question ID 碰撞。
- ProductionQuestionView 是通用問題元件，數值、截止、選擇都由當前契約驅動；隔離瀏覽器入口直接接同一 factory/runtime，不是正式聊天入口。語意未知必須回批次審查。
- Layout compiler：固定資料與角色下以結構代理評分選布局，不隨數值/排名筆數重排主區塊；inline 超過4筆時顯示前3及本人，其餘可展開；expanded 完整。所有排名列必須可達，不能隱藏必要操作。匿名 component token 以 instance 與 member 產生，檢查碰撞，非匿名化/隱私保證，真正顯示名由可信 host 後續供給。Native progress 元件只接受已驗證投影編譯出的 host visual metadata，非 AI 傳入或私有 A2UI 擴充；wire 保持官方 v0.9.1，超標保留文字真值、bar 封頂。分數只用結構代理，不是 Apple 級、美學或正式 AC-21 評分。未做真人盲測、真實讀屏、所有可達狀態及真正手機。
- 30 組首次／重用目標 slot + 本次截止合成配對，預期首次60問、重用30問，仍保留本次發起人確認；此為固定能力的工程檢查，不能宣稱真人 AC-22 達標。另測問題 stale、錯誤選擇、跨 actor、記憶失效、摘要篡改、12人排名與穩定身份、手機實際問答→建立→加入→記錄。正式 CI 以實際 run 為準。
- 重要阻礙：仍未接正式 Auth、Registry/Memory/Session 持久化及 chat host。新規格仍需人工批准；只有數值圖子集，時間交集/費用條件仍需擴充通用原語。不得宣稱95%產品成熟度或 AC-18/20–23 PASS。
