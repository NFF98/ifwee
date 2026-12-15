# Alpha 1.4 actual API and database catalog (B, observed)
Source 82db11f2829b41a5695c77fdfc541b0e2ca0d687; Alpha-only project; schema metadata read on 2026-12-15. AS-IS review, not approved change to SSOT. No business rows, credentials, tokens or account details queried. Public RPC grants are catalog evidence, not a proof of every internal authorization path. Edge V8 JWT=true separately observed in deployment.
## Public RPCs (28 signatures)
| RPC | Parameters | anon execute | authenticated execute | service execute | Security definer | Source |
|---|---|---|---|---|---|---|
| ifwee_chat_preference | `p_group uuid, p_read bigint, p_muted boolean` | no | yes | yes | no | [apps/web/src/MessageTools.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/MessageTools.tsx) |
| ifwee_cooperation | `p_actor uuid, p_action text, p_args jsonb` | no | no | yes | no | [packages/social-function-runtime/cooperation-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-host.ts) |
| ifwee_cooperation_analysis | `p_actor uuid, p_action text, p_args jsonb` | no | no | yes | no | [packages/social-function-runtime/cooperation-analysis.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-analysis.ts) |
| ifwee_cooperation_round | `p_actor uuid, p_action text, p_args jsonb` | no | no | yes | yes | [packages/social-function-runtime/cooperation-round-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-round-host.ts) |
| ifwee_cooperation_snapshot | `p_actor uuid, p_group uuid` | no | no | yes | yes | [packages/social-function-runtime/cooperation-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-host.ts) |
| ifwee_create_group | `p_name text` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_create_invite | `p_group_id uuid, p_expires_hours integer` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_factory_discovery | `p_actor uuid, p_action text, p_version uuid, p_payload jsonb` | no | no | yes | yes | [packages/social-function-runtime/factory-admin.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/factory-admin.ts) |
| ifwee_factory_function | `p_actor uuid, p_kind text, p_action text, p_candidate uuid, p_payload jsonb` | no | no | yes | yes | [packages/social-function-runtime/factory-admin.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/factory-admin.ts) |
| ifwee_friendship | `p_target uuid, p_action text` | no | yes | yes | no | [apps/web/src/Contacts.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/Contacts.tsx) |
| ifwee_graph_batch | `p_actor uuid, p_action text, p_args jsonb` | no | no | yes | no | [packages/social-function-runtime/graph-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/graph-host.ts) |
| ifwee_graph_factory | `p_actor uuid, p_action text, p_args jsonb` | no | no | yes | no | [packages/social-function-runtime/graph-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/graph-host.ts) |
| ifwee_group_governance | `p_group uuid, p_action text, p_target uuid` | no | yes | yes | no | [apps/web/src/GroupMembers.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/GroupMembers.tsx) |
| ifwee_leave_group | `p_group_id uuid` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_list_messages | `p_group_id uuid, p_after_seq bigint, p_limit integer` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_preview_invite | `p_token text` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_profile | `p_display_name text` | no | yes | yes | no | [apps/web/src/AccountSettings.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/AccountSettings.tsx) |
| ifwee_redeem_invite | `p_token text` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_revoke_invite | `p_invite_id uuid` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_round_preview | `p_actor uuid, p_group uuid, p_round uuid, p_revision integer, p_attempts integer, p_knowledge uuid, p_key text, p_valid_until bigint, p_generation bigint, p_result jsonb` | no | no | yes | no | [packages/social-function-runtime/cooperation-round-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/cooperation-round-host.ts) |
| ifwee_runtime_catalog | `p_actor uuid, p_group uuid` | no | no | yes | no | [packages/social-function-runtime/server.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts) |
| ifwee_runtime_commit | `p_actor uuid, p_id uuid, p_operation uuid, p_hash text, p_expected bigint, p_members jsonb, p_state jsonb, p_result jsonb` | no | no | yes | no | [packages/social-function-runtime/server.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts) |
| ifwee_runtime_create | `p_actor uuid, p_group uuid, p_version uuid, p_id uuid, p_deadline_ms bigint` | no | no | yes | no | [packages/social-function-runtime/server.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts) |
| ifwee_runtime_create_derived | `p_actor uuid, p_group uuid, p_version uuid, p_id uuid, p_deadline_ms bigint, p_spec jsonb` | no | no | yes | no | [packages/social-function-runtime/server.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts) |
| ifwee_runtime_load | `p_actor uuid, p_id uuid, p_operation uuid` | no | no | yes | no | [packages/social-function-runtime/server.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/server.ts) |
| ifwee_search_messages | `p_group uuid, p_query text, p_before bigint` | no | yes | yes | no | [apps/web/src/MessageTools.tsx](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/MessageTools.tsx) |
| ifwee_send_message | `p_group_id uuid, p_client_message_id uuid, p_body text` | no | yes | yes | no | [apps/web/src/backend.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/apps/web/src/backend.ts) |
| ifwee_typed_runtime | `p_actor uuid, p_action text, p_args jsonb` | no | no | yes | yes | [packages/social-function-runtime/typed-host.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/typed-host.ts) |
## Edge action admission inventory (45 names)
Source [packages/social-function-runtime/request-metrics.ts](https://github.com/NFF98/ifwee/blob/82db11f2829b41a5695c77fdfc541b0e2ca0d687/packages/social-function-runtime/request-metrics.ts) and server router. Routing column is a family mapping, not a complete payload/return schema proof. factory evidence switches to foreground_read; input private/share/withdraw and vote variants are separately classified.
| Action | Lane | Category | RPC / operation family |
|---|---|---|---|
| catalog | runtime | read | ifwee_runtime_catalog |
| get | runtime | read | ifwee_runtime_load |
| typed_catalog | runtime | read | ifwee_typed_runtime |
| typed_get | runtime | read | ifwee_typed_runtime |
| cooperation_list | runtime | read | ifwee_cooperation; syncVersion=1 → ifwee_cooperation_snapshot |
| cooperation_members | runtime | foreground_read | ifwee_cooperation |
| cooperation_check_goal | runtime | foreground_read | local validated composition assessment |
| create | runtime | write | ifwee_runtime_create |
| create_derived | runtime | write | ifwee_runtime_create_derived |
| command | runtime | write | ifwee_runtime_load + ifwee_runtime_commit |
| typed_create | runtime | write | ifwee_typed_runtime |
| typed_command | runtime | write | ifwee_typed_runtime |
| cooperation_propose | runtime | write | ifwee_cooperation |
| cooperation_respond | runtime | write | ifwee_cooperation |
| cooperation_cancel | runtime | write | ifwee_cooperation |
| cooperation_round_get | solver | read | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_input | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_answer | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_defer | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_select | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_confirm | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_refuse | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_fulfill | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_dispute | solver | write | ifwee_cooperation_round; preview RPC as required |
| cooperation_round_reward | solver | write | ifwee_cooperation_round; preview RPC as required |
| graph_catalog | factory | read | ifwee_graph_factory; job path may use graph_batch |
| graph_get | factory | read | ifwee_graph_factory; job path may use graph_batch |
| graph_batch_list | factory | read | ifwee_graph_batch |
| graph_memory_list | factory | read | ifwee_graph_factory; job path may use graph_batch |
| cooperation_analysis_status | factory | read | ifwee_cooperation_analysis |
| graph_session | factory | foreground_read | ifwee_graph_factory; job path may use graph_batch |
| graph_start | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_start_reviewed | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_start_job | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_answer | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_revise_slot | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_create | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_command | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_batch_submit | factory | write | ifwee_graph_batch |
| graph_memory_save | factory | write | ifwee_graph_factory; job path may use graph_batch |
| graph_memory_revoke | factory | write | ifwee_graph_factory; job path may use graph_batch |
| cooperation_analysis_start | factory | write | ifwee_cooperation_analysis |
| cooperation_analysis_revoke | factory | write | ifwee_cooperation_analysis |
| factory_discovery | factory | write | ifwee_factory_discovery |
| factory_function | factory | write | ifwee_factory_function |
## Actual application tables (44)
| Table | RLS | anon read any column | authenticated read any column | authenticated write any column/table | service read any column |
|---|---|---|---|---|---|
| ifwee_private.chat_preferences | yes | no | no | no | no |
| ifwee_private.chat_sequences | yes | no | no | no | no |
| ifwee_private.cooperation_analysis_jobs | yes | no | no | no | no |
| ifwee_private.cooperation_discovery_approvals | yes | no | no | no | no |
| ifwee_private.cooperation_discovery_channels | yes | no | no | no | no |
| ifwee_private.cooperation_discovery_versions | yes | no | no | no | no |
| ifwee_private.cooperation_proposal_operations | yes | no | no | no | no |
| ifwee_private.cooperation_proposals | yes | no | no | no | no |
| ifwee_private.cooperation_reward_intents | yes | no | no | no | no |
| ifwee_private.cooperation_round_inputs | yes | no | no | no | no |
| ifwee_private.cooperation_round_operations | yes | no | no | no | no |
| ifwee_private.cooperation_votes | yes | no | no | no | no |
| ifwee_private.discovery_factory_authorities | yes | no | no | no | no |
| ifwee_private.discovery_factory_group_grants | yes | no | no | no | no |
| ifwee_private.discovery_factory_submissions | yes | no | no | no | no |
| ifwee_private.factory_qa_scopes | yes | no | no | no | no |
| ifwee_private.friendships | yes | no | no | no | no |
| ifwee_private.function_factory_reviews | yes | no | no | no | no |
| ifwee_private.graph_batch_jobs | yes | no | no | no | no |
| ifwee_private.graph_grants | yes | no | no | no | no |
| ifwee_private.graph_instances | yes | no | no | no | no |
| ifwee_private.graph_memories | yes | no | no | no | no |
| ifwee_private.graph_sessions | yes | no | no | no | no |
| ifwee_private.graph_versions | yes | no | no | no | no |
| ifwee_private.group_tier_limits | yes | no | no | no | no |
| ifwee_private.owner_transfers | yes | no | no | no | no |
| ifwee_private.round_previews | yes | no | no | no | no |
| ifwee_private.typed_grants | yes | no | no | no | no |
| ifwee_private.typed_instances | yes | no | no | no | no |
| ifwee_private.typed_operations | yes | no | no | no | no |
| ifwee_private.typed_versions | yes | no | no | no | no |
| ifwee_private.user_blocks | yes | no | no | no | no |
| public.action_instances | yes | no | no | no | yes |
| public.action_results | yes | no | no | no | yes |
| public.events | yes | no | no | no | yes |
| public.function_versions | yes | no | no | no | no |
| public.generation_requests | yes | no | no | no | no |
| public.group_members | yes | no | yes | no | yes |
| public.groups | yes | no | yes | no | yes |
| public.ifwee_cooperation_events | yes | no | yes | no | yes |
| public.invites | yes | no | no | no | yes |
| public.messages | yes | no | yes | no | yes |
| public.profiles | yes | no | yes | no | yes |
| public.template_group_grants | yes | no | no | no | no |
Exact column types, nullability, PK/FK/unique definitions in [catalog.json](06-live-catalog.json). Check constraints, function bodies, indexes, and grants inside nested security-definer handlers still require full inspection.
## Actual public policies
- group_members.member_self: SELECT authenticated USING `((user_id = ( SELECT auth.uid() AS uid)) AND (status = 'active'::text))`
- groups.groups_member: SELECT authenticated USING `ifwee_private.is_member(id)`
- ifwee_cooperation_events.cooperation_events_member: SELECT authenticated USING `ifwee_private.is_member(group_id)`
- messages.messages_member: SELECT authenticated USING `ifwee_private.is_member(group_id)`
- profiles.profile_self: SELECT authenticated USING `(id = ( SELECT auth.uid() AS uid))`
Realtime publication: ifwee_cooperation_events, messages. D036 authoritatively sequenced messages and scoped cooperation notices, no private-input payload. Verify revocation during an already subscribed real client separately.
## Reconciliation findings
- API_CONTRACT retains planned REST endpoints; actual client directly calls 13 authenticated RPCs and 15 service-only RPCs through Edge. The new opt-in list response carries sync metadata; old list remains compatible. Document versioned contract without renaming actual endpoints.
- DATABASE_SCHEMA retains historical names and older broadcast/poll descriptions. Current source and actual catalog establish one DB authority; use actual table names rather than adding duplicates. Public groups/profiles have limited column grants; group_members is self-only, roster projection via governance or cooperation RPC. RLS does not establish field-level privacy by itself.
- New SQL exists in approved release source as draft filename and applied remotely as alpha14_reviewed_cooperation_sync. Record migration history into release provenance; do not apply again.
- D037 default concurrency unchanged; priority waiting, no proof sustainable capacity yet. End-to-end live test and queue telemetry must be obtained before accepting.
- Real account email / expiry, avatar, deletion, attachments, report handling, recipient-level reads and external push remain explicit gaps. No fake human review or live AI enabling.
