# M00 — 產品架構與導航

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[索引](README.md)｜DRAFT

## Chat-first 導航修正提案
首頁呈現人、對話、群組、待本人操作及進行中功能；使用者從選人或群組進入 Chat。正常傳訊不等待 AI。自然語句可觸發本機可忽略建議；手動提出功能需求及 Function Library 搜尋在 Chat 內提供。移除前版獨立「先發起事情／找玩法」首頁入口，不新增視覺重設。

AI 不需要獨立聊天頁。M03 本機辨識與匹配；無法滿足時由 M05 顯示本人同意送出的新需求與申請狀態。Batch AI、獨立驗證、人工批准在後台，已批准後回原群組預覽及本人確認建立。好友關係選用及臨時互動空間仍待 Founder 審查，不是現有 MVP 已批准能力。


整合圖：[Sequence](diagrams/01-sequence-diagram.md) · [Business Flow](diagrams/02-business-flow-diagram.md) · [Data Flow](diagrams/03-data-flow-diagram.md) · [Screen Transition](diagrams/04-screen-transition-diagram.md)。本模組不再附獨立流程圖。
