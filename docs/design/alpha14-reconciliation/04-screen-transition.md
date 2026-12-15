# Alpha 1.4 — Screen Transition AS-IS
> Read-only AS-IS review draft, 2026-12-15. Source pinned to `bbd2631d286b8111cb2443117c5f4d5c38a95e92`. Not a new approved spec, release, or acceptance claim. A queue-fix branch is separate. Original 1.3 documents and approved SSOT retained; reconcile against D034–D037.
```mermaid
flowchart TD
 L[Login / recovery] --> G[My groups]
 G --> A[Account settings]
 G --> F[Contacts / accepted pair]
 F --> C[Private conversation]
 G --> C2[Group chat]
 C2 --> M[Group settings / invites / members]
 C2 --> P[Cooperation proposal editor]
 P --> V[Preview / explicit creation]
 V --> R[Active round / own conditions]
 R --> S[Share / withdraw / inquiry]
 S --> R
 R --> K[Feasible plan / alternatives]
 K --> T[Own confirm / refuse]
 T --> H[Fulfill / dispute]
 H --> X[History / optional reward intent]
 C2 --> Y[Legacy / Graph / Typed functions]
 Y --> C2
```
[App](../../../apps/web/src/App.tsx), [Chat](../../../apps/web/src/Chat.tsx), [GroupMembers](../../../apps/web/src/GroupMembers.tsx), [Contacts](../../../apps/web/src/Contacts.tsx), [AccountSettings](../../../apps/web/src/AccountSettings.tsx), [CooperationProposals](../../../apps/web/src/CooperationProposals.tsx), [CooperationRound](../../../apps/web/src/CooperationRound.tsx). UI access does not prove complete functionality; avatar/storage, deletion, mail, attachments, report/push and legacy 12-person limits remain open/partial. Screen-reader/mobile independent review pending.
