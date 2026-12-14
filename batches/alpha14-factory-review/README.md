# Alpha 1.4 Factory review packet (2026-12-14)

Status: NEEDS_REVIEW; not a published asset, not a product acceptance pass.
This packet uses a new manual ChatGPT batch response to a synthetic requirement only; no API call, no private conversations, no paid service, no claim of genuine end-user submission. V1 repeats the existing bounded resource-policy design; V2 changes only openOptions to distinguish version-pinning behavior. These are policy candidates, not new universal semantic capabilities or an optimized mathematical solution.

Synthetic requirement: Given a shared resource gap, explore only authorized opportunities using existing deterministic runtime, limit questions to four, stop new exploration with 15 minutes remaining, and cap visible suggested options at one (V1) or two (V2). questionCost=8 is the existing provisional cost weight, not a measured user preference. The new version must not change existing pinned rounds. Actual runtime question budget, consent and stop behavior must be verified with independent witnesses before publication. A cap of four does not imply four questions should always be asked.

## Executed evidence
The existing independent schema (Git blob 6bf0b1f40d1f56680c87d4406896743c0e8425ba) was copied byte-for-byte, verified by Git blob hash, then checked using Python jsonschema Draft202012. Both candidate files passed; all 20 malformed candidate variants were rejected. The candidate, verifier and report Git blobs were read back and match the executed local bytes. See schema-report.json. Structural evidence only; not independent mathematical behavior or human review.

Reproduce from test branch (existing Python/jsonschema dependency):
```
python scripts/alpha14-factory-review.py schemas/alpha-discovery-policy.schema.json batches/alpha14-factory-review/v1.raw.json batches/alpha14-factory-review/v2.raw.json
```

## Isolation blocker and scope design
Live Alpha has 127 Auth accounts, 100 matching the current synthetic QA naming convention and 27 not matching; 454 groups, 189 with all recorded member accounts matching that convention. These are aggregate naming checks, not a determination of anyone's real identity. Existing discovery activation selects a global channel by goal_kind; no approved version exists. Do not activate a candidate globally solely for tests.
scoped-publication.draft.sql is an additive migration proposal only, not executed or syntax/runtime verified. Use the existing Supabase CLI migration-new workflow and verified backup/restore gate before applying. An explicitly authorized admin must match each group and its roster against actual known QA identities from the secure test pool, not infer authorization from an email pattern. Keep that private list out of Git. Test the draft on an isolated restore; confirm RLS/grants, exact owner of trigger path, lock behavior, normal-group noninterference and no change to old versions. No candidate approval as part of migration.

## Full product witness sequence
1. Create dedicated real QA groups A/B plus control C; select only A/B for scoped publication. Verify group IDs and current member IDs against the existing test pool. Freeze deployment and independent behavioral expectations first.
2. Stage candidate V1 as pending without approval; real ordinary member approval and use attempt must be rejected with no state mutation (TC043/044). Retain source hash and independent validation hash. Run malformed input through the actual factory validator (TC048); the executed structural report alone does not close it.
3. Founder/authorized human reviews exact V1 content, mathematical behavior, bounds, and explicit A/B scope; explicit approval separate from generation (TC045). Verify approval record and database-generated content hash. Never record a fake reviewer.
4. Browser creates same resource round in A and B; both see V1 ID/hash and complete a cooperation round. Control C must remain unaffected (TC041). Collect independent server egress evidence plus browser restriction for TC047; the prior static audit is supplemental only.
5. Independently validate and obtain separate human approval for V2. New A/B rounds pin V2, pre-existing V1 round keeps V1 and same plan/confirmation (TC046).
6. Revoke V1 under human authorization; no new round may use it, old history remains as required by TC049. Restore test channel state per explicit scoped cleanup policy without deleting historical evidence.
7. TC050: submit a synthetic request combining seats, delegated task, time and budget via the real product. Current CompositionGoal lacks a currency/cost constraint while activity has separate caps; emit explicit unsupported result rather than fabricating a mixed plan. Human reviewer verifies all four requested constraints accounted for and no silent dropping; no claim this capability is implemented. Do not hand-code a scenario card.
8. Preserve original acceptance denominator and status until actual assertions and required human evidence exist. Run remaining cases as a batch, then same-version 100. No change to main or currently pinned release source from this packet.

Open: mathematical oracle/behavior evidence, isolated restore and migration review, staging, actual authorized review, product execution, and revocation. No live writes or publications were made.

## Subsequent verified review
Original V2 (openOptions 2) is superseded as a test candidate, not deleted: resource discovery emits at most one suggestion, so V1 and that V2 have the same observable behavior. Use v2-revised.raw.json (openOptions 1, minRemainingMinutes 30) and schema-report-revised.json. Both selected candidate byte hashes and existing schema Git blob were independently reproduced in Python; 20/20 malformed variants rejected. The V2 policy is a deliberately different test bound, not a measured optimum.

math-report.json records actual offline Node execution against adaptive-policy.ts whose exact Git blob was verified (764cb97ef9817fda5bbbd5450631595d53c101cf). The independent truth-table oracle enumerated 972 capacity/target tables with 0–4 turns (4860 decisions), and seven budget/availability/deadline boundary checks; no mismatch. Immediate binary responses, 1–4 eligible members, capacities 1–3, equal cost 8, no nonresponse, concurrency, identity, mixed goals, live product or 30-person claim. This is a supplemental mathematical witness; no product acceptance statuses change. Reproduce with node --experimental-strip-types scripts/alpha14-factory-oracle.mjs on the pinned source.

The scoped SQL draft now requires exact administrator-confirmed QA member UUID arrays and pins the approved group owner, roster and roster revision. The account naming rule is supplementary only. No live DDL, publication, reviewer or grant. Still needs actual isolated database restore, migration syntax/execution, independent behavior checks (including V1 open versus V2 stopped when 15–30 minutes remain), and explicit human approval. This environment has no PostgreSQL server/client to execute the draft; do not treat source readback as a SQL test. Group membership changes, cross-group control, stale versions, direct ordinary-role rejection and no egress are still product-level witnesses to collect.
