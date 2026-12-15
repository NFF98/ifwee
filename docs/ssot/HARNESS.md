# IFWEE Alpha 1.4 — 開發規則

> 2026-12-15 現行基線與實作對照。產品版本統一 Alpha 1.4；保留原始規格/證據，不改批准政策。除本段明確核對的現況與範圍外，下方仍有效的設計、安全及驗收要求繼續適用；舊部署/任務/版本敘述為歷史。非正式產品驗收。

## 現行 Alpha 1.4
現行：Alpha 1.4 Personal。A 以固定352案完整產品驗收，B 做 SSOT/實作一致性，C 整合只讀證據。Codex 只修已確認缺陷，ChatGPT/獨立驗證器負責測試及經授權部署；過去 D038 的單次例外不能重複使用。不得重建、降低門檻、偽造人審或啟用即時雲端AI。main 只經 PR/審查，不直接改。

---

## 保留原規格及歷史紀錄（原文）

# IFWEE Alpha 1.3 開發規則

> **2026-12-14 Founder 核准／本輪優先權：** [D034–D037 Personal/Business Architecture](PERSONAL_BUSINESS_ARCHITECTURE.md) 與 [唯一 Codex 本輪任務](CODEX_PERSONAL_PERFORMANCE_EXECUTION.md) 優先於下列歷史範圍與分工。Personal 30人本輪；Business 1000人未來獨立驗收。共用5 Engines/7 LEGO/1 Core；舊證據和品質門檻保留。Codex 只開發及修正已確認產品缺陷，不執行測試、環境設定、部署、推送或合併。ChatGPT/獨立驗證器負責後續驗收。


## 權威及安全
Business First、User Story First、SSOT First。Founder 決定方向、預算、範圍及正式驗收；Codex 僅實作及已確認缺陷修正；測試、部署、PR 及驗收由 ChatGPT/獨立驗證器負責。正式 main 不直接改；Alpha 1.3 隔離分支以 ON_DEMAND_COOPERATION、UNIFIED_MATHEMATICAL_CORE、ACCEPTANCE、07 工程任務為權威。原機器契約需安全遷移並保留回歸。不可重建已完成基礎設施或建立場景專用產品。
禁止平時聊天掃描、未授權資料上傳、任意 AI 程式執行、洩漏憑證、代人承諾、代付或真實扣款。只有符合 [主動喬](ON_DEMAND_COOPERATION.md) §4 授權及預算的線上語意分析可呼叫。預設 OFF；不得擅自啟用付費 API、服務、正式部署。新增 primitive 需型別、上限、權限、版本、相容性及獨立測試。不得將 AI schema 合法等同語意正確。
## 執行循環
1. 保存本機 WIP、diff、HEAD、測試報告；不 reset/clean 或覆蓋；核對基線、SSOT、US/AC 與 schema。
2. 凍結獨立 gold/Oracle、10案失敗證據、100案及 A/AC/ODC/Q 矩陣；先可失敗測試，再修通用機制，至少兩類結構走同一權威入口。
3. 執行 npm run check、lint/typecheck/build/unit/integration/RLS/Playwright；保留實際退出碼、commit、截圖/錄影/去敏感 trace；真 AI、實體手機、真人批准各自驗證。
4. 每失敗保留根因、修復與重跑，連續3次同一問題未解則標 BLOCKED 並繼續其他可解工作；不得移除測試、降低門檻或偽造完成。
5. 一份隔離實作 PR；列變更、成本、安全、遷移/回滾、未測項、證據。不得直接合併 main 或部署既有 V6/B.1/Alpha 1.2。新隔離環境需核對授權、費用及隔離；缺外部依賴列 BLOCKED。Founder 只操作完整產品。
