# 01 — Sequence Diagram｜M00–M08

**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 統一合作求解入口、版本化資料契約、合法授權、數學見證及結果狀態；簡單活動沿用經驗證的直接計算／條件枚舉策略，複雜合作以 PR35 多步規劃、Gap 修復及必要詢問為核心。兩種策略是同一數學核心內部實作，不是兩套產品或權威狀態；舊語意等價驗證後才移除重複實作。 [統一數學核心 SSOT](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)｜[Alpha 實作任務](07-codex-alpha-implementation.md)。
[索引](README.md)｜V1.5 Alpha 工程規格。A、B 為真實獨立帳號；Sxx 畫面 ID 見 04。權威運算及資料提交由可信宿主，非客戶端自行決定。
```mermaid
sequenceDiagram
    actor A as 發起者 A
    participant Auth as M01 Auth
    participant Home as M00 Home
    participant Group as M02 Group / Chat
    participant Share as M04 Invite / Consent
    participant Goal as M03 Goal / Inputs
    participant Match as E01 找對功能
    participant Custom as E02 客製內容
    participant Ask as E03 最少確認
    participant UX as E04 精美介面
    participant Library as E05 工廠／M07 LEGO Registry
    participant Build as M05 Candidate Builder
    participant Engine as M06 Unified Mathematical Core
    participant Batch as 可選 Batch AI
    participant Validator as 獨立驗證器
    actor Reviewer as 真人審查者
    participant Safe as M08 Authz / CAS / Projection
    actor B as 成員 B
    A->>Auth: S00–S05 註冊／驗證／登入／復原
    Auth-->>A: 有效 session
    A->>Home: S07 聊天首頁
    A->>Group: S08–S09 建立或選擇群組
    Group->>Safe: 核對 actor / 成員資格
    A->>Share: S10 產生到期可撤銷邀請
    Share-->>B: 邀請連結
    B->>Auth: 登入或註冊並續接邀請
    B->>Share: S06 預覽並接受／拒絕
    Share->>Safe: 原子核對 token、容量及成員
    Safe-->>Group: 加入成功或明確錯誤
    loop 正常聊天（不需要合作目標）
        A->>Group: S11 發送文字
        Group-->>B: 授權訊息／重連補回
    end
    opt 有需要且本人主動提議（本機建議可忽略）
    A->>Goal: S12 提出 IDEA / 共同目標
    Goal->>Match: 本人需求及已知目標／約束
    Match->>Library: 已批准規格與七能力契約
    Library-->>Match: 可重用版本或未支援
    Match->>Ask: 歧義及必要資訊
    Ask->>UX: 最少必要修正及目標摘要
    UX-->>A: S13 提議預覽／本人確認
    alt 已支援且發起權限合法
        A->>Goal: 確認目標、硬限制、截止
        Goal->>Safe: 鎖定建立政策、目標摘要、適用成員及截止
        Safe-->>Group: S13A 聊天內合作提議卡（尚未啟動）
        B->>Safe: 本人同意／拒絕／稍後
        alt 建立政策未成立／取消／逾期
            Safe-->>Group: 等待或結束提議，繼續聊天，不啟動合作
        else 建立政策成立
        Safe->>Safe: 原子建立版本化合作輪次
        Safe-->>Group: S14 發布參與入口
        Custom->>Safe: 查本人授權且未過期的偏好（無則空）
        Custom->>Ask: 本次必要欄位／不可自動確認項目
        Ask->>UX: 本人最少輸入任務
        UX-->>A: S15/S16 客製條件與分享預覽
        UX-->>B: S15/S16 各自授權任務
        par A 本人資料
            A->>Goal: S15 本人需求、資源、條件式意願（若X才願意）
            A->>Share: S16 預覽並確認共享摘要
        and B 本人資料
            B->>Goal: S15 參與／拒絕／暫不回答
            B->>Share: S16 本人共享授權
        end
        Share->>Safe: 版本、成員、期限、共享範圍
        loop 已授權資料變更／要求重新分析
            Safe->>Custom: 安全快照及本次已確認原方案（若有）
            Custom->>Match: 客製需求／資源／硬限制
            Match->>Build: 適用規格及可組合能力
            Build->>Library: SHARE／SWAP／SPLIT／MERGE／SUBSTITUTE／RESCHEDULE／DELEGATE
            Build->>Engine: 型別模型及基本操作候選
            Engine->>Engine: 統一入口按結構選擇舊相容直接策略或PR35多步策略；Gap及全域見證驗證
            Engine->>Ask: 未知事實對結果的影響
            Ask->>Safe: 必要且可詢問的本人問題
            Engine->>Safe: 計畫證據／差距／可行或unknown
            Safe->>UX: 授權結果及 allowedActions
            UX-->>A: S17–S19 原問題、最多3個有意義方案、本人下一步
            UX-->>B: 個人化安全投影
            opt 有必要且允許詢問的未知
                B->>Goal: S18 Yes / No / 暫不回答
                Goal->>Safe: 本人回答；不等於承諾
            end
        end
        alt 可行且發起者選擇方案
            A->>Engine: S20 鎖定計畫版本及受影響人
            Engine->>Safe: 檢查完整可行證據與最新權限
            Safe->>UX: 本人責任及同版確認動作
            UX-->>A: S20 本人影響／確認
            UX-->>B: S20 本人影響／確認
            par A 確認
                A->>Safe: 同一 digest 本人確認或拒絕
            and B 確認
                B->>Safe: 同一 digest 本人確認或拒絕
            end
            alt 全部受影響人確認且未過期
                Safe-->>Group: S21 已承諾；尚未履行
                A->>Safe: 本人履行回報
                B->>Safe: 本人履行回報
                Safe-->>Home: S21/S22 進度或已完成
                opt 需要持續記錄
                    A->>Library: S23 提出追蹤 APP 與鎖定建立政策
                    Library->>Safe: 本人表決／建立權限
                    Safe-->>Library: 政策滿足
                    Library->>Engine: 已批准模板預覽／確認建立
                    Engine-->>Group: S24 追蹤卡片及同步
                end
            else 拒絕／變更／過期／撤銷
                Safe-->>Goal: 舊版本不可再確認；重算或關閉
            end
        else 無解／資訊不足／超限
            Safe-->>A: S19 可理解差距、補資料或停止
        end
        end
    else 不支援的 IDEA
        Goal-->>A: S25 說明限制／修正或自願送審
        opt 本人明確同意
            A->>Build: 去識別需求及送出範圍
            Build->>Batch: 已同意去識別需求及公開LEGO契約
            Batch->>Validator: 候選規格及測試
            Validator->>Reviewer: 獨立驗證通過才送審
            alt 驗證通過且真人批准
                Reviewer->>Library: 不可變版本發布及授權
                Library-->>UX: 可重用規格及狀態
                UX-->>A: S25 已批准，返回提議預覽
            else 驗證失敗／拒絕／待審
                UX-->>A: S25 如實狀態，正常聊天不受阻
            end
        end
    end
    end
    opt 合作完成／取消／到期
        A->>Safe: 關閉本輪（依權限；完成須有履行證據）
        Safe-->>Group: 合作卡轉歷史；聊天照常
        opt 本人自願保存可重用偏好
            A->>Custom: 明示scope、用途、期限
            Custom->>Safe: 合法保存／可撤銷；不保存原始聊天
        end
    end
    opt 任何權限或網路錯誤
        Safe-->>A: S27 補回權威快照、本人重試
        Safe-->>B: 不偽造成功
    end
    A->>Safe: S26 帳號／離群／撤銷／登出
```
聊天始終獨立，等待提議同意、分析及承諾時仍可傳訊；建立同意不代表資料共享或履行承諾。未成立前不收集合作私人條件、不啟動數學核心。結束後保留已授權歷史及承諾結果，不刪除聊天。不同建立政策由群組事先鎖定，不固定50%。不需要每人填全部欄位；只能在有資料及合法授權時分析。所有受影響人而非所有群成員須同版確認；任何相關權限或條件變更重新驗證並使未提交舊確認失效。承諾之後的取消/變更需明示通知，不冒充撤銷現實交易。完成是已取得約定回報，不等於外部第三方驗證。