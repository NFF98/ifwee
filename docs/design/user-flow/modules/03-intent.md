# M03 — AI Intent Understanding

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[索引](../README.md)｜DRAFT｜參照 US-03/08、AI_FACTORY

使用者目標：用自己的話說想和誰做什麼，不先選固定功能或學技術名詞。設計分聊天室內手動入口與可忽略的本機建議。即時辨識使用本機有限規則、索引及既有規格匹配，不是即時雲端 AI。只有新規則經有權者確認去識別需求後才進 M05 Batch AI；AI 產出候選而非批准。未知需求不能假裝理解。

| 畫面狀態 | 使用者看到 | 操作 |
|---|---|---|
| 意圖入口 | 自己選的文字或自行輸入的需求 | 提出／取消 |
| 理解摘要 | 目標、已知條件、結果、參與者、尚不清楚之處 | 修正、否決、繼續 |
| 必要問題 | 會影響可執行結果的缺項 | 回答或退出 |
| 可執行 | 既有或合法客製功能的預覽 | 進入 M06 |
| 待審或不支援 | 缺少什麼能力、申請狀態與替代方向 | 改需求、選現有功能、同意送審 M05 |


資料邊界：普通聊天不自動送給模型。只有本人確認的去識別需求與允許的 schema 可走既有批次；模型不代替確認或批准。Part 2 再設計 AI、匹配、客製、最少確認算法。待決：摘要是否同屏、提示時機、可理解的等待及拒絕文案。

整合圖：[Sequence](../diagrams/01-sequence-diagram.md) · [Business Flow](../diagrams/02-business-flow-diagram.md) · [Data Flow](../diagrams/03-data-flow-diagram.md) · [Screen Transition](../diagrams/04-screen-transition-diagram.md)。本模組不再附獨立流程圖。
