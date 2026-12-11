begin;

create table ifwee_private.cooperation_discovery_versions (
 id uuid primary key default gen_random_uuid(),
 goal_kind text not null check (goal_kind in ('resource','composition')),
 version integer not null check (version > 0),
 spec jsonb not null check (jsonb_typeof(spec)='object' and octet_length(spec::text)<=2048),
 source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
 content_hash text generated always as (encode(extensions.digest(spec::text,'sha256'),'hex')) stored,
 unique (goal_kind,version),
 check (spec ?& array['semanticVersion','maxQuestions','questionCost','openOptions','minRemainingMinutes']
  and spec - array['semanticVersion','maxQuestions','questionCost','openOptions','minRemainingMinutes'] = '{}'::jsonb),
 check (spec->>'semanticVersion'='ifwee-promise-zh-Hant-1'),
 check (jsonb_typeof(spec->'maxQuestions')='number' and spec->>'maxQuestions' ~ '^([1-9]|1[0-2])$'),
 check (jsonb_typeof(spec->'questionCost')='number' and spec->>'questionCost' ~ '^([1-9]|1[0-9]|20)$'),
 check (jsonb_typeof(spec->'openOptions')='number' and spec->>'openOptions' ~ '^[0-3]$'),
 check (jsonb_typeof(spec->'minRemainingMinutes')='number' and spec->>'minRemainingMinutes' ~ '^([0-9]|[1-5][0-9]|60)$')
);
create table ifwee_private.cooperation_discovery_approvals (
 version_id uuid primary key references ifwee_private.cooperation_discovery_versions(id),
 reviewer text not null check (char_length(btrim(reviewer)) between 1 and 120),
 verification_hash text not null check (verification_hash ~ '^[0-9a-f]{64}$'),
 approved_at timestamptz not null default now(),
 revoked_at timestamptz
);
create table ifwee_private.cooperation_discovery_channels (
 goal_kind text primary key check (goal_kind in ('resource','composition')),
 version_id uuid not null references ifwee_private.cooperation_discovery_approvals(version_id)
);
alter table ifwee_private.cooperation_discovery_versions enable row level security;
alter table ifwee_private.cooperation_discovery_approvals enable row level security;
alter table ifwee_private.cooperation_discovery_channels enable row level security;
revoke all on ifwee_private.cooperation_discovery_versions,ifwee_private.cooperation_discovery_approvals,
 ifwee_private.cooperation_discovery_channels from public,anon,authenticated,service_role;

alter table ifwee_private.cooperation_proposals
 add column discovery_version uuid references ifwee_private.cooperation_discovery_approvals(version_id);
alter table ifwee_private.cooperation_round_operations
 add column inquiry_answer boolean not null default false,
 add column inquiry_request_hash bytea;
create index cooperation_inquiry_answer_idx on ifwee_private.cooperation_round_operations(round_id) where inquiry_answer;

-- 資料庫維運者先核對真人審查與獨立證據，再送入同一候選的兩個雜湊。
create function ifwee_private.approve_cooperation_discovery(
 p_version uuid,p_source_hash text,p_content_hash text,p_verification_hash text,p_reviewer text
) returns void language plpgsql set search_path='' as $$
declare candidate ifwee_private.cooperation_discovery_versions%rowtype;
begin
 select * into candidate from ifwee_private.cooperation_discovery_versions where id=p_version for update;
 if not found or candidate.source_hash is distinct from p_source_hash or candidate.content_hash is distinct from p_content_hash then
  raise exception 'INVALID_INPUT';
 end if;
 insert into ifwee_private.cooperation_discovery_approvals(version_id,reviewer,verification_hash)
 values(candidate.id,p_reviewer,p_verification_hash);
 insert into ifwee_private.cooperation_discovery_channels(goal_kind,version_id)
 values(candidate.goal_kind,candidate.id) on conflict(goal_kind) do update set version_id=excluded.version_id;
end
$$;
revoke all on function ifwee_private.approve_cooperation_discovery(uuid,text,text,text,text)
 from public,anon,authenticated,service_role;

create function ifwee_private.protect_cooperation_discovery_version()
 returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select from ifwee_private.cooperation_discovery_approvals where version_id=old.id) then
  raise exception 'TEMPLATE_IMMUTABLE';
 end if;
 return new;
end
$$;
revoke all on function ifwee_private.protect_cooperation_discovery_version() from public,anon,authenticated,service_role;
create trigger cooperation_discovery_immutable before update on ifwee_private.cooperation_discovery_versions
 for each row execute function ifwee_private.protect_cooperation_discovery_version();

create function ifwee_private.pin_cooperation_discovery()
 returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='active' and (tg_op='INSERT' or old.status is distinct from 'active') then
  select channel.version_id into new.discovery_version
   from ifwee_private.cooperation_discovery_channels channel
   join ifwee_private.cooperation_discovery_approvals approval using(version_id)
   where channel.goal_kind=new.goal->>'kind' and approval.revoked_at is null;
 end if;
 return new;
end
$$;
revoke all on function ifwee_private.pin_cooperation_discovery() from public,anon,authenticated,service_role;
create trigger cooperation_discovery_pin before insert or update of status
 on ifwee_private.cooperation_proposals for each row execute function ifwee_private.pin_cooperation_discovery();

create or replace function public.ifwee_cooperation_round(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 result jsonb;
 policy jsonb;
 inquiry_hash bytea;
 prior ifwee_private.cooperation_round_operations%rowtype;
begin
 if p_args->>'inquiry' in ('answer','defer') then
  inquiry_hash := extensions.digest(jsonb_build_array(p_args->'inquiry',p_args->'expectedRevision',
   p_args->'privateRevision',p_args->'answer')::text,'sha256');
 end if;
 if p_action='replayinquiry' then
  perform ifwee_private.cooperation_round(p_actor,'load',p_args);
  select * into prior from ifwee_private.cooperation_round_operations
   where round_id=(p_args->>'roundId')::uuid and operation_id=(p_args->>'operationId')::uuid;
  if not found then raise exception 'REVISION_CONFLICT'; end if;
  if prior.actor_id is distinct from p_actor or inquiry_hash is null or prior.inquiry_request_hash is distinct from inquiry_hash then
   raise exception 'OPERATION_CONFLICT';
  end if;
  return jsonb_build_object('revision',prior.revision,'replayed',true);
 end if;
 result := ifwee_private.cooperation_round(p_actor,p_action,p_args);
 if p_action='input' and inquiry_hash is not null and not (result->>'replayed')::boolean then
  update ifwee_private.cooperation_round_operations
   set inquiry_answer=p_args->>'inquiry'='answer',inquiry_request_hash=inquiry_hash
   where round_id=(p_args->>'roundId')::uuid and operation_id=(p_args->>'operationId')::uuid and actor_id=p_actor;
 end if;
 if p_action<>'load' then return result; end if;
 result := result || jsonb_build_object('inquiryAnswers',(
  select count(*) from ifwee_private.cooperation_round_operations
  where round_id=(p_args->>'roundId')::uuid and inquiry_answer));
 select case when approval.revoked_at is null then candidate.spec else 'false'::jsonb end into policy
  from ifwee_private.cooperation_proposals proposal
  join ifwee_private.cooperation_discovery_approvals approval on approval.version_id=proposal.discovery_version
  join ifwee_private.cooperation_discovery_versions candidate on candidate.id=approval.version_id
  where proposal.round_id=(p_args->>'roundId')::uuid and proposal.group_id=(p_args->>'groupId')::uuid;
 if policy is null then return result; end if;
 return result || jsonb_build_object('discoveryPolicy',policy);
end
$$;
revoke all on function public.ifwee_cooperation_round(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ifwee_cooperation_round(uuid,text,jsonb) to service_role;

commit;
