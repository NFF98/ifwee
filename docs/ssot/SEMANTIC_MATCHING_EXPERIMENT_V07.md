# IFWEE v0.7 — 型別化語意判斷實驗

> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。
狀態：隔離原型，Conditional GO；AC-23 未通過正式驗收。沿用 v0.6 原模型，不再訓練，62,396 bytes（不含執行環境）。此實驗不是完整的 MISP/PICARD 或神經符號程式合成。
## 修正原理
1. 分離 companionship 與 aggregate goal：有共同活動不等於共同目標，須有聚合運算語意及目標證據；個人排名/共同目標各自有否定條件。
2. 量詞與謂詞分離：所有人/每人不足以判定時間交集，必須有共同可出席/有空等謂詞。投票與全員可用兩種不同結果不可直接混用。
3. 金錢 domain：將折扣、預算、歷史支出拆成計分基準；對應明確基準與比較語意，避免僅用「省錢」觸發；多基準/缺基準澄清。
4. 將模型候選集合與可證明的有限 grammar 結合：明確且唯一的 typed signature 可補足分類模型漏候選。模型自身信心不得把缺少證據的需求提升到 MATCH；此變更可能破壞原共形 coverage，不能宣稱統計保證。MATCH 只是待確認草稿，永不自動承諾。
5. 保留 scope、否定 atom、衝突、slot warning；本輪仍是人工編寫的有限正則文法，並非真正通用語意 AST/完整自然語言理解。舊「元」候選沿用原測試語意並加 currency_needs_confirmation，不代表已確認日圓。
## 凍結後首輪實驗
相同模型和同一測試集比較。先寫 semantic.py，後編寫100個新句子（66支持、34澄清/不支援/非行動），凍結兩份源碼 hash 後首跑；未修改本次測試或修補首輪失敗。100條正規化後互不重複，與原60測試及所有生成訓練/校準句精確交集0；仍同一實驗作者、同類語意範疇、非獨立真人盲測，不排除編寫偏差。未傳入期望標籤。測試為匹配/slot 判斷而非正式 Runtime 執行。
| 指標 | v0.6 | v0.7 |
|---|---:|---:|
| 原60處理正確 | 49/60 | 60/60 |
| 原44支援正確 | 33/44 | 44/44 |
| 原12 slot | 11/12 | 12/12 |
| 新100整體正確 | 38/100 | 94/100 |
| 新66支援正確 | 23/66 (34.85%) | 62/66 (93.94%) |
| 新直接 MATCH precision | 23/38 (60.53%) | 62/66 (93.94%) |
| 新錯誤 MATCH | 15 | 4 |
| 新34非支援/歧義/非行動中的 MATCH | 9/34 | 2/34 |
| 新16明確 slot 案例正確 | 6/16 | 15/16 |
| 新100 CPU p95（實驗機） | 0.407ms | 0.442ms |
原11個失敗均修正；新模型 bytes 不變，grammar 另有程式開銷，未測 PWA 或手機效能。新4個 MATCH 不在 v0.6 模型候選集內；這是 grammar override 數量，不等同四個均正確。
## 新6個反例（完整保留）
- #3 不訂共同目標，這月跑步比誰累積公里最多：rank→mixed（未辨識「不訂」）
- #16 團隊健走累計到180km，並且比較個人里程：mixed→rank（團隊聚合語意漏辨識）
- #46 每週預算扣掉花費，剩餘金額最多的人贏：budget→CLARIFY（隱式競賽目標未辨識）
- #51 以前的消費作為基準，看誰減少最多支出：baseline→CLARIFY（隱式競賽目標未辨識）
- #72 大家都能來的時間和最多票的日期都想當最後決定：CLARIFY→availability（未辨識隱式投票＋規則衝突）
- #74 上次預算跟這次預算要比，還是買東西省多少？：CLARIFY→budget（未辨識不同解釋和問句）
兩個歧義錯誤 MATCH 及兩個支援需求錯誤 MATCH 不可接受。新支援正確率達提議90%但 precision 93.94% 未達95%；正式 AC-23、真人盲測、未授權/重大錯誤 gate、真 Runtime/A2UI/雙帳號、UI 美學皆未通過驗收。不能因原60全對宣布產品成功。
## 下一輪
先改為 clause-level predicate/argument/polarity 表示與多候選集合，明示合取、析取、否定、作用域和未知語意。遇到不同解釋，使用差異見證的澄清題，非直接 MATCH。以新的獨立測試驗證（本輪100已成回歸集）；優先消除錯誤匹配，不用針對同一句的關鍵字補丁聲稱泛化。實際人類確認與內容語意仍需驗證。
## 原始證據
對話交付 IFWEE_Proof_v07.zip，含 semantic.py、evaluate.py、evaluation.json（全320筆預測）、freeze.sha256、README、舊模型/結果。未將原始 zip 或模型放入 repo。SHA-256:
- semantic.py bbc4074fd38497d5276f27534b603f707274573868b63d803f8ebf8234757e78
- model.joblib 1d7c9a4f4884364f7945d31aaaaddd9707847b30900f160263e5a586ccba3963
- evaluation.json 6b061c2d33df92cc3c14f653d610c141b4457342af40da56bda797a1a5348325
- zip f706de83bab582585301901de728b7ef2f207af68b8124684528cb26bf8f3f00
重現：解壓信任附件，Python/numpy/joblib/scikit-learn 1.8.0，sha256sum -c freeze.sha256 後 python evaluate.py。重跑覆寫結果且延遲變動，先保留首輪原始數據。不載入未知 joblib。無正式 APP/SQL/部署/付費變更。


## v0.8 決策（取代本文件「下一輪」的優先級）
保留全部歷史結果。L1 語意研究停止作為 P0 主線；AI_FACTORY 已有 L3 Batch AI 生成，核心工程按 ENGINEERING_EXECUTION.md 執行。
