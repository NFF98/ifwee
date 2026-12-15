# Alpha 1.4 — Sequence AS-IS
> Read-only AS-IS review draft, 2026-12-15. Source pinned to `bbd2631d286b8111cb2443117c5f4d5c38a95e92`. Not a new approved spec, release, or acceptance claim. A queue-fix branch is separate. Original 1.3 documents and approved SSOT retained; reconcile against D034–D037.
```mermaid
sequenceDiagram
 participant A as Initiator
 participant C as Chat / Supabase
 participant R as Runtime Edge
 participant D as Authoritative DB
 participant K as Common Core
 participant B as Other member
 A->>C: Send with operation ID
 C->>D: Authenticated message RPC
 D-->>A: ACK (stored, not read)
 D-->>B: Authorized CDC delta
 A->>R: Manual goal / explicit local draft consent
 R->>D: Auth actor / scope / revision
 D-->>A: Private draft or proposal receipt
 B->>R: Own accept / decline (creation policy)
 R->>D: Transaction + receipt + revision notice
 loop Relevant collaboration inputs
  A->>R: Own private / share / withdraw
  R->>D: Authorized command
  D-->>R: New version / receipt
  D-->>B: Group event seq, proposal ID, revision
  Note over B,R: Current list invalidation is group-wide, not precise delta
  B->>R: Authorized list / round read
  R->>D: Load + claim fenced preview
  R->>K: Compute common authorized result when lease acquired
  K-->>R: Feasible / conditional / unknown / bounded-infeasible
  R->>D: Verify and publish only current key
  R-->>B: Individual legal projection / inquiry
 end
 A->>R: Select exact digest
 B->>R: Own confirmation / refusal
 R->>D: Same-version validation
 A->>R: Own fulfillment report / dispute
 B->>R: Own fulfillment report / dispute
 R->>D: History / completion or dispute
 Note over A,B: Digital reports are not independent physical delivery evidence; reward intent only
```
[Chat](../../../apps/web/src/Chat.tsx), [Proposals](../../../apps/web/src/CooperationProposals.tsx), [Round](../../../apps/web/src/CooperationRound.tsx), [runtime](../../../packages/social-function-runtime/server.ts), [round host](../../../packages/social-function-runtime/cooperation-round-host.ts), [migration](../../../supabase/migrations/20261213151807_alpha14_personal_transport.sql). A queue timeout and incomplete exact-action traces remain open. Diagram summarizes paths, not all interleavings.
