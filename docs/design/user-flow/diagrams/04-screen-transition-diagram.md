# Screen Transition Diagram — M00–M08

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[返回索引](../README.md)｜V0.4 DRAFT｜2026-12-09

畫面圖：只畫使用者可見的畫面及面板狀態。Batch AI 生成、驗證、人工審核為後台工作，呈現在同一申請狀態頁，不是獨立 AI 聊天頁。回到原聊天室的申請保留原授權上下文；圖不承諾背景推播。

```mermaid
flowchart TD
    W[Welcome M01] --> Reg[註冊]
    W --> Login[登入]
    Reg --> Verify[Email 驗證]
    Verify -->|重試或修改 Email| Reg
    Verify -->|成功| Profile[個人名稱]
    Login -->|忘記密碼| Recover[M08 密碼復原]
    Recover --> Login
    Profile --> Join{有效邀請？}
    Login -->|成功| Join
    W -->|已登入| Join
    Join -->|有| Invite[邀請預覽及本人確認 M01]
    Join -->|無| Home[M00 Home]
    Invite -->|接受| Chat[M02 Chat]
    Invite -->|拒絕或失效| Home
    Home --> People[M02 選人／對話／群組]
    People --> Chat
    People -->|邀請| Share[M04 分享範圍]
    Chat --> Members[成員管理]
    Members --> Share
    Members --> Chat
    Chat -->|普通訊息| Chat
    Chat -->|採用本機建議或手動需求| Intent[M03 理解摘要]
    Chat -->|手動搜尋功能| Lib[M07 Function Library]
    Lib -->|選擇功能| Intent
    Lib -->|找不到| Intent
    Intent -->|缺資料或修正| Question[必要問題]
    Question --> Intent
    Intent -->|已批准規則及可調參數| Preview[M06 功能預覽]
    Intent -->|需新規則| Request[M05 新需求及送出同意]
    Request -->|本人確認送出| Status[M05 申請狀態]
    Status -->|查看進度| Progress[已排隊／AI 生成／驗證／待人工審核]
    Progress --> Status
    Status -->|失敗或拒絕，修改| Request
    Status -->|已批准，回原聊天室預覽| Preview
    Status -->|離開等待| Chat
    Chat -->|查看我的申請| Status
    Preview -->|修改| Intent
    Preview -->|確認建立成功| Detail[M06 功能詳情及本人操作]
    Chat -->|開啟共享功能| Detail
    Home -->|待我操作| Detail
    Detail -->|提交成功| Result[M06 共同結果]
    Detail -->|錯誤或版本衝突| Error[M08 復原]
    Error -->|補回及本人重試| Detail
    Result -->|繼續操作| Detail
    Result -->|完成或查閱| History[M06 歷史]
    History --> Result
    Result -->|分享| Share
    Detail -->|邀請| Share
    Share -->|確認| Link[分享連結]
    Link -->|接收者開啟| W
    Result -->|改善或重用| Enhance[M05 修改差異／預覽]
    Enhance -->|允許參數| Preview
    Enhance -->|新規則| Request
    Home --> Settings[M08 帳號／隱私／安全]
    Settings --> Memory[M05 偏好保存及撤銷]
    Memory --> Settings
    Settings -->|登出| W
    Settings -->|返回| Home
    Chat -->|返回| Home
    Intent -->|取消| Chat
    Preview -->|取消| Chat
    Request -->|取消| Chat
    Detail -->|返回來源| Back[返回來源畫面]
    Result -->|返回來源| Back
    Share -->|取消或完成| Back
    Link -->|返回分享來源| Back
    classDef ai fill:#dce8ff,stroke:#3867a6,color:#172e54
    class Progress ai
```

設計提案；非實作或驗收結果。Chat-first 入口修正待 Founder 審查；完整好友搜尋非已批准 MVP。批次模型及自動化程度未定；不得即時雲端 AI、上傳原始私人聊天或執行未批准規格。參照 [AI_FACTORY](../../../ssot/AI_FACTORY.md)、[ADAPTIVE_FUNCTION_ENGINE](../../../ssot/ADAPTIVE_FUNCTION_ENGINE.md)、[REQUIREMENTS](../../../ssot/REQUIREMENTS.md)。
