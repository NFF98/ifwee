# IFWEE User Flow / UX 重設 — V0.1

狀態：Founder 審查用草案（未批准、未實作）。2026-12-09。

## 背景與範圍
Founder 親測 B.1 後評估：視覺 UI 約 70%，暫停細修；功能可用性接近 0，因使用流程不連貫。這是 Founder 的主觀產品評估，不是工程測試成功率。B.1 已部署至獨立測試環境；PR #33 的工程成果不代表產品驗收通過。

將重設拆成兩條主線：
- Part 1：User Flow / Product UX（本資料夾）。
- Part 2：Logic / Algorithm / Moat（暫不重設，沿用既有 SSOT 與工程候選作為參照）。

產品暫定目標：把群組聊天中的需求轉成可執行的共享功能。聊天是入口，成員可以提交資訊並得到共同結果。保留普通聊天；不假定每種功能均須全員共識。

## 審查順序
| ID | 文件 | 要確認的問題 |
|---|---|---|
| UF-01 | [User Sequence Diagram](01-user-sequence.md) | 誰先做什麼，系統何時介入？ |
| UF-02 | [Screen Transition Flow](02-screen-transition.md) | 每次操作後去哪個畫面？ |
| UF-03 | [Data Flow Chart](03-data-flow.md) | 資料從哪裡來，到哪裡去？ |
| UF-04 | [Use Case Flow Chart](04-use-case-flow.md) | 發起者與成員各自如何完成任務？ |
| UF-05 | [Screen List & Review](05-screen-list-review.md) | 各畫面目的、主要動作及待決事項？ |

Mermaid 圖可在 GitHub Markdown 頁面查看；原始文字可修改。各圖描述期望流程，不是現有程式行為。

## 設計原則
- 不再調整 V6 視覺樣式；重點為操作連貫性。
- 先理解，再補問必要資訊，再由本人確認建立。
- 一般使用者不需要知道 Factory、Batch AI、Registry、Runtime、Typed 等術語。
- 每個功能都說清楚要做什麼、要填什麼、會得到什麼。
- 不自動上傳私人聊天、不替成員承諾、不執行未批准規格；保留既有安全規則。
- 不修改既有正式 SSOT、Runtime、演算法、資料庫、部署或 PR #32/#33。正式規格仍以 main 的 docs/ssot 為準。
- Founder 批准流程後，另提出對應 SSOT／DECISIONS、US／AC 更新及工程實作。

相關正式文件：[需求](../../ssot/REQUIREMENTS.md)、[驗收](../../ssot/ACCEPTANCE.md)、[Runtime](../../ssot/SOCIAL_FUNCTION_RUNTIME.md)、[Primitives](../../ssot/SOCIAL_FUNCTION_PRIMITIVES.md)。

本版整理自前一輪 Founder 與 ChatGPT 的 UX 設計討論；補充的分支屬設計提案，尚未驗證。
