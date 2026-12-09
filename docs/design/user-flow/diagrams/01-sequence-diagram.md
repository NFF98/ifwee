# Sequence Diagram — M00–M08

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[返回索引](../README.md)｜V0.4 DRAFT｜2026-12-09

時序圖：從新帳號到聊天、功能建立、分享及改善。Local 是本機規則／索引，不是即時雲端 AI；Batch AI 是獨立的生成工作者，Validator 為非 AI 驗證，Reviewer 為真人。待審與正常聊天可並行。

```mermaid
sequenceDiagram
    actor A as 使用者 A
    participant Auth as M01 Registration
    participant Home as M00 Home
    participant Chat as M02 Chat
    participant Local as M03 Local Intent
    participant Lib as M07 Function Library
    participant En as M05 Enhancement
    participant AI as Batch AI
    participant V as 非 AI Validator
    actor R as 授權審查者
    participant Run as M06 Execution
    participant Share as M04 Share
    participant Safe as M08 Safety
    actor B as 使用者 B
    A->>Auth: 註冊驗證或登入
    Auth-->>A: 身份及有效邀請
    A->>Home: 開啟首頁
    Home-->>A: 對話、群組、待操作
    A->>Chat: 選人或建立對話／群組
    A->>Chat: 發送訊息
    Chat-->>B: 授權後立即收訊
    opt 開啟本機建議
        Chat->>Local: 本機有限上下文
        Local-->>A: 高信心建議，可忽略
    end
    opt 採用建議或手動提出需求
        A->>Local: 確認或修正需求
        Local->>Lib: 匹配已批准規則
        Lib-->>Local: 可用規則或無匹配
        Local-->>A: 理解摘要及必要問題
        A->>Local: 回答必要問題
    end
    opt 從聊天室手動搜尋
        A->>Lib: 搜尋已批准功能
        Lib-->>A: 功能及可調參數
    end
    alt 已批准規則符合或可客製
        Local-->>A: 本次草稿，不呼叫雲端 AI
    else 新規則且有權者同意送審
        A->>En: 確認去識別需求及送出範圍
        En-->>A: 已送出，可返回聊天
        En->>AI: 已同意需求及公開契約
        AI-->>En: 候選 FunctionSpec、InteractionSpec、測試
        En->>V: 獨立 schema、數學、行為、安全驗證
        V-->>En: 驗證報告
        alt 驗證通過
            En->>R: 候選及證據
            R-->>En: 批准或拒絕
            opt 真人批准且分享範圍合法
                En->>Lib: 發布不可變規則版本
                En-->>A: 可重新開啟功能預覽
            end
        else 驗證失敗
            En-->>A: 失敗原因，仍可聊天
        end
    else 無需求、取消或不支援
        Local-->>A: 返回聊天或說明限制
    end
    opt 有已批准規則且發起者確認
        A->>Run: 確認本次參數及建立
        Run->>Safe: 驗證身份、群組及權限
        Run->>V: 本次參數與規則驗證
        opt 驗證與建立成功
            Run-->>Chat: 共享功能卡片
            opt 邀請其他成員
                A->>Share: 確認邀請範圍
                Share-->>B: 邀請連結
                B->>Auth: 必要時註冊或登入
                B->>Chat: 本人確認加入
            end
            B->>Run: 自主參與及提交
            A->>Run: 本人提交或確認
            Run->>Safe: 權限與版本檢查
            Run->>Run: 確定性計算，不呼叫 AI
            Run-->>A: 授權結果或錯誤
            Run-->>B: 授權結果或錯誤
            opt 分享或改善
                A->>Share: 分享已批准規則或允許的結果
                Share-->>B: 授權入口
                A->>En: 修正、重用或自願保存偏好
                En-->>A: 參數預覽或新規則送審入口
            end
        end
    end
    opt 帳號、撤銷或斷線
        A->>Safe: 管理授權或補回狀態
        Safe-->>A: 本人操作結果
    end
```

設計提案；非實作或驗收結果。Chat-first 入口修正待 Founder 審查；完整好友搜尋非已批准 MVP。批次模型及自動化程度未定；不得即時雲端 AI、上傳原始私人聊天或執行未批准規格。參照 [AI_FACTORY](../../../ssot/AI_FACTORY.md)、[ADAPTIVE_FUNCTION_ENGINE](../../../ssot/ADAPTIVE_FUNCTION_ENGINE.md)、[REQUIREMENTS](../../../ssot/REQUIREMENTS.md)。
