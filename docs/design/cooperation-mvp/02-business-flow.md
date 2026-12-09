# 02 — Business Flow Diagram｜M00–M08
[索引](README.md)｜V1.0 候選
```mermaid
flowchart TD
    Start([開啟 IFWEE／邀請連結]) --> Auth[M01 註冊、登入、驗證、復原]
    Auth -->|成功| Invite{有待處理邀請？}
    Auth -->|失敗| Error[M08 錯誤及重試]
    Error --> Auth
    Invite -->|有效且本人接受| G[M02 私密群組 2–12人]
    Invite -->|無／拒絕／失效| H[M00 合作首頁]
    H --> G
    G -->|邀請| Share[M04 邀請及加入]
    Share --> Auth
    G --> Chat[文字聊天，可獨立使用]
    Chat --> G
    G --> Idea[M03 發起共同目標 IDEA]
    Idea --> Match{M07 有可用目標規則？}
    Match -->|不明確| Clarify[本人修正／選擇最少必要欄位]
    Clarify --> Match
    Match -->|不支援| Batch[M05 可選批次改善]
    Batch -->|本人同意去識別＋真人批准後| Match
    Batch -->|拒絕／待審／取消| G
    Match -->|支援| Lock[確認共同目標、硬限制、截止、版本]
    Lock --> Collect[M03/M04 本人需求、資源、意願、共享授權]
    Collect --> Safe[M08 安全快照]
    Safe --> Candidate[M05 七能力候選生成]
    Candidate --> Library[M07 版本化能力庫<br/>SHARE / SWAP / SPLIT / MERGE<br/>SUBSTITUTE / RESCHEDULE / DELEGATE]
    Library --> Math[M06 同一數學規劃器／Gap／詢問]
    Math --> Status{本輪數學結果}
    Status -->|有條件可行且可詢問| Question[只問必要且可詢問的本人]
    Question -->|Yes／No| Collect
    Question -->|拒答／沉默| Wait[保留未知，可離開]
    Status -->|有條件可行但不可詢問| Wait
    Status -->|限域無解| Gap[顯示差距及已核准替代選項]
    Status -->|未知／超限| Wait
    Gap -->|本人新增或修改條件| Collect
    Gap -->|停止| End[關閉／歷史]
    Wait -->|有新資料| Collect
    Wait -->|截止／取消| End
    Status -->|已知可行| Options[比較方案、代價、依賴、受影響人]
    Options -->|不選擇| G
    Options -->|選擇並鎖定版本| Confirm[全部受影響本人確認]
    Confirm -->|未回覆| Pending[等待，不代答]
    Pending --> Confirm
    Confirm -->|拒絕／變更／失效| Collect
    Confirm -->|全部有效確認| Commit[已承諾]
    Commit --> Fulfill[本人履行回報]
    Fulfill -->|未履行／需要調整| Problem[記錄缺口／新一輪]
    Problem --> Collect
    Fulfill -->|規格要求之回報齊全| Done[共同目標完成]
    Commit --> Track{需要長期追蹤？}
    Track -->|否| Fulfill
    Track -->|是| Policy[M07 追蹤 APP 建立政策／明示表決]
    Policy -->|未滿足／取消| Fulfill
    Policy -->|滿足| Factory[既有 Factory／合法規格／預覽確認]
    Factory -->|已批准且建立成功| Tracking[共用 Runtime 追蹤]
    Factory -->|缺合法規格／失敗| Fulfill
    Tracking --> Fulfill
    Done --> End
    End --> H
    H --> Settings[M08 帳號、隱私、撤銷、離群]
    Settings --> H
```
**MVP 成功不是創建了 APP，而是原本難以共同完成的目標找到可核對的方案、相關人各自承諾並有履行結果。** 追蹤 APP、批次改善均非必經。任何資料撤回、版本衝突、超限應回等待／重算／停止，不可假裝有解。