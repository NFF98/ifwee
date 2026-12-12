# 01 — Alpha 1.3 Sequence Diagram（M00–M08）
```mermaid
sequenceDiagram
 participant A as 發起人
 participant C as 聊天／Realtime
 participant W as 授權分析 Worker
 participant B as 相關人
 participant R as 權威 Runtime
 participant K as Unified Core／Registry
 participant U as A2UI Compiler
 A->>C: 正常聊天
 C-->>A: ACK（不等 AI）
 A->>C: 主動喬／選目標、會話
 alt 明示授權且預算成立
 C->>W: 最少資料＋consent/version
 W-->>A: 私人 Semantic IR 草稿
 else 手動或 AI 不可用
 C-->>A: 手動草稿
 end
 A->>B: 發布本人確認的目標／成功條件
 B->>R: 本人確認、建立政策
 R->>K: 授權快照
 loop 有必要且預算／期限內
 K->>K: 供需超圖／Gap／LEGO／solver／反事實
 K->>U: 個人 DecisionIntent
 U-->>B: 必要問題、動態選項
 B->>R: 本人回答／拒絕／其他條件
 R->>K: 合法新版本、增量重算
 end
 K-->>R: 已驗證方案／未知／無解
 R-->>A: 授權方案
 R-->>B: 個人責任及同版確認
 A->>R: 本人承諾及履行
 B->>R: 本人承諾及履行
 R->>R: 核對成功判準與相關人回報
 R-->>A: 達成才可選打賞（測試不扣款）
 R-->>C: 歷史／繼續聊天
```
權威 [產品](../../ssot/ON_DEMAND_COOPERATION.md)、[數學核心](../../ssot/UNIFIED_MATHEMATICAL_CORE.md)。普通聊天獨立；AI/資料授權、建立、承諾、履行、支付是分離事件。
