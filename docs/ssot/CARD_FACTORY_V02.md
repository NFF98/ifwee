# IFWEE Alpha 1.4 — Card Factory v0.2 相容契約

> 2026-12-15 現行基線與實作對照；見 [產品基線與優先權](ALPHA_PRODUCT_BASELINE.md)。本段更新現況/範圍，不改已批准的規格、數學、安全或驗收門檻。舊版本、舊任務與部署記錄為歷史；原文保留。

## 現行 Alpha 1.4
此處v0.2是元件規格版本，非APP版本。現行已接 graph-host/私有registry/session/graph batch；候選審查和真正授權發布分離。保留最早corpus及錯誤證據，不能將歷史工程候選或單一數值域測試算作完整產品95%。

---

## 保留原規格及歷史紀錄（原文）

# Card Factory v0.2 — 第一條有品質閘門的生產線（工程候選）

> Alpha 1.3：本文件為既有元件、Runtime 或型別相容契約；產品政策以 [主動喬](ON_DEMAND_COOPERATION.md)、數學與互動決策以 [統一核心](UNIFIED_MATHEMATICAL_CORE.md) 為準。保留已通過能力及安全界線，依實測遷移，不重建。
本文件落實 ENGINEERING_EXECUTION、EXPERIENCE_COMPILER、ADAPTIVE_FUNCTION_ENGINE、EXPERIENCE_QUALITY_GATE。不是新技術方向。US-08/09/10、AC-18/20/21/22/23 部分工程證據；正式 AC 未完成。禁止單卡特製程式。AI_FACTORY 既定低成本批次方向不改。
## 可執行入口及交付
packages/batch-factory/card-factory.ts：reviewCandidate（JSON DSL + graph 語意與獨立測試；needs_review，不發布）→ loadApprovedRegistry（可信宿主供給已授權 reviewer 的 hash-bound records）→ planProduction（既有功能精確 metricKey/unit/output set/禁止結果/slot 匹配，候選兩路 RRF；多解不自選；未知送批次）→ prepareInstance（具來源的 slots + 新 deadline，hash 綁 actor/group/spec/slots/deadline，needs_instance_review）→ createApprovedInstance（可信宿主供給發起人本次確認，無自動 join）→ graph runtime → compileExperience（2 個以上有限布局候選、語意與事件閘門、官方 A2UI v0.9.1）→ graphCommandFromAction（權威宿主 meta；拒絕 actor/任意事件）。
schemas/batch-intent.schema.json、graph-candidate.schema.json；TS runtime 語意驗證及獨立 Python Draft202012。既有 scripts/validate-batch-schema.py、validate-batch.mjs 支援0.2 graph envelope，也保留0.1與--savings相容。實際模型輸出可由既有人工批次 ChatGPT 供應；無即時模型呼叫。
## 生產能力與邊界
- RRF 為有限候選排序，不是語意機率。前提：批次 AI 或人已產出 typed intent、metricKey 是已確認的語意識別；不自行實作通用 NLP。歧義、互斥、找不到合法候選→clarify/needs_batch，不假設全需求皆支援。
- CBR：記憶限已批准規格 hash、同群組及 slot/有效期、opt-in，個人僅本人，群組須可信宿主 groupApprovers。新截止時間永遠確認；無私人聊天入庫。初版僅一個數值目標 slot，無一般選項、外部事實或任意程式；已確認規則 title/label 不任意改。知識 registry 為純函數內記憶體載入/驗證；持久 DB、RLS、跨群分享及撤銷程序待實作；所有 approval/memory/context 均須可信宿主供給。不得將公開客戶端自行組出的 approval 當授權證明。
- 有限 minimax partition：挑最小 worst-case 剩餘版本空間（含成本）；不是效用校準或完整 Socrates/VOI。展示差異規則名稱、單筆界限、目標範圍。待補重大資料不猜；明示本人審查，後續需取得實際規則選擇的 host/UI。
- Layout：受限 task-first/results-first，若兩個等類數值且有效寬度足夠可 Pair（初版唯一語意限制下未觸發）；依任務閱讀深度代理分數選擇；同一 semantic renderer，不是場景專用卡。inline/expanded 目前保留所有必要結果，尚未有真正詳情層級。Progress 採文字分子/分母/達標狀態，ranking 採排序文字，尚無專用進度/圖表視覺元件。UI proxy 分數不等同 EXPERIENCE_QUALITY_GATE 85 分或 Apple 級品質。實際 A2UI adapter graph profile 隔離 legacy paths/events；瀏覽器真 DOM 測試入口不在 production bundle。
- Quality：graph oracle 獨立總數/排名/目標、重放、actor/版本、界限；UI 先查 projection 語意、合法事件、可達結果、元件數、嚴格 renderer parser。正式發布仍須完整真實權限、獨立真人盲測、安全與可及性實機。已發現需完成的項目：受控候選選擇/詢問 UI、slot dependency invalidation、群組 membership policy、真實顯示名穩定 identity、完整 runtime host/DB registry。當前只有 graph numeric subset，不支援通用活動條件或外部資料。
## 凍結測試
source faf6bd7（factory core 已提交），100條新合成案例於 a9ec43d 提交，含70 ready、15 clarify、15 needs_batch；10 個合成 batch candidate 覆蓋七種結果組合，預期值另欄但同一作者。僅 typed intent 後的生產線測試，不是自動自然語言理解、獨立真人語料或真實使用者批准。測試資料及期望固定，任何修復記錄；不因個別需求改 core。scripts/evaluate-card-factory.mjs 執行候選審查、registry、兩人加入/申報、權威結果、數種 viewport 計畫、A2UI 解析、截止。不算拒絕為成功生成。GitHub CI 保存原始逐案報告。真人 AC-20/21/22/23 不得標 PASS。
首輪 faf6bd7 CI 47767368546：16 契約、94 單元、lint/typecheck/build、legacy Batch、SQL 通過；E2E 失敗一項（測試器誤呼 locator.toBeDisabled，應用 expect），修正測試語法保留原期望。後續以各 commit CI 為準。

## 凍結 corpus 首次失敗與修復紀律
CI 47767834332 在 graph validator 拒絕 books_read 的未使用 target slot；原始候選/100輸入保留不改。此前報告因 evaluator 未捕捉 candidate rejection 為空，不能稱100已跑完。修復 evaluator 捕捉/列出拒絕，原始 corpus 再跑（仍預期 FAIL）；另存 corrected 檔，僅針對原始需求沒有 progress 的 books_read 移除測試生成器誤填的 target 與不適用 progress oracle，原始文本/結果集合/排名/加總/預期分類不改。這是 fixture 修正而非新盲測；factory core 自 faf6bd7 未改。加入人工 ChatGPT batch 合成新候選及三人運算測試，仍沒有真人授權，不稱 AC-18 PASS。
