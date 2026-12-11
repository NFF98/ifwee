# IFWEE 功能 DSL V0.3

> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

模板不是程式碼，而是有限的事件與積木組合。機器契約：schemas/function-template.schema.json；命令及結果另有 schema。資料類型、數量及事件順序受限制；語意檢查（事件群完整、UI 事件存在、metric key 唯一、條件上下限、資源限制）須在發布與執行時一併進行，單靠 JSON Schema 不足以保證安全。

模板包含 schemaVersion、runtimeVersion、templateKey、version、title、config、program、ui。config 的 metrics 以 key / label / maxValue / weight 定義數值，displayDivisor 與 displayUnit 定義呈現；條件活動用 totalCost / minParticipants / maxParticipants。每個事件只能使用固定安全序列，例如 submit_entry → append_metric → sum_weighted → rank，save_my_condition → save_condition → solve → invalidate_if_changed。host Role/Permission 不交給模型。禁止 eval、任意 URL、SQL、遠端元件與自由公式。配置只在 schema 容許範圍內由權威 handler 改動；已發布模板不可覆寫。
UI 是 IFWEE 內部安全語意（title/status/button/metric_form/condition_form/ranking/solution），非 A2UI wire schema；Adapter 轉成固定版本的 A2UI 訊息，所有按鈕映射到允許事件。只從安全投影取值；不從任意路徑讀私人狀態。
A、B 在 fixtures/templates/；C 在 fixtures/requests/，等待真實 AI 生成。支援運動分鐘與日圓數值是同一 metric 積木，不依模板名稱分支。
MVP 64 KiB、深度 16、12 人、1000 筆/人、運算節點及枚舉限制依 Runtime；整數運算限定 safe integer。未知事件、原語或版本一律拒絕，不能偷偷降級。新增原語必須走 PR、CI 和獨立測試。
Sprint 0 只驗證契約及參考計算；真正的 DSL interpreter、A2UI adapter、權限、持久化及多人同步仍需 Sprint 1。

## 目標 vNext（尚未實作，待審核）
現有 schema 只接受兩類 config 及固定 program；不等於通用圖。DYNAMIC_GENERATION_ENGINE.md 定義目標 FunctionSpec、InteractionSpec、型別化無環圖、事件 policyRef、資料投影。正式 schema 另開 PR，保持 0.1 相容；不得直接讓 AI 送新 graph 給現有 Runtime。
