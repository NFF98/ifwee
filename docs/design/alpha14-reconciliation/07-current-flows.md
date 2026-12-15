# Alpha 1.4 current release overlay — four flows
Pinned 82db11f2829b41a5695c77fdfc541b0e2ca0d687. Read in addition to the historical diagrams 01–04, which remain source-pinned to bbd2631. Do not relabel historical evidence as new acceptance.
## Sequence (D036/D037)
```mermaid
sequenceDiagram
participant U as Actor browser
participant E as Runtime Edge
participant Q as Admission
participant DB as PostgreSQL
participant V as Other actor
U->>DB: Chat send RPC (same client ID)
DB-->>U: Authoritative ACK/seq
DB-->>V: RLS-filtered messages INSERT
V->>DB: Cursor catch-up if missing sequence
U->>E: Cooperation list syncVersion=1
E->>E: Auth /user, verified actor
E->>Q: Bounded read/write admission
Q->>DB: service-only snapshot under group SHARE lock
DB-->>U: cards + seq + active roster + serverNow
U->>E: Explicit input/confirm with revision + operation ID
E->>DB: Load / CAS / preview claim & fence
DB-->>U: ACK
DB-->>V: impact + group seq + proposal revision
V->>V: contiguous active round delta or coalesced snapshot recovery
```
## Business flow
```mermaid
flowchart TD
M[Normal chat - no auto analysis] -->|Explicit selection / manual goal| D[Private draft]
D --> P[Proposal and explicit creation policy]
P -->|Threshold unmet| W[Wait / defer / decline]
P -->|Consent and valid roster| C[Collect voluntary conditions]
C --> S[Private save or explicit share]
S --> G[Gap and verified bounded plan]
G -->|Unknown / insufficient data| I[Authorized discovery or stop]
I --> C
G -->|Feasible witness| R[Actor-specific same-version plan]
R -->|Explicit confirm by affected people| F[Fulfillment report]
F --> H[Digital completion; human outcome separate]
R -->|Revision changed / withdraw| C
```
## Data flow
```mermaid
flowchart LR
UI[Browser] -->|JWT + typed intent| E[Edge verified actor]
UI -->|Auth-bound RPC| M[(Messages / groups / profiles)]
E --> Q[Per-isolate bounded queue]
Q --> P[(Private proposal / votes / inputs / receipts)]
Q --> K[(Reviewed registry / grants)]
P --> K2[(Preview lease and immutable current result)]
K --> K2
K2 --> E
E -->|Only authorized projection| UI
P --> O[(Scoped cooperation notice)]
M --> C[Realtime RLS]
O --> C
C --> UI
```
## Screen transition
```mermaid
flowchart LR
L[Auth / recovery] --> H[Group list]
H --> A[Account settings]
H --> F[Contacts]
F --> D[Accepted-pair direct chat]
H --> G[Group chat]
G --> S[Group settings / governance]
G --> T[Message search / own unread and mute]
G --> P[Explicit proposal editor]
P --> C[Consent card]
C --> R[Cooperation round]
R --> I[Private / share / withdraw]
I --> W[Preview and confirm]
W --> Y[Fulfill / dispute / history]
S --> G
R --> G
```
Sources: [apps/web/src/App.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/App.tsx), [apps/web/src/Chat.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/Chat.tsx), [apps/web/src/CooperationProposals.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationProposals.tsx), [apps/web/src/CooperationRound.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/CooperationRound.tsx), [apps/web/src/use-cooperation-read.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/use-cooperation-read.ts), [packages/social-function-runtime/server.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts), [supabase/sql/alpha14-cooperation-sync.draft.sql](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/supabase/sql/alpha14-cooperation-sync.draft.sql). All diagrams summarize main paths; error/expiry/replay/roster/reconnect/security alternate flows require per-case verification. 
