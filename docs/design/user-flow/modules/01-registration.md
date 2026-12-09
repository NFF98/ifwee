# M01 — Registration / Identity

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[索引](../README.md)｜DRAFT｜對應 US-01

使用者目標：第一次開啟 APP，不需要懂功能工廠，就能註冊或登入並開始使用。

| 畫面 | 使用者看到 | 可以做 |
|---|---|---|
| Welcome | 產品一句話、註冊、登入 | 註冊／登入；受邀者看到邀請目的的非私密摘要 |
| Register | Email、密碼、驗證說明 | 建帳、重送驗證、改 Email |
| Verify | 驗證狀態 | 開啟郵件、重試、返回登入 |
| Profile | 最少顯示名稱 | 設定名稱；頭像選填提案 |
| Sign in | Email、密碼、忘記密碼 | 登入或復原 |
| Join | 有效邀請與加入確認 | 加入或拒絕 |
| Home | 自己的事情及對話 | 開始使用 |


資料：Auth 身份、最小公開個人資料、待處理邀請；密碼不得進入聊天資料或日誌。失效邀請可回首頁、要求新連結；重複註冊引導登入或復原；驗證郵件或登入失敗有清楚錯誤及返回。

驗收：新使用者從零註冊成功、驗證、登入、受邀加入、返回 APP；不是只用預設帳號。實際 Auth 方式、Email 驗證政策、Profile 欄位及畫面數待確認。

整合圖：[Sequence](../diagrams/01-sequence-diagram.md) · [Business Flow](../diagrams/02-business-flow-diagram.md) · [Data Flow](../diagrams/03-data-flow-diagram.md) · [Screen Transition](../diagrams/04-screen-transition-diagram.md)。本模組不再附獨立流程圖。
