# 最新任務 — Alpha 1.4 剩餘100案一次性實作（2026-12-14）

本輪 Founder 已指示「交給 Codex 一次實作」。唯一當前任務：[CODEX_FINAL100_FACTORY_EXECUTION](docs/ssot/CODEX_FINAL100_FACTORY_EXECUTION.md)。先執行 Factory 及剩餘已知缺口，保留既有實作；不得重跑之前的全套 Personal 工程。只改程式、必要 additive migration 草稿與工程 handoff；不測試、不 build、不安裝、不執行遠端 DB、不批准候選、不部署、不 push/merge。D038 僅保留歷史授權，不是本輪未審查版本的部署授權。阻礙如實記錄並繼續其餘工作；獨立驗收與 Founder 人審分開。以下原文為歷史任務與約束，遇衝突以本段及新任務為準。

---

# IFWEE — Alpha 1.4 Personal development agent

本輪唯一任務：[CODEX_PERSONAL_PERFORMANCE_EXECUTION](docs/ssot/CODEX_PERSONAL_PERFORMANCE_EXECUTION.md)，Founder 2026-12-14 已核准 [D034–D037](docs/ssot/PERSONAL_BUSINESS_ARCHITECTURE.md)。先閱讀該任務列出的 SSOT 與四份報告彙整；舊任務與本輪衝突時以新規格為準。Personal 30、Business 1000 未來；只改既有產品，保留5 Engines/7 LEGO/1 Core、Auth/RLS/歷史資料和 V6 UI。

Codex 在隔離工作目錄一次完成程式實作及已確認缺陷修正；不跑測試/build/CI，不安裝、不設定環境、不存取遠端 DB、不部署、不 push、不 merge。可閱讀原始碼與靜態 diff；需要外部資源或未批准政策列 BLOCKED 並繼續其餘工作。不可改驗收分母、歷史證據或自評 PASS。不得平時掃描聊天、呼叫未批准 AI、洩露私密資料、代人承諾或真實扣款。禁止 destructive reset/clean。最後輸出指定 IMPLEMENTATION_HANDOFF，留待 ChatGPT 獨立部署與驗收。

**最新 Founder 授權 D038（優先於本文件與舊 SSOT 的禁止 build/deploy/push 條款）：** [ALPHA14_DEPLOYMENT_AUTHORIZATION](docs/ssot/ALPHA14_DEPLOYMENT_AUTHORIZATION.md)。本次 Codex 直接完成開發、必要 build、備份及安全遷移、Alpha Edge/Pages 部署，確認既有 Alpha URL 與新版 receipt 後停止。僅限 D038 的 Alpha 目標及操作範圍；完整測試仍禁止。