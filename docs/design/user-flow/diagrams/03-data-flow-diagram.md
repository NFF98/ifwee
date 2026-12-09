# Data Flow Diagram — M00–M08

> **歷史設計，非 Alpha 實作入口。V1.5：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 此舊版流程保留追溯；當前產品及正式四張實作圖請見 [V1.5 Alpha 設計](../../cooperation-mvp/README.md)。已批准視覺風格與相容安全規則保留。

[返回索引](../README.md)｜V0.4 DRAFT｜2026-12-09

邏輯 DFD。圓柱為邏輯資料集合而非實體 DB schema；藍色為真正的 Batch AI。M03 的原始聊天上下文只在本機辨識；M05 的同意／去識別／權限閘門是進入 Batch AI 的唯一需求通道。M08 負責各處授權及復原，圖中虛線代表控制而非原始資料。

```mermaid
flowchart TD
    U[使用者 A／B]
    M1[M01 身份及加入]
    D1[(身份及公開個人資料)]
    D2[(群組／成員資格)]
    D3[(聊天訊息)]
    M0[M00 首頁投影]
    M2[M02 Chat]
    U -->|註冊登入及加入| M1
    M1 -->|身份資料| D1
    D1 -->|身份驗證| M1
    M1 -->|確認加入| D2
    U -->|選人及訊息| M2
    M2 -->|授權群組關係| D2
    M2 <-->|授權訊息| D3
    M2 -->|聊天內容| U
    D2 -->|授權對話| M0
    M0 -->|首頁內容| U
    subgraph Local["即時路徑：沒有雲端 AI"]
        M3[M03 本機規則辨識及確認]
        M7[M07 功能庫檢索]
        D4[(已批准規則及不可變版本)]
        M3 -->|意圖及型別需求| M7
        D4 -->|可存取規則| M7
        M7 -->|匹配結果或缺少能力| M3
        M6[M06 確定性 Runtime]
        D5[(實例／本人提交／安全結果)]
        D4 -->|固定規則版本| M6
        M6 <-->|驗證事件及權威狀態| D5
    end
    M2 -->|本機有限上下文| M3
    U <-->|需求、摘要、必要問題| M3
    U <-->|聊天室內手動搜尋及候選| M7
    M3 -->|確認草稿及本次參數| M6
    D2 -->|授權成員| M6
    U -->|建立確認及本人提交| M6
    M6 -->|可見結果| U
    M6 -->|共享功能引用| M2
    D5 -->|待辦與進度| M0
    subgraph Batch["批次路徑：AI 只處理已同意新需求"]
        M5[M05 改善及申請]
        Consent[同意／去識別／權限及預算閘]
        AI[Batch AI 生成或改善]
        V[獨立非 AI Validator]
        D7[(申請、候選、測試及審查狀態)]
        R[授權真人審查者]
        Publish[批准及發布閘]
        M5 -->|確認送出內容| Consent
        Consent -->|去識別需求及公開契約| AI
        AI -->|候選 FunctionSpec／InteractionSpec／測試| V
        AI -->|候選及失敗狀態| D7
        V -->|獨立驗證證據| D7
        D7 -->|通過驗證的候選及證據| R
        R -->|批准或拒絕| Publish
        Publish -->|審查結果| D7
    end
    U -->|明確改善及同意| M5
    M3 -->|本人確認的新需求，不含原始聊天| M5
    D7 -->|申請狀態| M5
    M5 -->|狀態或參數修改預覽| U
    M5 -->|允許參數差異| M3
    Publish -->|僅批准且授權的新版本| D4
    M4[M04 Share]
    D6[(邀請及分享授權)]
    U -->|分享範圍| M4
    D4 -->|可分享規則| M4
    D5 -->|允許分享的結果| M4
    M4 -->|受限邀請及授權| D6
    D6 -->|有效性| M1
    M4 -->|分享入口| U
    M8[M08 安全及復原]
    D8[(同意、偏好及撤銷)]
    U -->|本人同意或撤銷| M8
    M8 -->|確認後保存或撤銷| D8
    D8 -->|有效且授權偏好| M3
    M8 -->|撤銷邀請或成員資格| D6
    M8 -->|撤銷關係| D2
    M8 -.->|授權控制| Local
    M8 -.->|授權及同意控制| Consent
    M8 -.->|授權控制| M4
    M8 -.->|身份及群組控制| M1
    M8 -.-> M2
    M8 -.-> M0
    classDef ai fill:#dce8ff,stroke:#3867a6,color:#172e54
    class AI ai
```

設計提案；非實作或驗收結果。Chat-first 入口修正待 Founder 審查；完整好友搜尋非已批准 MVP。批次模型及自動化程度未定；不得即時雲端 AI、上傳原始私人聊天或執行未批准規格。參照 [AI_FACTORY](../../../ssot/AI_FACTORY.md)、[ADAPTIVE_FUNCTION_ENGINE](../../../ssot/ADAPTIVE_FUNCTION_ENGINE.md)、[REQUIREMENTS](../../../ssot/REQUIREMENTS.md)。
