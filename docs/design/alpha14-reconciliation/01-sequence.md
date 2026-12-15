# 01 · Sequence — Alpha 1.4
> Current AS-IS source: `82db11f2829b41a5695c77fdfc541b0e2ca0d687` · Alpha Runtime Edge · 2026-12-15. Source audit, not a product PASS or new approved SSOT. Historical V7 diagrams remain in commit fc2e22e. [Catalog](05-api-db-current.md) · [45 Edge contracts](08-edge-operation-contracts.md).


![IFWEE Alpha 1.4 — 01-sequence](images/01-sequence.svg)

[開啟獨立向量圖](images/01-sequence.svg)

<details><summary>Mermaid 原始碼</summary>

```mermaid
sequenceDiagram
 participant A as Actor A / browser
 participant B as Actor B / browser
 participant R as Runtime Edge
 participant Q as Admission
 participant D as DB / RLS
 participant K as Common Core
 A->>D: Chat send (verified session + clientMessageId)
 D-->>A: ACK with message ID and seq
 D-->>B: Authorized message INSERT
 alt missing ACK or sequence
  A->>D: Retry same ID or cursor catch-up
  B->>D: Cursor page (ordered, deduplicated)
 else ordinary chat
  Note over A,B: Stored ACK is not recipient read
 end
 A->>R: Explicit local draft / manual proposal
 R->>R: Verify Auth /user; validate request
 alt invalid actor or scope
  R-->>A: 401 / 403; no success
 else authenticated action
  R->>Q: Classify lane and read/write category
  alt queue timeout or capacity
   Q-->>A: 429 + Retry-After; keep uncertain operation
  else admitted
   Q->>D: Service-only RPC, verified actor
   D-->>A: Authorized result / receipt
  end
 end
 B->>R: Consent accept or decline
 R->>D: Proposal transaction and revision
 A->>R: Private save / share / withdraw
 R->>D: CAS expected revision + private revision + operation ID
 alt rejected or conflicting write
  R-->>A: Definite error or retryable unknown outcome
 else committed write
  D-->>A: Receipt; require snapshot at ACK floor
  D-->>B: RLS notice seq, proposal ID, revision, impact
  alt contiguous active round-only notice
   B->>B: Overlay revision, invalidate relevant round
  else roster / gap / unknown / lifecycle / reconnect
   B->>R: Coalesced versioned list snapshot
   R->>D: Group SHARE lock; cards + cursor + roster + serverNow
   D-->>B: Authorized snapshot; paced follow-up if queued
  end
 end
 B->>R: Round read
 R->>D: Load current authorized state; claim preview lease
 alt valid cached preview
  D-->>R: Current common result
 else claim granted
  R->>K: Solve authorized shared constraints with budget
  K-->>R: Witness or bounded/unknown result
  R->>D: Publish under generation/key fence
 else pending or fence lost
  R-->>B: Pending; retry boundedly
 end
 R-->>B: Actor view, own question only
 A->>R: Select exact plan digest
 B->>R: Own confirm / refuse
 R->>D: Validate current version, participant and digest
 A->>R: Own fulfill / dispute
 B->>R: Own fulfill / dispute
 R->>D: Record history / completion / dispute
 Note over A,B: Digital report is not independent physical achievement
```

</details>

Sources: [apps/web/src/Chat.tsx L57](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/Chat.tsx#L57), [apps/web/src/CooperationProposals.tsx L157](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationProposals.tsx#L157), [apps/web/src/CooperationRound.tsx L48](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationRound.tsx#L48), [apps/web/src/use-cooperation-read.ts L43](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/use-cooperation-read.ts#L43), [packages/social-function-runtime/server.ts L79](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts#L79), [packages/social-function-runtime/cooperation-round-host.ts L163](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-round-host.ts#L163), [supabase/sql/alpha14-cooperation-sync.draft.sql L1](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/supabase/sql/alpha14-cooperation-sync.draft.sql#L1).
Limits: main and recovery branches summarized; actual round reads still subject to revision/privateRevision floors, pending and retry limits. Queue reserves waiting positions, not a guaranteed active slot. Continuous invalidation/starvation, 30-person contention and latency need real APP evidence. Revocation clears view on definite denial; an already subscribed revoked client's behavior remains a live gate.
