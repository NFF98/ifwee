# IFWEE Alpha 1.4 — AI 與 verified Factory

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
現行 Alpha 1.4 不啟用線上AI；選定訊息本地草稿，舊Gemini備援僅歷史未啟用設計。Batch factory依 stage→獨立attest→授權人approve→immutable registry→revoke/evidence；graph/typed/discovery保留scope與hash。card-factory是有界數值圖、operator-cegis是有界reservation，非通用AI證明。真批次AI、人審、TC041/043–049及Q05仍需證據，禁止偽造。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 — AI Trigger & Verified Learning Factory

## 兩個分離用途
線上：僅使用者主動喬、選定資料及明示授權後才呼叫 Gemini（DeepSeek/OpenAI 可選備援，另需授權及預算）。伺服器非同步 worker 產生 typed Semantic IR 草稿；不監控聊天、不求解、不代人確認或付款。具體授權、撤回、版本、預算、資料最小化、保留期限及停止規則以 [ON_DEMAND_COOPERATION](ON_DEMAND_COOPERATION.md) §4 為準。API 預設 OFF，沒有正式付費核准不執行付費請求；未核對供應商資料政策不傳私人對話。手動與既有功能在 AI 停機時仍可用。
批次：E05 工廠僅接受自願、去識別、通用功能/探索需求；不自行訓練模型。依 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) §8 的 CEGIS：生成 typed DSL 候選 → 型別/權限/語意/數學 oracle 反例 → 修正 → 凍結未見測試 → 人審 → immutable 版本發布。候選必須具可執行 primitive、discovery/interaction spec、有限域、成本界、驗證證據。新原語由開發者 PR/CI，不可讓模型自增權限或執行任意程式。
## 現有工廠保留
重用 generation request、schemas/function-template.schema.json、獨立 Python schema 與 TS validator、graph_batch_jobs、typed factory、管理員 review/publish、content hash/來源/測試報告與群組授權。批次既有人工入口可用；reviewed 候選由可信 host 發布，客戶端不可直接寫私有表或偽造批准。保留固定版本、撤銷、回滾、原先跨群重用回歸。實際已建表及函數以 schema/migrations 為準，不把邏輯型別冒充資料庫已部署。
## 知識及成本
AI 理解一次，數學驗證一次，全球重用無數次（只重用已批准通用規則；私人資料不重用）。線上語意與批次各設獨立預算、token/費用、失敗及時間紀錄，不留秘密原文。普通聊天及非AI求解零模型呼叫。禁止自動充值，超額 fail closed。A13/A19、ODC-12、Q05 必須有真 AI 生成/人審/跨群重用及反例證據，mock 或手寫 fixture 不算通過。
