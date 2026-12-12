# IFWEE 開發規則 V0.2

> 2026-12-12 硬性閘門更新：以 [主動喬 SSOT](ON_DEMAND_COOPERATION.md) §4 為唯一線上 AI 例外；僅明示選取、授權、服務端預算閘門成立的合作分析允許呼叫，平時聊天一律禁止掃描/推論。未核准付費、未授權資料、未確認承諾/付款仍 NO GO。


> **V1.5 Alpha 架構（Founder 已批准，待實作）：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 以 [ALPHA_PRODUCT_BASELINE](ALPHA_PRODUCT_BASELINE.md)、[UNIFIED_MATHEMATICAL_CORE](UNIFIED_MATHEMATICAL_CORE.md)、[四圖及工程驗收](../design/cooperation-mvp/README.md) 為當前產品／架構／開發範圍；以下舊版內容保留作相容契約、回歸或歷史證據。新版取代舊產品範圍及排程，不降低權限、隱私、正確性與安全要求。12人等既有程式上限須實測遷移，不是現行產品上限。

> Codex在單次整合任務內完成實作、測試、證據、隔離Alpha網址，無需每階段Founder批准；仍遵守權限、成本、真實測試及禁止直接發布main。

## 工作方式
Business First、User Story First、SSOT First。Founder 決定方向、預算、範圍及正式驗收；Agent 負責實作、除錯、測試、PR 和交付證據。不自行購買服務、不擅自重構、不擴大範圍。
main 是唯一正式規格來源。Runtime 與 Primitives 是共用能力的權威文件；禁止按十種場景各寫一套後端或把共識確認寫成所有互動的必經流程。各文件各自負責其主題；衝突時暫停該項實作，提出一致的文件變更及 DECISIONS，不能用舊聊天覆蓋 main。

## 每個 PR
1. 讀取現有 main 與對應 SSOT。
2. 指明 US / AC ID、驗收條件、影響範圍，建立分支。
3. 最小修改，先測試關鍵規則及失敗情境；鎖定依賴版本及 lockfile。
4. CI 執行 lint、typecheck、單元測試、schema 驗證、整合測試、build；實際建立工作流程後才算存在。
5. PR 說明變更、未完成事項、成本與安全影響、測試命令及結果；Founder 審查或依授權合併。
6. 有真機測試證據才報真機 PASS；不得把預覽、模擬或未執行測試當實測。
7. 失敗保留錯誤證據、修復後重跑；不得刪除測試逃避失敗。

## 硬性閘門
除本文件新增的主動喬明示授權例外，不得即時呼叫雲端 AI；不得自動上傳私人聊天；不得執行未驗證任意程式；不得洩漏憑證；不得未確認即代人承諾或付款。任何違反均 NO GO。
新增 primitive 必須有獨立測試、型別、上限、權限、版本及相容性規則；只改模板不應修改 Runtime。AI 提議的任意程式碼不得直接上線。至少兩類互動經同一執行路徑才可宣稱 Runtime 通用性初步通過。
## 初始例外
空 Repository 的第一個 README 直接初始化；V0.1 與 V0.2 SSOT 均以文件 PR 建立。初始尚無 CI 與產品程式碼，文件合併不等於驗收通過。後續程式 PR 必須實際建置 CI。不得修改 CKM 或複製其舊產品技術作 IFWEE 事實。

## Sprint 0 執行循環（V0.3）
1. 讀 main 的最新 commit、SPRINT_STATUS、US/AC 與對應契約；確認未完成項及依賴。
2. 建立工作分支，先寫可失敗的測試，才實作最小變更。
3. 執行 npm run check；產品程式加入後同 PR 擴充 lint、typecheck、build、unit、integration、E2E 與 RLS 閘門，未加入的檢查不得假冒 PASS。
4. 讀真實錯誤及日誌，最多 3 次針對同一失敗修復；仍失敗記 BLOCKED、重現步驟、已嘗試方法與下一行動，保留測試。
5. 建 PR，列 US/AC、commit、實際測試輸出、未測項及成本/安全影響；只有授權與必要檢查通過才合併。合併後更新 SPRINT_STATUS（狀態、證據連結、下一任務）。
6. 不自動使用別的產品資料庫、不建立付費資源、不公開私人資訊；部署、真機、AI 憑證缺失時各自標 BLOCKED，其餘本地可測工作繼續。
停止條件：規格衝突、缺權限、可能付費、安全風險或修復上限。禁止無限循環、降低驗收標準及假造執行結果。
