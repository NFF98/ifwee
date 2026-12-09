# Screen Transition Diagram — M00–M08

[返回索引](../README.md)｜V0.3 DRAFT｜2026-12-09

畫面／面板狀態的導航圖：每個節點為使用者可見的畫面狀態，不代表都要新增路由。返回來源表示保留原畫面上下文，待審不阻塞聊天。

```mermaid
flowchart TD
    Start[Welcome 或邀請入口 M01] --> Register[註冊 M01]
    Start --> Login[登入 M01]
    Register --> Verify[Email 驗證 M01]
    Verify -->|重試或改 Email| Register
    Verify -->|成功| Profile[個人名稱 M01]
    Login -->|忘記密碼| Recover[帳號復原 M08]
    Recover --> Login
    Profile --> Gate{是否有有效邀請}
    Login -->|成功| Gate
    Start -->|已登入| Gate
    Gate -->|有| Join[邀請預覽及加入確認 M01]
    Gate -->|無| Home[首頁 M00]
    Join -->|接受| Chat[Chat 或事情空間 M02]
    Join -->|拒絕或失效| Home
    Home -->|人與對話| People[選人、聯絡對象、群組 M02]
    People -->|開啟或建立| Chat
    People -->|邀請| Share[分享範圍預覽 M04]
    Chat -->|成員| Members[成員、邀請、離開 M02]
    Members -->|返回| Chat
    Members --> Share
    Chat -->|普通訊息| Chat
    Home -->|發起 Together| Intent[需求輸入及理解摘要 M03]
    Chat -->|本機建議或手動發起| Intent
    Home -->|功能庫| Library[最近使用及搜尋 M07]
    Chat -->|手動找功能| Library
    Library -->|選擇| LibDetail[玩法詳情 M07]
    Library -->|找不到| Intent
    LibDetail -->|使用或客製| Intent
    LibDetail -->|分享| Share
    Intent -->|缺資料| Questions[必要問題 M03]
    Questions -->|回答或修改| Intent
    Intent -->|可用規則| Select[本次對象 M02]
    Select --> Preview[功能預覽 M06]
    Preview -->|修改| Intent
    Preview -->|確認| Detail[功能詳情及本人操作 M06]
    Chat -->|事情列或共享卡片| Detail
    Home -->|待我操作或進行中| Detail
    Detail -->|提交成功| Result[可見結果 M06]
    Detail -->|失敗或版本衝突| Error[錯誤及復原 M08]
    Error -->|重試或取消| Detail
    Result -->|繼續操作| Detail
    Result -->|完成或查閱| History[歷史 M06]
    Home -->|已完成| History
    History -->|查閱| Result
    Result -->|分享| Share
    Detail -->|邀請| Share
    Share -->|確認| Link[分享入口 M04]
    Link -->|接收者開啟| Start
    Link -->|返回分享來源| Back[返回原畫面]
    Share -->|取消| Back
    Result -->|改善或再玩| Improve[改善及差異預覽 M05]
    Detail -->|合法修改| Improve
    Improve -->|可客製| Intent
    Improve -->|新規則| Request[新需求及同意 M05]
    Intent -->|需新規則| Request
    Request -->|送出| Status[我的申請狀態 M05]
    Status -->|批准| LibDetail
    Status -->|失敗及修正| Request
    Status -->|離開等待| Home
    Home -->|個人設定| Settings[帳號、隱私及安全 M08]
    Settings -->|偏好管理| Memory[保存、修改、撤銷 M05]
    Memory --> Settings
    Settings -->|返回| Home
    Settings -->|登出| Start
    Chat -->|返回| Home
    Detail -->|返回來源| Back
    Result -->|返回來源| Back
    Intent -->|取消| Back
    Preview -->|取消| Back
    Request -->|取消| Back
```

設計提案，非已實作或驗收結果。Action-first、好友關係選用、事情空間及分享結果仍待批准；不新增即時雲端 AI，不公開私人聊天，不執行未批准規格。詳細模組定義見索引。
