# M05 — Enhancement / Improvement

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 當前流程見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。

[索引](../README.md)｜DRAFT｜參照 US-07–09、ADAPTIVE_FUNCTION_ENGINE

使用者目標：第一次完成後，下次更好用；不是每次重新描述全部需求。已批准 slot 修改由確定性驗證處理，無模型呼叫。新規則（首次生成或改善）由有權者確認去識別需求、預算檢查、Batch AI 生成 FunctionSpec／InteractionSpec／測試候選、獨立非 AI 驗證、真人批准、發布 M07；任何失敗或未批准狀態不阻塞 Chat，也不能建立共享實例。

| 入口 | 使用者看到 | 可以做 |
|---|---|---|
| 本次功能 | 現有規則、結果和可改欄位 | 修改本次尚未承諾的內容 |
| 再玩一次 | 上次規則與可合法預填偏好 | 只改差異，再建立新實例 |
| 改善玩法 | 想改什麼、改前改後影響 | 可客製欄位直接預覽；新規則送審 |
| 我的申請 | 已送出、待審、失敗、發布 | 查看狀態、修正後重新申請 |
| 偏好管理 | 已明確保存的偏好、用途及有效期限 | 本人同意保存、修改、撤銷 |


改善是使用者可見的產品循環；不自動訓練聊天、默認永久偏好或改寫舊結果。運行中的重大規則變更須依法定授權／重新確認或新實例；不能以新版本默默改舊承諾。Part 2 再定義如何量化成功重用、少問及累積 MOAT。

整合圖：[Sequence](../diagrams/01-sequence-diagram.md) · [Business Flow](../diagrams/02-business-flow-diagram.md) · [Data Flow](../diagrams/03-data-flow-diagram.md) · [Screen Transition](../diagrams/04-screen-transition-diagram.md)。本模組不再附獨立流程圖。
