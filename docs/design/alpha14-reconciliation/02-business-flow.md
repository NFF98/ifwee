# 02 · Business Flow — Alpha 1.4
> Current AS-IS source: `82db11f2829b41a5695c77fdfc541b0e2ca0d687` · Alpha Runtime Edge · 2026-12-15. Source audit, not a product PASS or new approved SSOT. Historical V7 diagrams remain in commit fc2e22e. [Catalog](05-api-db-current.md) · [45 Edge contracts](08-edge-operation-contracts.md).


![IFWEE Alpha 1.4 — 02-business-flow](images/02-business-flow.svg)

[開啟獨立向量圖](images/02-business-flow.svg)

<details><summary>Mermaid 原始碼</summary>

```mermaid
flowchart TD
 C[Ordinary private or group chat] --> I{Explicit cooperation intent?}
 I -- No --> C
 I -- Yes --> D[Manual goal or authorized local draft]
 D --> V{Valid typed goal and scope?}
 V -- No --> E[Explain unsupported or missing data; edit or stop]
 E --> D
 V -- Yes --> P[Review proposal, participants and creation policy]
 P --> A{Explicit consent threshold met?}
 A -- No --> W[Pending, decline, cancel or expire]
 W --> C
 A -- Yes --> S[Collect own conditions]
 S --> H{Share choice}
 H -- Private --> N[Save mine only; excluded from common result]
 H -- Share --> K[Authorized typed shared model]
 H -- Withdraw --> X[Invalidate affected revision and plan]
 N --> S
 X --> K
 K --> R{Bounded solve result}
 R -- Pending --> Y[Wait for fenced preview; paced retry]
 Y --> K
 R -- Conditional or unknown --> Q{Legal useful inquiry?}
 Q -- Yes --> J[Ask only authorized owner; answer, refuse or defer]
 J --> S
 Q -- No --> U[Explain unknown; revise or stop]
 R -- Bounded infeasible --> U
 U --> D
 R -- Feasible --> F[Review verified plan and alternatives]
 F --> T{Select current exact digest?}
 T -- Conflict or stale --> K
 T -- Yes --> B{All required participants confirm same version?}
 B -- Refuse or withdraw --> X
 B -- Waiting --> B
 B -- Yes --> L[Committed; report own fulfillment]
 L --> Z{All required reports and no dispute?}
 Z -- Pending --> L
 Z -- Disputed --> G[Dispute / unresolved outcome]
 Z -- Completed --> O[History; optional reward intent]
 O --> M[Physical achievement and human value independently verified]
 ```

</details>

Sources: [packages/social-function-runtime/cooperation-host.ts L58](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-host.ts#L58), [packages/social-function-runtime/cooperation-round-host.ts L403](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-round-host.ts#L403), [apps/web/src/CooperationRound.tsx L145](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationRound.tsx#L145), [docs/ssot/UNIFIED_MATHEMATICAL_CORE.md](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/docs/ssot/UNIFIED_MATHEMATICAL_CORE.md). This is the principal cooperation path; registry-backed Graph/Typed functions are separate scoped modes. No silence-as-consent, no auto commitment/payment, no claimed real-time cloud AI. Digital stage is not proof of Q08 or TC051/097.
