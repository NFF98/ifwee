# Phase B 實測證據

基準為 production `61bef88`、探針 `7b0b327`。本機使用 Node 22.23.5、Python 3.12.16、Windows、Chromium。基準的 `npm run check` 通過 18 個契約及 130 個單元測試，`npm run e2e` 通過 46 個測試。空白環境先遇到 Python 缺 jsonschema，再遇到預設 cp932 無法讀取 UTF-8 檔案。重用已安裝的依賴並設 `PYTHONUTF8=1` 後解除。Vite 在 Windows 沙箱內無法解析設定路徑，改在沙箱外執行。

同一份凍結探針原始輸出保存於 [基準](baseline.json)及 [候選](candidate.json)。JSON 的 `baseline` 欄是共同參照版本。候選中原探針標出的多輪最優性 `NOT RUN` 只描述該探針，另由獨立測試比對 128 個有限問題庫。

| 指標 | 基準 | 候選 |
|---|---:|---:|
| 舊版聊天衍生原句正確 | 35/42 | 35/42 |
| 目錄探針主題判斷正確 | 10/16 | 11/16 |
| 目錄探針主題與輸出同時正確 | 6/16 | 10/16 |
| 正向原句主題出現在前五 | 7/9 | 4/9 |
| 位元遮罩算術 oracle | 1,024/1,024 | 1,024/1,024 |
| A2UI 編譯 | 32/32 | 32/32 |
| 唯一可問問題成本過高 | 發問 | 停止可選詢問 |

目錄 ID 3–5 要求現有探針目錄沒有的輸出組合，故保留拒答並在舊召回口徑計為失敗。ID 6 仍提供附排名的進度規則，原標籤僅有進度。ID 11–12 沒有足夠跨語標籤證據，且 ID 11 原句的加總與標籤的進度有語意落差。普通聊天 ID 9、轉述 ID 10、問題句 ID 16 的錯誤建議消除。舊聊天衍生失敗 ID 11、16、32、34–37 保留。

修正版 100 筆合成提案仍為 100/100，其中 70 筆可預覽，15 筆澄清，15 筆需批次。有限域 CLI 最小實測評估 3 次，拒絕 union 變異後將可行的 intersect 交給審查。另有四個程式來源變異，以及三個通過型別驗證的候選 DAG 變異，均被測試偵測。重現方式為 `node scripts/audit-phase-b-mutations.mjs` 與 `npm test`。

候選程式提交 `f3f1d4f` 的本機 `npm run check` 通過 18 個契約、136 個單元，以及 lint、typecheck、建置。Chromium 通過 46 個測試，含原有 48 組畫面測量。GitHub 的 `bootstrap` 與 `postgres-rls` 已通過，Pages 依工作流程在 PR 跳過。[交付 PR](https://github.com/NFF98/ifwee/pull/33) · [候選 CI](https://github.com/NFF98/ifwee/actions/runs/48008764631)

樣本屬合成工程證據。未取得獨立真人盲測、真實 Batch AI、實體 iPhone／Android、產品 AC-18/20–23 與部署驗收。布局目標採估算掃讀量，仍需真人校準。基礎設施 95% 沿用原里程碑。
