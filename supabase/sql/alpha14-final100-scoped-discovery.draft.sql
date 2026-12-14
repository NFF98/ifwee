-- Review on an isolated restore and materialize with supabase migration new.
-- This draft creates no actors, candidates, approvals or grants.
begin;

create table ifwee_private.discovery_factory_authorities (
 actor_id uuid not null references auth.users(id) on delete cascade,
 capability text not null check (capability in ('stage','attest','approve','revoke','evidence')),
 primary key (actor_id,capability)
);
-- Provision only after the authorized operator checks each UUID against the private QA pool.
create table ifwee_private.factory_qa_scopes (
 group_id uuid not null,
 owner_id uuid not null,
 roster_revision bigint not null check (roster_revision>=0),
 member_ids uuid[] not null check (cardinality(member_ids) between 1 and 30 and owner_id=any(member_ids)),
 verified_by uuid not null,
 verified_at timestamptz not null default clock_timestamp(),
 primary key (group_id,roster_revision)
);
create table ifwee_private.discovery_factory_submissions (
 version_id uuid primary key references ifwee_private.cooperation_discovery_versions(id),
 raw_source text not null check (octet_length(raw_source) between 1 and 4096),
 staged_by uuid not null,
 staged_at timestamptz not null default clock_timestamp(),
 manifest text check (octet_length(manifest) between 1 and 4096),
 verifier_id uuid,
 verified_at timestamptz,
 evidence_hash text generated always as (encode(extensions.digest(manifest,'sha256'),'hex')) stored,
 scope_hash text check (scope_hash ~ '^[0-9a-f]{64}$'),
 revoked_by uuid,
 check ((manifest is null)=(verifier_id is null) and (manifest is null)=(verified_at is null)),
 check (verifier_id is distinct from staged_by)
);
-- Each row is the exact scope reviewed for one version. Unrelated channels are untouched.
create table ifwee_private.discovery_factory_group_grants (
 version_id uuid not null references ifwee_private.cooperation_discovery_approvals(version_id),
 group_id uuid not null,
 owner_id uuid not null,
 roster_revision bigint not null check (roster_revision >= 0),
 roster uuid[] not null check (cardinality(roster) between 1 and 30 and owner_id=any(roster)),
 primary key (group_id,version_id)
);
alter table ifwee_private.discovery_factory_authorities enable row level security;
alter table ifwee_private.factory_qa_scopes enable row level security;
alter table ifwee_private.discovery_factory_submissions enable row level security;
alter table ifwee_private.discovery_factory_group_grants enable row level security;
revoke all on ifwee_private.discovery_factory_authorities,ifwee_private.factory_qa_scopes,ifwee_private.discovery_factory_submissions,
 ifwee_private.discovery_factory_group_grants from public,anon,authenticated,service_role;

-- Parse raw UTF-8 JSON before jsonb discards duplicate keys. The input cap also bounds this walk.
create function ifwee_private.factory_json(p_raw text,p_limit integer) returns jsonb
language plpgsql immutable set search_path='' as $$
declare value json;
begin
 if p_raw is null or octet_length(p_raw) not between 1 and p_limit then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 value:=p_raw::json;
 if json_typeof(value)<>'object' or exists (
  with recursive nodes(doc) as (
   select value
   union all
   select child.doc from nodes cross join lateral (
    select e.value as doc from json_each(case when json_typeof(nodes.doc)='object' then nodes.doc else '{}'::json end) e
    union all
    select e.value from json_array_elements(case when json_typeof(nodes.doc)='array' then nodes.doc else '[]'::json end) e
   ) child
  )
  select from nodes where exists (
   select from json_each(case when json_typeof(nodes.doc)='object' then nodes.doc else '{}'::json end) e
   group by e.key having count(*)>1
  )
 ) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 return value::jsonb;
exception when data_exception then raise exception 'INVALID_INPUT' using errcode='22023';
end $$;

create function ifwee_private.lock_factory_scope(p_scope jsonb) returns uuid[]
language plpgsql set search_path='' as $$
declare v_group_ids uuid[]; actual_scope jsonb;
begin
 if jsonb_typeof(p_scope) is distinct from 'object' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select array_agg(key::uuid order by key::uuid) into v_group_ids from jsonb_object_keys(p_scope) as k(key);
 if v_group_ids is null or cardinality(v_group_ids) not between 1 and 8 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 -- Match the lock order of proposals, roster changes and runtime reads.
 perform from public.groups where id=any(v_group_ids) order by id for update;
 select jsonb_object_agg(g.id,jsonb_build_object('ownerId',g.owner_id,'rosterRevision',g.typed_roster_revision::text,'memberIds',r.ids))
 into actual_scope from public.groups g join ifwee_private.factory_qa_scopes qa on qa.group_id=g.id
  and qa.roster_revision=g.typed_roster_revision and qa.owner_id=g.owner_id cross join lateral (
  select array_agg(user_id order by user_id) as ids from public.group_members where group_id=g.id and status='active'
 ) r where g.id=any(v_group_ids) and g.conversation_kind='group' and cardinality(r.ids) between 1 and 30 and g.owner_id=any(r.ids)
  and qa.member_ids=r.ids;
 if actual_scope is distinct from p_scope then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return v_group_ids;
end $$;

-- Reuse the version table's existing spec constraints. Keep staged source and spec immutable
-- even before approval, and prevent publication through the older global admin path.
create function ifwee_private.protect_scoped_discovery() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_table_name='cooperation_discovery_channels' then
  if exists(select from ifwee_private.discovery_factory_submissions where version_id=new.version_id) then
   raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  return new;
 end if;
 if exists(select from ifwee_private.discovery_factory_submissions where version_id=old.id) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 return new;
end $$;
create trigger discovery_factory_source_immutable before update on ifwee_private.cooperation_discovery_versions
 for each row execute function ifwee_private.protect_scoped_discovery();
create trigger discovery_factory_no_global_channel before insert or update on ifwee_private.cooperation_discovery_channels
 for each row execute function ifwee_private.protect_scoped_discovery();

create function public.ifwee_factory_discovery(p_actor uuid,p_action text,p_version uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 candidate ifwee_private.cooperation_discovery_versions%rowtype;
 submission ifwee_private.discovery_factory_submissions%rowtype;
 approval ifwee_private.cooperation_discovery_approvals%rowtype;
 artifact jsonb;
 raw text;
 scope jsonb;
 digest_scope text;
begin
 -- The service-only wrapper takes the actor from the verified Auth session in Edge.
 perform from ifwee_private.discovery_factory_authorities where actor_id=p_actor and capability=p_action for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_version is null or jsonb_typeof(p_payload) is distinct from 'object' then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;

 if p_action='stage' then
  if p_payload - 'source' <> '{}' or jsonb_typeof(p_payload->'source') is distinct from 'string' then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  raw:=p_payload->>'source';
  artifact:=ifwee_private.factory_json(raw,4096);
  if artifact - array['goalKind','version','spec'] <> '{}' or not artifact ?& array['goalKind','version','spec']
   or jsonb_typeof(artifact->'version') is distinct from 'number' or artifact->>'version' !~ '^[1-9][0-9]{0,9}$'
   or artifact->>'goalKind' is null or artifact->>'goalKind' not in ('resource','composition')
   or jsonb_typeof(artifact->'spec') is distinct from 'object'
   or artifact#>'{spec,semanticVersion}' is distinct from '"ifwee-promise-zh-Hant-1"'::jsonb then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  insert into ifwee_private.cooperation_discovery_versions(id,goal_kind,version,spec,source_hash)
  values(p_version,artifact->>'goalKind',(artifact->>'version')::int,artifact->'spec',
   encode(extensions.digest(convert_to(raw,'UTF8'),'sha256'),'hex'))
  on conflict (id) do nothing;
  if found then
   insert into ifwee_private.discovery_factory_submissions(version_id,raw_source,staged_by) values(p_version,raw,p_actor);
  elsif not exists(select from ifwee_private.discovery_factory_submissions
    where version_id=p_version and staged_by=p_actor and raw_source=raw) then
   raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
 elsif p_action='approve' then
  scope:=p_payload->'scope';
  if jsonb_typeof(scope) is distinct from 'object' or p_payload - array['scope','sourceHash','contentHash','evidenceHash'] <> '{}' then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  perform ifwee_private.lock_factory_scope(scope);
 end if;

 if p_action='evidence' then
  if p_payload <> '{}' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  -- Lock for a consistent report across validation, publication and revocation.
  select * into candidate from ifwee_private.cooperation_discovery_versions where id=p_version for share;
 else
  select * into candidate from ifwee_private.cooperation_discovery_versions where id=p_version for update;
 end if;
 select * into submission from ifwee_private.discovery_factory_submissions where version_id=p_version;
 if candidate.id is null or not found then raise exception 'NOT_FOUND' using errcode='P0002'; end if;
 select * into approval from ifwee_private.cooperation_discovery_approvals where version_id=p_version;

 if p_action='attest' then
  if p_payload - 'manifest' <> '{}' or jsonb_typeof(p_payload->'manifest') is distinct from 'string' then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if p_actor=submission.staged_by then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  raw:=p_payload->>'manifest';
  artifact:=ifwee_private.factory_json(raw,4096);
  if artifact - array['contract','sourceHash','contentHash','schemaArtifactHash','behaviorArtifactHash','runtimeArtifactHash','outcome'] <> '{}'
   or artifact->>'contract' is distinct from 'ifwee-discovery-evidence-v1'
   or artifact->>'sourceHash' is distinct from candidate.source_hash
   or artifact->>'contentHash' is distinct from candidate.content_hash
   or artifact->>'outcome' is distinct from 'verified'
   or not coalesce((artifact->'schemaArtifactHash')::text ~ '^"[0-9a-f]{64}"$'
    and (artifact->'behaviorArtifactHash')::text ~ '^"[0-9a-f]{64}"$'
    and (artifact->'runtimeArtifactHash')::text ~ '^"[0-9a-f]{64}"$',false) then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if submission.manifest is null and approval.version_id is null then
   update ifwee_private.discovery_factory_submissions set manifest=raw,verifier_id=p_actor,verified_at=clock_timestamp()
    where version_id=p_version returning * into submission;
  elsif submission.manifest is distinct from raw or submission.verifier_id is distinct from p_actor then
   raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
 elsif p_action='approve' then
  if p_actor=submission.staged_by or p_actor=submission.verifier_id then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if submission.evidence_hash is null or p_payload->>'sourceHash' is distinct from candidate.source_hash
   or p_payload->>'contentHash' is distinct from candidate.content_hash
   or p_payload->>'evidenceHash' is distinct from submission.evidence_hash then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  digest_scope:=encode(extensions.digest(scope::text,'sha256'),'hex');
  if approval.version_id is null then
   insert into ifwee_private.cooperation_discovery_approvals(version_id,reviewer,verification_hash)
    values(p_version,p_actor::text,submission.evidence_hash) returning * into approval;
   insert into ifwee_private.discovery_factory_group_grants(version_id,group_id,owner_id,roster_revision,roster)
    select p_version,g::uuid,(s->>'ownerId')::uuid,(s->>'rosterRevision')::bigint,
     array(select jsonb_array_elements_text(s->'memberIds')::uuid) from jsonb_each(scope) as entry(g,s);
   update ifwee_private.discovery_factory_submissions set scope_hash=digest_scope where version_id=p_version returning * into submission;
  elsif approval.reviewer is distinct from p_actor::text or submission.scope_hash is distinct from digest_scope then
   raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
 elsif p_action='revoke' then
  if p_payload - 'contentHash' <> '{}' or p_payload->>'contentHash' is distinct from candidate.content_hash
   or submission.scope_hash is null or approval.version_id is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if approval.revoked_at is null then
   update ifwee_private.cooperation_discovery_approvals set revoked_at=clock_timestamp()
    where version_id=p_version returning * into approval;
   update ifwee_private.discovery_factory_submissions set revoked_by=p_actor where version_id=p_version returning * into submission;
  end if;
 end if;

 return jsonb_build_object('candidateId',candidate.id,'goalKind',candidate.goal_kind,'version',candidate.version,
  'spec',candidate.spec,'canonicalSpec',candidate.spec::text,'sourceHash',candidate.source_hash,'contentHash',candidate.content_hash,
  'stage',case when approval.revoked_at is not null then 'revoked' when approval.version_id is not null then 'published'
   when submission.manifest is not null then 'validated' else 'needs_review' end,
  'stagedBy',submission.staged_by,'stagedAt',submission.staged_at,'verifierId',submission.verifier_id,'verifiedAt',submission.verified_at,
  'manifest',submission.manifest,'evidenceHash',submission.evidence_hash,'reviewerId',approval.reviewer,
  'approvedAt',approval.approved_at,'revokedAt',approval.revoked_at,'revokedBy',submission.revoked_by,'scopeHash',submission.scope_hash,
  'scope',(select jsonb_object_agg(g.group_id,jsonb_build_object('ownerId',g.owner_id,'rosterRevision',g.roster_revision::text,'memberIds',g.roster))
   from ifwee_private.discovery_factory_group_grants g where g.version_id=p_version));
exception
 when unique_violation then raise exception 'OPERATION_CONFLICT' using errcode='23505';
 when check_violation or not_null_violation or data_exception then raise exception 'INVALID_INPUT' using errcode='22023';
end $$;
revoke all on function ifwee_private.factory_json(text,integer),ifwee_private.lock_factory_scope(jsonb),ifwee_private.protect_scoped_discovery(),
 public.ifwee_factory_discovery(uuid,text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ifwee_factory_discovery(uuid,text,uuid,jsonb) to service_role;

create or replace function ifwee_private.pin_cooperation_discovery() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status='active' and (tg_op='INSERT' or old.status is distinct from 'active') then
  select grant_row.version_id into new.discovery_version
  from public.groups g join ifwee_private.discovery_factory_group_grants grant_row on grant_row.group_id=g.id
  join ifwee_private.cooperation_discovery_approvals approval on approval.version_id=grant_row.version_id
  join ifwee_private.cooperation_discovery_versions candidate on candidate.id=grant_row.version_id
  where g.id=new.group_id and g.conversation_kind='group' and g.owner_id=grant_row.owner_id
   and g.typed_roster_revision=grant_row.roster_revision and candidate.goal_kind=new.goal->>'kind' and approval.revoked_at is null
   and grant_row.roster=array(select user_id from public.group_members where group_id=g.id and status='active' order by user_id)
  order by candidate.version desc limit 1 for share of approval;
  if new.discovery_version is null then
   select channel.version_id into new.discovery_version
   from ifwee_private.cooperation_discovery_channels channel
   join ifwee_private.cooperation_discovery_approvals approval using(version_id)
   where channel.goal_kind=new.goal->>'kind' and approval.revoked_at is null for share of approval;
  end if;
 end if;
 return new;
end $$;

-- Fence fresh preview-derived writes. Receipts and fingerprints still use the original
-- command payload. The private implementation retains all of its normal checks.
create or replace function public.ifwee_cooperation_round(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 snapshot jsonb;
 g uuid;
 rid uuid;
 roster bigint;
 round ifwee_private.cooperation_proposals%rowtype;
 authority jsonb:=p_args->'previewAuthority';
 usable_version uuid;
begin
 if (p_action='select' and p_args ? 'plan') or (p_action='input' and p_args->>'inquiry' in ('answer','defer')) then
  g:=(p_args->>'groupId')::uuid;
  rid:=(p_args->>'roundId')::uuid;
  select typed_roster_revision into roster from public.groups where id=g for no key update;
  select * into round from ifwee_private.cooperation_proposals where group_id=g and round_id=rid;
  if roster is null or round.roster_revision is distinct from roster or not coalesce(p_actor=any(round.eligible),false)
   or not exists(select from public.group_members where group_id=g and user_id=p_actor and status='active') then
   raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if not exists(select from ifwee_private.cooperation_round_operations
     where round_id=rid and operation_id=(p_args->>'operationId')::uuid) then
   select version_id into usable_version from ifwee_private.cooperation_discovery_approvals
    where version_id=round.discovery_version and revoked_at is null for share;
   if jsonb_typeof(authority) is distinct from 'object' or not authority ?& array['versionId','validUntil']
    or round.revision is distinct from (p_args->>'expectedRevision')::int or round.plan is not null
    or usable_version is distinct from (authority->>'versionId')::uuid
    or not coalesce((authority->>'validUntil')::bigint <= round.deadline_ms and
      (authority->>'validUntil')::bigint > floor(extract(epoch from clock_timestamp())*1000),false) then
    raise exception 'REVISION_CONFLICT' using errcode='40001';
   end if;
  end if;
 end if;
 snapshot:=ifwee_private.ifwee_cooperation_round(p_actor,p_action,p_args-'previewAuthority');
 if p_action<>'load' then return snapshot; end if;
 return snapshot || jsonb_build_object('deferredActors',(
  select coalesce(jsonb_agg(actor_id),'[]'::jsonb) from (
   select distinct actor_id from ifwee_private.cooperation_round_operations
   where round_id=(p_args->>'roundId')::uuid and revision=(snapshot->>'revision')::int
    and not inquiry_answer and inquiry_request_hash is not null
  ) deferred
 ));
end $$;
revoke all on function public.ifwee_cooperation_round(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ifwee_cooperation_round(uuid,text,jsonb) to service_role;

commit;
