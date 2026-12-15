# 03 · Data Flow — Alpha 1.4
> Current AS-IS source: `82db11f2829b41a5695c77fdfc541b0e2ca0d687` · Alpha Runtime Edge · 2026-12-15. Source audit, not a product PASS or new approved SSOT. Historical V7 diagrams remain in commit fc2e22e. [Catalog](05-api-db-current.md) · [45 Edge contracts](08-edge-operation-contracts.md).


![IFWEE Alpha 1.4 — 03-data-flow](images/03-data-flow.svg)

[開啟獨立向量圖](images/03-data-flow.svg)

<details><summary>Mermaid 原始碼</summary>

```mermaid
flowchart LR
 subgraph Client[Browser - actor scope]
 U[Auth session and UI]
 C[Chat cursor / same ID outbox]
 S[Coalesced cooperation reads and ACK floors]
 end
 subgraph Host[Runtime Edge - trusted boundary]
 A[Auth user verification]
 Q[Per-isolate bounded admission]
 H[Typed action handlers]
 K[Bounded mathematical core]
 P[Actor-specific projection]
 end
 subgraph DB[PostgreSQL - single authority]
 M[(Groups, profiles, messages)]
 R[(Roster and private governance)]
 V[(Proposals, votes, private inputs, operations)]
 L[(Preview lease and fenced result)]
 F[(Approved registry, grants and reviews)]
 E[(Scoped cooperation notices)]
 end
 C -->|Authenticated chat RPC| M
 M -->|Stored ACK / cursor pages| C
 U -->|JWT and explicit action| A
 A -->|Verified actor| Q
 A -->|Reject invalid token| U
 Q -->|429 and Retry-After when full| S
 Q --> H
 H -->|Allowlisted service RPC| V
 H --> R
 H -->|Group SHARE lock snapshot| E
 H -->|Authorized common input| K
 K -->|Witness or bounded result; fenced publish| L
 F -->|Approved immutable scope| K
 V --> L
 V -->|Revision notice| E
 R -->|Roster revision notice| E
 M -->|RLS-filtered message INSERT| C
 E -->|RLS seq and impact only| S
 V --> P
 L --> P
 P -->|Own private data and legal shared view| S
 S -->|Paced reads and explicit commands| A
 B[Offline factory candidate / independent evidence / human approval] --> F
 ```

</details>

Sources: [apps/web/src/backend.ts L31](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts#L31), [supabase/functions/ifwee-runtime/index.ts L1](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/supabase/functions/ifwee-runtime/index.ts#L1), [packages/social-function-runtime/request-metrics.ts L44](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/request-metrics.ts#L44), [supabase/sql/alpha14-cooperation-sync.draft.sql L1](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/supabase/sql/alpha14-cooperation-sync.draft.sql#L1), [live catalog](06-live-catalog.json).
No private input or entire plan broadcast. Snapshot seq, roster and serverNow are not chat read receipts. Unknown audience uses conservative spread; regular passive changes may accept intermediate authorized snapshot, hard recovery/ACK require fresh read. RLS/ACL checked by catalog; complete nested auth, locks, constraints, actual egress and contention not yet proven.
