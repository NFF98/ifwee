# 02 — Business Flow Diagram｜M00–M08

**Alpha 1.2（2026-12-10）**｜[Active Cooperation Discovery SSOT](../../ssot/ACTIVE_COOPERATION_DISCOVERY.md) 為新增權威設計；5 Engines + 7 LEGO + 1 Unified Core 不變。Conditional Promise 主輸入 → Gap Intelligence → Active Discovery 動態補輸入 → Common Goal Achievement 最終輸出。零即時 AI；所有新能力仍待實作及 A16–A20 驗收。


**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 統一合作求解入口、版本化資料契約、合法授權、數學見證及結果狀態；簡單活動沿用經驗證的直接計算／條件枚舉策略，複雜合作以 PR35 多步規劃、Gap 修復及必要詢問為核心。兩種策略是同一數學核心內部實作，不是兩套產品或權威狀態；舊語意等價驗證後才移除重複實作。 [統一數學核心 SSOT](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)｜[Alpha 實作任務](07-codex-alpha-implementation.md)。
[索引](README.md)｜V1.5 Alpha 工程規格
```mermaid
flowchart TD
    Start([開啟 IFWEE／邀請連結]) --> Auth[M01 註冊、登入、驗證、復原]
    Auth -->|成功| Invite{有待處理邀請？}
    Auth -->|失敗| Error[M08 錯誤及重試]
    Error --> Auth
    Invite -->|有效且本人接受| G[M02 私密群組（容量依實測）]
    Invite -->|無／拒絕／失效| H[M00 聊天首頁]
    H --> G
    G -->|邀請| Share[M04 邀請及加入]
    Share --> Auth
    G --> Chat[正常聊天，不需要目標]
    Chat -->|沒有需求／忽略建議| Chat
    Chat -->|有需要，本人提議| Idea[M03 合作 IDEA 草稿]
    Idea --> Match{E01 語意編譯＋本人核對：批准規格可表達目標？}
    Match -->|不明確| Clarify[本人修正／選擇最少必要欄位]
    Clarify --> Match
    Match -->|不支援| Batch[E05 工廠：本人自願去識別送批次AI]
    Batch --> Review[獨立數學／真人語意／安全驗證及 DiscoveryRule 測試]
    Review -->|通過且真人批准| Published[E05 語意／功能／探索／互動版本發布及重用]
    Published --> Match
    Review -->|失敗／拒絕／待審| Chat
    Batch -->|拒絕／待審／取消| G
    Match -->|支援| Lock[確認共同目標、硬限制、截止、版本]
    Lock --> Propose[鎖定建立政策、適用成員及期限；聊天內提議卡]
    Propose --> Agree{有效本人同意達建立政策？}
    Agree -->|等待／未達門檻| Chat
    Chat -->|查看原提議及表態| Agree
    Agree -->|拒絕導致不成立／取消／逾期| Chat
    Agree -->|成立，原子建立合作輪次| Collect[M03/M04 Conditional Promise：需求／供給／雙向；開放輸入＋計算候選＋分享授權]
    Collect --> Safe[M08 安全快照：本人條件式意願／合法授權]
    Safe --> Custom[E02 客製內容：本次條件、可重用偏好、已知原方案]
    Custom --> Candidate[E01/M05 已確認基本候選＋Discovery Rules 假設修復]
    Candidate --> Library[M07 版本化能力庫<br/>SHARE / SWAP / SPLIT / MERGE<br/>SUBSTITUTE / RESCHEDULE / DELEGATE]
    Library --> Math[M06 Unified Mathematical Core：統一輸入／求解入口]
    Math --> Strategy{核心內依問題結構選擇策略}
    Strategy -->|直接條件／分攤| Simple[舊語意相容直接計算／精確搜尋]
    Strategy -->|多步合作| Multi[PR35 多步規劃／Gap修復]
    Simple --> Check[共用全域見證驗證及差距解釋]
    Multi --> Check
    Check --> Decide{E03 robust policy：誰／什麼／何時／停止}
    Decide -->|零資訊、對稱且有探索價值| Open[自願領取探索卡／公平有限詢問]
    Open -->|本人自願回答| Collect
    Open -->|無回覆／預算耗盡| Wait[保留未知，可離開]
    Decide -->|反事實有價值且可詢問| Question[個人私密問題：供需或條件式意願]
    Question -->|Yes／No／其他條件，核對及授權| Collect
    Question -->|稍後／沉默| Wait
    Question -->|拒絕該條件，探索其他合法路徑| Safe
    Decide -->|限域無解且不可改善| Gap[顯示差距及已核准替代選項]
    Decide -->|未知／超限／不宜打擾| Wait
    Gap -->|本人新增或修改條件| Collect
    Gap -->|停止| End[關閉／歷史]
    Wait -->|有新資料| Collect
    Wait -->|截止／取消| End
    Decide -->|已知可行且達明示品質門檻，停止探索| Options[E04 精美介面：原方案差距／改善、1至3個已驗證候選、本人下一步]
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
    Done --> Feedback[本人選配保存偏好／合法完成證據]
    Feedback --> End
    End --> Chat
    H --> Settings[M08 帳號、隱私、撤銷、離群]
    Settings --> H
```
**WOW 的判準：Conditional Promise（本人有條件意願）→ Gap Intelligence（找出可核對差距與新組合）→ Common Goal Achievement（本人承諾與履行），由五引擎及七LEGO協作。MVP 成功不是創建了 APP，而是原本難以共同完成的目標找到可核對的方案、相關人各自承諾並有履行結果。** 合作、追蹤 APP、批次改善均非必經。建立合作、分享資料及承諾三道同意分離。合作等待時仍能聊天；完成、取消、到期後回原聊天，保留歷史，不將未履行標完成。任何資料撤回、版本衝突、超限應回等待／重算／停止，不可假裝有解。