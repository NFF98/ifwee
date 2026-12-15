# Alpha 1.4 — Data Flow AS-IS
> Read-only AS-IS review draft, 2026-12-15. Source pinned to `bbd2631d286b8111cb2443117c5f4d5c38a95e92`. Not a new approved spec, release, or acceptance claim. A queue-fix branch is separate. Original 1.3 documents and approved SSOT retained; reconcile against D034–D037.
```mermaid
flowchart LR
 U[Authenticated browser] -->|public key + session token| A[Auth /user]
 U -->|message / group RPC| P[(Authoritative PostgreSQL)]
 U -->|POST ifwee-runtime| E[Edge Runtime V7]
 A --> E
 E --> L[Per-isolate bounded admission]
 L -->|allowlisted RPC; server actor| P
 P -->|authorized shared input| K[Common Core]
 K -->|validated result / revision key| P
 P -->|RLS message CDC and cooperation notice| U
 P -->|authorized actor-specific view| E
 E --> U
 F[Factory candidate / separate attestation / human approval] --> P
 P -->|approved versions only| K
```
Authoritative data remains in existing PostgreSQL stores; common preview lease and actor-private projection are distinct. Events contain proposal ID/revision, not full common delta; group list fanout is a confirmed source gap. No private fields broadcast. [backend](../../../apps/web/src/backend.ts), [runtime API](../../../apps/web/src/runtime-api.ts), [Edge](../../../supabase/functions/ifwee-runtime/index.ts), [admission](../../../supabase/functions/ifwee-runtime/admission.ts), [transport SQL](../../../supabase/migrations/20261213151807_alpha14_personal_transport.sql). Complete deployed DB/permission inventory remains open.
