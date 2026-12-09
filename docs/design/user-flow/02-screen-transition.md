# UF-02 — Screen Transition Flow

[返回索引](README.md) | 狀態：待 Founder 審查

目的：確認每次點擊後的畫面與返回路徑。以下為邏輯畫面狀態，不代表每項都需要獨立頁面；可用 V6 既有內嵌卡片或面板實現。

```mermaid
flowchart TD
    A[Group Home] --> B[Chat 聊天室]
    B --> C{出現可轉功能需求}
    C -- 否 --> B
    C -- 是 --> D[Function Suggestion 功能建議]
    D -- 略過 --> B
    D -- 接受 --> E{功能可用且資料完整}
    E -- 缺資料 --> F[Minimal Questions 必要問題]
    F -- 回答 --> E
    F -- 取消 --> B
    E -- 可用 --> G[Function Preview 預覽]
    E -- 未批准或不支援 --> P[待審或不支援說明]
    P -- 返回 --> B
    G -- 修改 --> F
    G -- 取消 --> B
    G -- 確認建立 --> I[Function Detail / Submit]
    B -- 開啟已建立功能 --> I
    I -- 提交成功 --> K[Result 結果]
    I -- 提交失敗 --> I
    K -- 返回功能 --> I
    K -- 返回聊天 --> B
    K -- 已完成或封存 --> L[History 歷史功能]
    A -- 歷史入口 --> L
    L -- 查看 --> K
```

待決：登入／註冊與加入群組前置流程、手動建立入口、建議卡是否私有、待審通知與返回、結果更新與封存條件。這些尚不視為批准設計。
