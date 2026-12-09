# Business Flow Diagram — M00–M08

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[返回索引](../README.md)｜V0.4 DRAFT｜2026-12-09

業務圖：藍色為真正的 Batch AI；本機辨識、索引匹配、確定性驗證及運算不是模型推論。新規則批准後才進入已批准功能庫；重用既有規則不需再次跑 Batch AI。

```mermaid
flowchart TD
    S([開啟 APP 或邀請連結]) --> A[M01 註冊／登入／加入]
    A -->|成功| H[M00 首頁]
    A -->|失敗| Safe[M08 復原及安全]
    Safe -->|本人重試| A
    H --> C[M02 選人／對話／群組]
    C --> T[正常聊天，不等待 AI]
    C -->|手動搜尋| L[M07 已批准功能庫]
    T --> I[M03 本機意圖辨識：規則及索引]
    I -->|無需求或忽略| T
    I -->|接受建議或手動需求| U[本人確認理解及必要條件]
    U --> L
    L --> Q{已批准規則能否滿足？}
    Q -->|缺必要資訊| U
    Q -->|完全符合或合法客製| P[M06 本次規格預覽]
    Q -->|需要新規則| E[M05 本人修正及同意送審]
    E -->|取消| C
    E -->|有權者確認去識別需求| AI[Batch AI：理解需求並生成或改善規格]
    AI -->|候選規格及測試| V[獨立數學／schema／行為／安全驗證]
    AI -->|失敗或預算停止| Wait[申請狀態，不阻塞聊天]
    V -->|未通過| Wait
    V -->|通過| R{真人批准？}
    R -->|拒絕或待審| Wait
    Wait -->|返回| C
    Wait -->|修正再送| E
    R -->|批准| Pub[發布可重用版本及授權]
    Pub --> L
    P -->|取消| C
    P -->|本人確認及參數驗證| X[M06 建立共享功能]
    X -->|需要邀請| Share[M04 分享邀請]
    Share -->|接收者登入並確認加入| A
    X --> Y[成員自主參與／提交／拒絕]
    Y --> Z[M06 確定性運算及同步，不呼叫 AI]
    Z -->|失敗或衝突| Safe2[M08 補回及本人重試]
    Safe2 --> Y
    Z -->|有效結果| Result[共同結果／歷史]
    Result -->|繼續操作| Y
    Result -->|完成或返回| C
    Result -->|分享已批准規則| Share2[M04 授權分享及其他群組重用]
    Share2 --> L
    Result -->|改善或重用| Imp[M05 修改差異及自願保存偏好]
    Imp -->|只改允許參數| P
    Imp -->|需要新規則| E
    H -->|設定／封鎖／撤銷| Safe
    Safe -->|完成設定| H
    classDef ai fill:#dce8ff,stroke:#3867a6,color:#172e54
    class AI ai
```

設計提案；非實作或驗收結果。Chat-first 入口修正待 Founder 審查；完整好友搜尋非已批准 MVP。批次模型及自動化程度未定；不得即時雲端 AI、上傳原始私人聊天或執行未批准規格。參照 [AI_FACTORY](../../../ssot/AI_FACTORY.md)、[ADAPTIVE_FUNCTION_ENGINE](../../../ssot/ADAPTIVE_FUNCTION_ENGINE.md)、[REQUIREMENTS](../../../ssot/REQUIREMENTS.md)。
