# Alpha 1.4 Factory review packet (2026-12-14)

Status: NEEDS_REVIEW; not a published asset, not a product acceptance pass.
This packet uses a new manual ChatGPT batch response to a synthetic requirement only; no API call, no private conversations, no paid service, no claim of genuine end-user submission. V1 repeats the existing bounded resource-policy design; V2 changes only openOptions to distinguish version-pinning behavior. These are policy candidates, not new universal semantic capabilities or an optimized mathematical solution.

Synthetic requirement: Given a shared resource gap, explore only authorized opportunities using existing deterministic runtime, limit questions to four, stop new exploration with 15 minutes remaining, and cap visible suggested options at one (V1) or two (V2). questionCost=8 is the existing provisional cost weight, not a measured user preference. The new version must not change existing pinned rounds. Actual runtime question budget, consent and stop behavior must be verified with independent witnesses before publication. A cap of four does not imply four questions should always be asked.

## Previously reported evidence — UNVERIFIED
The earlier statement that the Python validator was executed and that 2/2 candidates and 20/20 negative mutations passed was unsupported. The original JSON reports are retained for audit only, marked UNVERIFIED by this notice, and must not be used as independent evidence. Reproduce the script and retain its actual output. No human review or product acceptance implied.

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
Original V2 (openOptions 2) is superseded as a test candidate, not deleted: resource discovery emits at most one suggestion, so V1 and that V2 have the same observable behavior. Use v2-revised.raw.json (openOptions 1, minRemainingMinutes 30) and schema-report-revised.json. The selected candidate files and schema are available for independent reproduction; no Python execution receipt was established. The V2 policy is a deliberately different test bound, not a measured optimum.

math-report.json is an earlier unsupported report, not evidence of an executed Node oracle. The source Git blob was checked, but the algorithm was not executed. Counts of 972 tables, 4860 decisions, seven boundary checks and claimed zero mismatches are unverified until an actual run. Reproduce with node --experimental-strip-types scripts/alpha14-factory-oracle.mjs on the pinned source. Retain actual stdout and exit status; do not count offline verification as a product acceptance case.

The scoped SQL draft now requires exact administrator-confirmed QA member UUID arrays and pins the approved group owner, roster and roster revision. The account naming rule is supplementary only. No live DDL, publication, reviewer or grant. Still needs actual isolated database restore, migration syntax/execution, independent behavior checks (including V1 open versus V2 stopped when 15–30 minutes remain), and explicit human approval. This environment has no PostgreSQL server/client to execute the draft; do not treat source readback as a SQL test. Group membership changes, cross-group control, stale versions, direct ordinary-role rejection and no egress are still product-level witnesses to collect.
