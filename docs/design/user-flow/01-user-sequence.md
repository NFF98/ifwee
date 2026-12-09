# UF-01 — User Sequence Diagram

[返回索引](README.md) | 狀態：待 Founder 審查

目的：從發起需求到群組成員取得共同結果，明確分配人與系統的行動。例子為羽球時間協調，並非已支援功能清單。

```mermaid
sequenceDiagram
    actor U1 as 發起者
    actor U2 as 其他成員
    participant Chat as 聊天室
    participant IFWEE as IFWEE 系統
    participant Func as 共享功能
    participant Result as 結果畫面
    U1->>Chat: 提出需求（週六羽球何時有空）
    Chat->>IFWEE: 本機辨識功能需求
    alt 一般聊天
        IFWEE-->>Chat: 不打擾
    else 建議功能
        IFWEE-->>U1: 建議時間協調功能
        alt 拒絕建議
            U1->>Chat: 繼續聊天
        else 接受建議
            U1->>IFWEE: 接受
            opt 缺必要資訊
                IFWEE-->>U1: 補問必要條件
                U1->>IFWEE: 回答
            end
            IFWEE-->>U1: 顯示功能預覽
            U1->>IFWEE: 明確確認建立
            IFWEE->>Func: 建立已批准的共享功能
            Func-->>U2: 顯示可參與功能
            U2->>Func: 提交本人可用時間
            U1->>Func: 提交本人可用時間
            Func->>IFWEE: 驗證及彙整資料
            IFWEE->>Result: 更新共同結果
            Result-->>U1: 顯示結果
            Result-->>U2: 顯示結果
        end
    end
```

主流程假設存在已批准且可執行的功能。若不存在，顯示待審或不支援，不可假裝已建立；詳細見 UF-02、UF-04。

審查重點：是否需要手動入口？建議何時顯示？何時可看結果？哪些步驟可合併？
