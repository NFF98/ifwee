# 合作智慧研究進度

## 第 0 輪｜基準與預先登記

- 研究基準為 PR #33 head `fc007f058e8079c8a9050abfa2d03ea298234469`，正式 main 為 `61bef88dcf2605edf4482ae303f7889d76a2b3ba`。設計 Q&A 以 `origin/design/user-flow-v1` 的 `e56cbd85abab540b06169fbdd7d76a65e1a10bac` 為準。分支為 `research/mathematical-cooperation-intelligence`。建立前 `git status --porcelain=v1 -uall` 無輸出。
- 基準環境第一次未載入 `jsonschema`。指定既有 Node 22.23.5、Python 3.12.16 與開發依賴後，Windows 系統預設 cp932 仍造成四個解析錯誤。以 `PYTHONUTF8=1` 修正環境，契約 18 項、單元 138 項通過。B.1 評估腳本帶 `--gate` 結束碼為 0。原始輸出另保存在本機暫存目錄。
- 研究驗收 **0/100**。本輪先凍結分數、重大安全閘門及取證條件。下一輪先建立固定案例與獨立正向 Oracle，再寫資料契約和回歸求解。
