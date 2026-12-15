# Alpha 1.4 — Business Flow AS-IS
> Read-only AS-IS review draft, 2026-12-15. Source pinned to `bbd2631d286b8111cb2443117c5f4d5c38a95e92`. Not a new approved spec, release, or acceptance claim. A queue-fix branch is separate. Original 1.3 documents and approved SSOT retained; reconcile against D034–D037.
```mermaid
flowchart TD
 C[Ordinary chat] --> I{Explicitly initiate cooperation?}
 I -- No --> C
 I -- Yes --> G[Manual goal or authorized local draft]
 G --> P[Review goal and creation policy]
 P --> V{Required real consent met?}
 V -- No --> W[Pending / decline / expire]
 V -- Yes --> S[Private input / explicit share / withdraw]
 S --> K[Authorized typed model and bounded solve]
 K --> R{Result}
 R -- Legal missing information --> Q[Authorized inquiry / answer / defer / refusal]
 Q --> S
 R -- Unknown or bounded infeasible --> U[Explain limit / revise / stop]
 R -- Feasible --> F[Select reviewed exact plan]
 F --> A{Required own same-version confirmations?}
 A -- No --> S
 A -- Yes --> H[Self-report fulfillment]
 H --> D{Completion conditions and disputes}
 D -- Disputed --> X[Not achieved / dispute]
 D -- Completed --> T[History / optional reward intent only]
```
[Product policy](../../ssot/ON_DEMAND_COOPERATION.md), [proposal host](../../../packages/social-function-runtime/cooperation-host.ts), [round host](../../../packages/social-function-runtime/cooperation-round-host.ts). Never infer consent from silence; pending/unknown is not success. Real Q08 and TC051/097 evidence still required. No real payment.
