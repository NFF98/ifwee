# M08 — Account / Safety / Recovery

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 當前流程見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。

[索引](../README.md)｜DRAFT｜參照 REQUIREMENTS、HARNESS

目的：使用者能管理自己的身份與授權，錯誤後能繼續，而不是卡在不明畫面。

| 項目 | 操作及預期 |
|---|---|
| 帳號 | 個人資料、登入／登出、密碼復原；刪除帳號流程待正式政策 |
| 關係與群組 | 離開、撤銷邀請、封鎖／檢舉入口或人工處理 |
| 意圖建議 | 開啟／關閉，手動入口仍可用 |
| 偏好 | 查看用途、期限、修改、撤銷 |
| 失敗與離線 | 顯示未送達、重連補回、版本衝突後本人重試 |
| 隱私 | 說明公開及私密資料、不宣稱端對端加密、管理分享與同意 |


不得以 UI 隱藏代替權限檢查。既有安全閘門不變。待決：帳號刪除及保留政策、通知範圍、被封鎖者可見性與跨模組返回路徑。

整合圖：[Sequence](../diagrams/01-sequence-diagram.md) · [Business Flow](../diagrams/02-business-flow-diagram.md) · [Data Flow](../diagrams/03-data-flow-diagram.md) · [Screen Transition](../diagrams/04-screen-transition-diagram.md)。本模組不再附獨立流程圖。
