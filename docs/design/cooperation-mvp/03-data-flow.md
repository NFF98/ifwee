# 03 — Alpha 1.3 Data Flow（M00–M08）
```mermaid
flowchart LR
 C[私密聊天] --> N[ACK／Realtime]
 C -->|本人選定| P[資料最小化／Consent與版本閘]
 P --> W[獨立AI Worker／預算]
 W --> I[私人Semantic IR草稿]
 P -->|手動| I
 I --> H[相關人確認／合法共享]
 H --> R[權威RoundSnapshot／CAS／RLS]
 F[Approved Registry／七Operators] --> K[Unified Mathematical Core]
 R --> K
 K --> D[供需超圖／Gap／候選／solver／反事實決策]
 D --> V[獨立見證／bounds／DecisionIntent]
 V --> U[Actor-scoped A2UI]
 U -->|本人回答或同版確認| R
 R --> S[履行證據與成功判準]
 S --> T[成功紀錄]
 T --> Y[獨立RewardIntent測試]
 B[自願去識別通用規格] --> E[Batch CEGIS／獨立驗證／人審]
 E --> F
```
權威界線：服務端推導 actor，Auth/RLS/CAS；不授權資料不得進群組計算或衍生投影；所有已知、假設、未知、承諾分離。模型輸出永遠草稿，不直接寫權威方案或付款。API 金鑰僅伺服器；普通聊天及 Runtime 不依賴模型。機器契約依實際 schema/migrations 更新，[核心](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)、[產品](../../ssot/ON_DEMAND_COOPERATION.md)。
