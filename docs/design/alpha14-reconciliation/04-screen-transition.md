# 04 · Screen Transition — Alpha 1.4
> Current AS-IS source: `82db11f2829b41a5695c77fdfc541b0e2ca0d687` · Alpha Runtime Edge · 2026-12-15. Source audit, not a product PASS or new approved SSOT. Historical V7 diagrams remain in commit fc2e22e. [Catalog](05-api-db-current.md) · [45 Edge contracts](08-edge-operation-contracts.md).


![IFWEE Alpha 1.4 — 04-screen-transition](images/04-screen-transition.svg)

[開啟獨立向量圖](images/04-screen-transition.svg)

<details><summary>Mermaid 原始碼</summary>

```mermaid
flowchart TD
 L[Login / sign up / reset] -->|Authenticated| G[My groups]
 L -->|Recovery link| R[Set new password]
 R --> G
 L -->|Invalid credentials| L
 G --> A[Account settings: name, password, email, other sessions]
 A --> G
 G --> F[Contacts: invite, accept, block]
 F -->|Accepted pair| D[Direct chat]
 F --> G
 G --> C[Group chat]
 D --> F
 C --> G
 G -->|Invite preview and explicit redeem| C
 C --> M[Group settings / members / owner transfer / invites]
 M --> C
 C --> T[Message search / own read cursor / mute]
 T --> C
 C --> P[Cooperation editor: manual or selected text]
 P --> V[Goal and policy preview]
 V -->|Edit or invalid goal| P
 P -->|Cancel draft| C
 V -->|Explicit submit| W[Pending proposal card]
 W -->|Declined, cancelled, expired| H[History]
 W -->|Threshold met| O[Active round]
 O --> I[Own input editor]
 I -->|Private, share or withdraw| O
 O --> Q[Own inquiry: answer or defer]
 Q --> O
 O --> Z[Plan preview / alternatives]
 Z -->|Select exact digest| K[Confirm or refuse]
 K -->|Stale, conflict or withdrawal| O
 K -->|Committed| J[Fulfill or dispute]
 J --> H
 O -->|Pending or unknown| O
 O -->|Denied / expired / not found| E[Clear unauthorized round; error state]
 E --> C
 C --> Y[Legacy / Graph / Typed function surfaces]
 Y --> C
 C -->|Lost ACK, offline or timeout| X[Pending message; same ID retry]
 X --> C
 O -->|Uncertain command| U[Retry original operation; refresh]
 U --> O
 G -->|Sign out| L
 ```

</details>

Sources: [apps/web/src/App.tsx L56](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/App.tsx#L56), [apps/web/src/Chat.tsx L209](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/Chat.tsx#L209), [apps/web/src/CooperationProposals.tsx L325](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationProposals.tsx#L325), [apps/web/src/CooperationRound.tsx L145](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationRound.tsx#L145), [apps/web/src/Contacts.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/Contacts.tsx), [apps/web/src/MessageTools.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/MessageTools.tsx), [apps/web/src/AccountSettings.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/AccountSettings.tsx). These are UI states and actions, not all separate routes. Stale blocks selected-plan actions, but independent input may remain available before a plan. Missing avatar/deletion, attachments/report/external push, recipient read evidence and true mail tests remain explicit gaps. No mobile accessibility claim without real user evidence.
