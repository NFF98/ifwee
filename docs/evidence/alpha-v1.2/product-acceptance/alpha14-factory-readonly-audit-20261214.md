# Alpha 1.4 Factory read-only audit — 2026-12-14 UTC

Scope: isolated Alpha project qrvevcevnadlbytapakx, Edge V5 ACTIVE with verify_jwt=true, deployed frontend 4fcbdbc73d66ee8e0dd4bdf07067a5daa179e942. No data mutation, approval, grant, migration, new service or model call. This is supplemental engineering evidence, not a PASS substitution for TC041/043–050, TC086 or TC090.

## Observations
- cooperation_discovery_versions: zero rows; no active approved discovery channel demonstrated.
- graph_batch_jobs: four queued, zero candidate and zero report among those four.
- DB metadata: anon/authenticated/service_role lack EXECUTE on private approve_cooperation_discovery, graph_batch_claim, graph_batch_review, graph_batch_publish and publish_reviewed_graph. Public ifwee_cooperation_round, ifwee_graph_batch and ifwee_graph_factory only granted to service_role of those three roles.
- RLS enabled and no SELECT granted to anon/authenticated; no INSERT/UPDATE/DELETE granted to authenticated/service_role on cooperation_discovery_approvals, cooperation_discovery_channels, cooperation_discovery_versions, cooperation_round_inputs, graph_batch_jobs and graph_versions.
- Deployed Edge bundle: 36 files inspected. Explicit fetch sites observed only in supabase/functions/ifwee-runtime/index.ts (project Auth /user and PostgREST RPC); a type-only local import is not an outbound network request. This is static dependency evidence; not a network egress capture and not conclusive evidence for DB/server-side behavior.

## Remaining evidence (do not auto-approve)
- TC041, TC046, TC049: isolated real approved v1/v2, cross-group reuse, immutable version pin and revocation history. Current discovery channel selects by goal_kind, not QA group; do not activate a global rule for the sole purpose of a test without explicit isolation and reviewer approval.
- TC043, TC044, TC045, TC048: independent candidate validation, authorized human approval, actual ordinary member rejection, compare before/after registry and existing instance. Privilege metadata alone does not pass these.
- TC047: combine actual browser evidence, deployed bundle audit and independent server-side egress evidence; current static audit is partial.
- TC050: the existing composition wire shape contains items/tasks/time but no money budget or cost port; activity has cost constraints separately. Do not claim that a single mixed resource/time/task/budget goal is supported or represent a cost as an unrelated resource. A batch-generated candidate must preserve all four constraints, or explicitly report unsupported. Typed factory CLI supports offline needs_review only; it is not a complete generalized approval/publication workflow.
- TC086/TC090: add independent real authorized and outsider user tests, private projection and identity audit. Metadata above is a starting point.

Reproduction: read-only pg_proc + pg_namespace with has_function_privilege for the above roles/functions; pg_class + pg_namespace with relrowsecurity and has_table_privilege for the above tables; count graph_batch_jobs by status and candidate/report presence; count discovery versions and approvals by goal_kind. Use existing connected Alpha admin account, no credentials or row contents recorded.

No acceptance denominator or existing assertion changed. Human reviewer/independent oracle and isolated publication procedure are still required by AI_FACTORY.md and FUNCTION_REGISTRY.md. Never use manually approved fixtures as proof of a real generated/published candidate.
