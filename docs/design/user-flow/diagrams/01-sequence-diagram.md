# Sequence Diagram — M00–M08

[返回索引](../README.md)｜V0.3 DRAFT｜2026-12-09

同一張跨模組時序圖。A 為發起者，B 為其他使用者；分享、送審、改善均為選用路徑。M08 安全檢查貫穿有權限的操作，並非必經設定畫面。

```mermaid
sequenceDiagram
    actor A as 發起者 A
    participant Auth as M01 註冊登入
    participant Home as M00 首頁
    participant Chat as M02 人與聊天
    participant Intent as M03 意圖理解
    participant Lib as M07 功能庫
    participant Run as M06 功能執行
    participant Share as M04 分享
    participant Improve as M05 改善
    participant Safe as M08 安全復原
    actor B as 成員 B
    A->>Auth: 註冊驗證或登入
    Auth-->>A: 身份確認
    A->>Home: 開啟首頁
    Home-->>A: 待我操作、事情、對話
    alt 找人或聊天
        A->>Chat: 選人、建立對話或群組
        A->>Chat: 發訊息
        Chat-->>B: 授權後接收訊息
        opt 採用建議或手動發起
            A->>Intent: 提出需求
        end
    else 先發起事情
        A->>Intent: 描述想做的事
    else 功能庫
        A->>Lib: 搜尋已批准玩法
        Lib-->>A: 預覽規則
        A->>Intent: 選擇及客製本次需求
    end
    opt 使用者發起功能
        Intent->>Lib: 查找可用規則
        Lib-->>Intent: 已批准規則或無匹配
        Intent-->>A: 理解摘要與必要問題
        A->>Intent: 修正或確認需求
        alt 已批准規則可執行
            Intent-->>A: 本次功能草稿
        else 新規則且本人同意送審
            A->>Improve: 提交去識別需求
            Improve-->>A: 待審，可返回聊天
            opt 獨立驗證及人工批准完成
                Improve->>Lib: 發布授權版本
                Lib-->>A: 可重新預覽
            end
        else 不支援或取消
            Intent-->>A: 說明原因並返回
        end
        opt 已有可執行規則且繼續建立
            A->>Chat: 選擇本次對象
            A->>Run: 確認預覽及建立
            Run->>Safe: 驗證身份、群組、規則與權限
            Safe-->>Run: 通過或拒絕
            Run-->>A: 建立結果
            opt 建立成功
                Run-->>Chat: 顯示共享功能
                opt 邀請新成員
                    A->>Share: 確認邀請範圍
                    Share-->>B: 分享入口
                    B->>Auth: 必要時登入或註冊
                    B->>Chat: 本人確認加入
                end
                B->>Run: 開啟並自主提交
                A->>Run: 提交本人資料
                Run->>Safe: 檢查操作權限及版本
                alt 有效提交
                    Run-->>A: 更新可見結果
                    Run-->>B: 更新可見結果
                else 失敗或衝突
                    Safe-->>A: 補回後重試或取消（提交者）
                end
                opt 分享或重用
                    A->>Share: 分享已授權的玩法或結果
                    Share-->>B: 預覽或授權入口
                end
                opt 改善或再玩
                    A->>Improve: 修改允許參數或提議新規則
                    Improve-->>A: 預覽或待審狀態
                end
            end
        end
    end
    opt 帳號、隱私或離線管理
        A->>Safe: 管理授權、偏好或復原
        Safe-->>A: 結果及返回原畫面
    end
```

設計提案，非已實作或驗收結果。Action-first、好友關係選用、事情空間及分享結果仍待批准；不新增即時雲端 AI，不公開私人聊天，不執行未批准規格。詳細模組定義見索引。
