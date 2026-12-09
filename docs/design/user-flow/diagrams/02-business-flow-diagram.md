# Business Flow Diagram — M00–M08

[返回索引](../README.md)｜V0.3 DRAFT｜2026-12-09

產品業務閉環：取得身份 → 建立互動 → 完成事情 → 分享及改善；普通聊天、拒絕參與、取消及失敗均可退出。這不是畫面路由。

```mermaid
flowchart TD
    Start([開啟 APP 或受邀]) --> Auth[M01 註冊驗證或登入]
    Auth -->|成功| Home[M00 開始使用]
    Auth -->|失敗| Recovery[M08 復原或退出]
    Recovery --> Auth
    Home --> Entry{本次目的}
    Entry -->|聊天| Chat[M02 選人、對話、群組]
    Chat --> Talk[普通訊息收發]
    Talk --> Choice{想一起做事？}
    Choice -->|否| Chat
    Choice -->|是| Intent[M03 理解並確認需求]
    Entry -->|先發起事情| Intent
    Entry -->|找玩法| Lib[M07 搜尋已批准功能]
    Lib -->|選擇或找不到| Intent
    Intent --> Ready{規則可用且條件完整？}
    Ready -->|缺資料| Ask[補問及修改]
    Ask --> Intent
    Ready -->|缺新規則| Consent{同意送審？}
    Consent -->|否| Home
    Consent -->|是| Enhance[M05 去識別需求及批次審查]
    Enhance --> Review{驗證及人工批准？}
    Review -->|否或待審| Status[說明狀態，可繼續聊天]
    Status --> Home
    Review -->|是| Lib
    Ready -->|是| People[M02 選定互動對象]
    People --> Preview[M06 預覽及本人確認]
    Preview -->|取消| Home
    Preview -->|確認| Create[建立授權共享功能]
    Create --> Invite{需要邀請？}
    Invite -->|是| Share[M04 分享邀請]
    Share --> Join[M01 接收者登入及確認加入]
    Join --> Participate
    Invite -->|否| Participate{成員自主參與？}
    Participate -->|否| Home
    Participate -->|是| Execute[M06 提交、驗證、同步結果]
    Execute -->|錯誤| Fix[M08 說明錯誤及補回]
    Fix -->|本人重試| Execute
    Fix -->|取消| Home
    Execute -->|成功| Done{依功能規則完成？}
    Done -->|尚未完成| Participate
    Done -->|完成或截止| Result[可見結果及歷史]
    Result --> Next{使用者選擇}
    Next -->|返回| Home
    Next -->|分享玩法或結果| Spread[M04 授權分享]
    Spread -->|接收者重用| Lib
    Spread -->|分享完成| Home
    Next -->|改善或再玩| Improve[M05 改善或重用]
    Improve -->|允許參數| Intent
    Improve -->|新規則| Consent
    Home -->|帳號及隱私| Safety[M08 設定、封鎖、退出、撤銷]
    Safety --> Home
```

設計提案，非已實作或驗收結果。Action-first、好友關係選用、事情空間及分享結果仍待批准；不新增即時雲端 AI，不公開私人聊天，不執行未批准規格。詳細模組定義見索引。
