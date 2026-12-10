# 03 — Data Flow Diagram｜M00–M08

**Alpha 1.2（2026-12-10）**｜[Active Cooperation Discovery SSOT](../../ssot/ACTIVE_COOPERATION_DISCOVERY.md) 為新增權威設計；5 Engines + 7 LEGO + 1 Unified Core 不變。Conditional Promise 主輸入 → Gap Intelligence → Active Discovery 動態補輸入 → Common Goal Achievement 最終輸出。零即時 AI；所有新能力仍待實作及 A16–A20 驗收。 D07 的 logical DB 契約及新欄位詳見核心 SSOT §4；非已部署資料表。D05 未共享原值不得影響其他人的詢問排序、理由、通知或可見輸出；D08 假設不能當已確認事實。


**最終架構：5 Engines + 7 LEGO Blocks + 1 Unified Mathematical Core。** 統一合作求解入口、版本化資料契約、合法授權、數學見證及結果狀態；簡單活動沿用經驗證的直接計算／條件枚舉策略，複雜合作以 PR35 多步規劃、Gap 修復及必要詢問為核心。兩種策略是同一數學核心內部實作，不是兩套產品或權威狀態；舊語意等價驗證後才移除重複實作。 [統一數學核心 SSOT](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)｜[Alpha 實作任務](07-codex-alpha-implementation.md)。
[索引](README.md)｜V1.5 Alpha 工程規格。Dxx 是邏輯資料集合；優先對應既有 Supabase Auth/PostgreSQL/RLS/Runtime，僅必要時遷移。不是已部署 schema。
```mermaid
flowchart TD
    U[本人 A／B]
    Auth[M01 身份與 session]
    D1[(D01 Auth／最少 profile)]
    G[M02 群組及訊息]
    D2[(D02 群組、成員世代、邀請)]
    D3[(D03 授權文字訊息)]
    Home[M00 聊天首頁／選配待辦投影]
    Goal[M03 目標及本人條件式意願]
    D4[(D04 合作提議、建立政策、目標及輪次版本)]
    D5[(D05 本人私密 Promise、供需、來源、未知／拒絕／稍後)]
    Consent[M04 分享／詢問授權閘]
    D6[(D06 同意範圍、摘要、期限、撤銷)]
    Projection[M08 可信安全投影]
    Library[E05/M07 已批准LEGO／規格版本]
    D7[(D07 Semantic／Function／Discovery／Interaction 規格、版本與發布證據)]
    Match[E01 Verified Semantic Compiler／規格匹配]
    Custom[E02 雙向 Promise／Hybrid Adaptive Input]
    Ask[E03 robust policy：誰／什麼／何時／停止]
    UX[E04 Experience Compiler／CardPlan／A2UI]
    D12[(D12 本人批准偏好／scope／期限／撤銷)]
    Builder[M05 七LEGO候選生成]
    Engine[M06 Unified Mathematical Core／單一求解契約]
    Simple[核心內策略：直接／舊條件相容]
    Multi[核心內策略：PR35多步／Gap]
    Verify[共用數學見證及全域驗證]
    Store[M06 權威 command handler／CAS]
    D8[(D08 見證、假設界、個人詢問／預算／版本、同版確認)]
    D9[(D09 履行事件／結果／審計)]
    Track[M07 既有 Factory／Runtime]
    D10[(D10 追蹤建立政策／表決／實例)]
    Batch[E05 可選人工批次AI]
    Validator[獨立驗證器／真人審核]
    D11[(D11 去識別申請、候選、審查證據)]
    U <-->|登入／復原| Auth
    Auth <--> D1
    Auth -->|可信 actor| Projection
    U <-->|建立／加入／聊天| G
    G <--> D2
    G <--> D3
    G -->|本人主動提議或採用本機建議| Goal
    U <-->|目標摘要／提議表態／本人條件| Goal
    Gate[M04 建立同意閘：鎖定政策及有效成員]
    Goal -->|提議及本人表態| Gate
    D2 --> Gate
    Gate <-->|表態、政策、期限、原子啟動或結束| D4
    Gate -->|未成立：聊天內提議狀態| G
    Gate -->|成立：建立合作輪次| Consent
    Goal <--> D4
    Goal <--> D5
    U <-->|明示分享、詢問許可、撤銷| Consent
    Consent <-->|邀請及成員資格| D2
    Consent <--> D6
    D2 --> Projection
    D4 -->|僅已啟動合作輪次| Projection
    D5 -->|僅依授權讀取| Projection
    D6 --> Projection
    D7 --> Library
    Library -->|版本化 LEGO／Semantic Rules／FunctionSpec| Match
    Library -->|已批准 DiscoveryRules、答域、成本及停止規則| Ask
    D12 -->|僅授權且有效偏好| Projection
    U -->|本人選擇保存／修正／撤銷| D12
    Projection -->|僅合法共享摘要／未知標記| Custom
    Custom -->|本次客製模型及基準（若有）| Match
    Match -->|選擇規格、能力及理由| Builder
    Library --> Builder
    Builder -->|有限模型、已知候選、假設 repair 及版本| Engine
    Engine -->|適用直接策略| Simple
    Engine -->|適用多步策略| Multi
    Simple --> Verify
    Multi --> Verify
    Verify -->|已驗證可行性、見證、差距、容量狀態| Store
    Verify -->|已知見證、假設上下界／阻塞條件、反事實分支| Ask
    Ask -->|合法詢問策略評估／新假設| Engine
    Custom -->|已知／未知雙向條件及互動選項| Ask
    Ask -->|私密問題／opt-in 探索／wait／stop，綁 actor、scope、revision| Store
    U -->|本人回答／確認／履行 command| Store
    Projection -->|actor／scope／期限／版本| Store
    Store <-->|CAS／操作ID／方案摘要| D8
    Store <-->|履行事件、權威狀態| D9
    Store -->|重新驗權的安全結果| Projection
    Store -->|合作引用／狀態／已結束歷史| G
    Projection -->|actor-scoped結果、本人任務、allowedActions| UX
    Library -->|已批准InteractionSpec／元件契約| UX
    UX -->|動態介面／差距／有效方案／本人下一步| U
    Projection --> Home
    Home --> U
    Store -->|已承諾、本人選擇追蹤| Track
    U -->|本人表決／預覽確認| Track
    Track <-->|建立政策、批准規則、實例| D10
    Library --> Track
    Track -->|權威事件／安全投影| Store
    Goal -->|僅本人同意的新需求摘要| Batch
    Batch <--> D11
    Batch -->|Semantic／Function／Discovery／Interaction 候選及反例| Validator
    Validator -->|審查報告／失敗狀態| D11
    Validator -->|獨立驗證＋真人批准才發布| D7
    D11 -->|本人申請狀態| Home
    D3 -.->|本機有限規則建議，可忽略／關閉；不自動建目標| G
```
## 權威界線
- E04 只能渲染可信宿主安全投影及已批准元件；動態介面不能提升權限。D12 私人/群組偏好有用途、owner、scope、版本及期限；自願保存，不能代替本次事實或承諾。WOW對照資料只保存經同意且必要的基準、有效方案證據與履行結果，不得送原始私聊進AI。
- 平時聊天只需 D01–D03 及一般授權，不啟動候選生成或求解。提議只存 D04 的版本、適用成員、期限、建立政策及明示表態；未達門檻不得建立輪次或收集合作私密條件。建立政策不替代 D06 分享授權或 D08 本人承諾。輪次結束後停止新求解及收集，保留合法歷史；聊天不受影響。
- D05 原始私人資料只供本人或明示合法範圍；MVP 群組求解只取 D06 明確允許分享的摘要。不能因原始私密資料改變而影響未授權者可見結果、排序、問題或錯誤。不得將 D03 原始聊天送批次。
- D08 plan digest 綁 group/round/goal/terms/revision/rule versions/participants/deadline；D09 operationId 與 actor + payload hash 防重放，權威 CAS 原子更新及重驗最新期限/授權，拒絕偽造客戶端身份；伺服器決定時間。重新連線取最新投影，不用前端結果當權威。
- 方案可行、同版承諾、實際回報三種不同證據。Realtime 僅安全通知，不能廣播私人資料；無背景通知時在 App 內刷新待辦。
- 現有 PR35 數學模型（不是產品容量目標）：v1 2–12 members、最多64 accounts/64 offers、12 unknown facts、16 assets、depth≤12、已有 work limit。超限不得當無解；候選生成亦要有明確工作界限。共享/交換/拆合/替代/改期/委託全部轉成 transfer/convert/reserve 或核准契約。不得新增任意程式執行。中期採同一共用契約支援較大群組；12/20/30/50/100/200人測試後改善，100人代表性問題為候選目標。超限保留已驗證見證或UNKNOWN；不強制拆群，不擅改硬限制。
- Batch AI 可停機；手動既有 ChatGPT、零新增付費 API。只存去識別申請、驗證證據及批准版本，不可保存原始私聊／自動發布。