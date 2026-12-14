-- DRAFT ONLY. Not a migration, not executed, no candidate approval.
-- Convert into a reviewed additive migration via the existing CLI after the
-- isolated Alpha backup/restore gate; never run against main/V6/B.1.
begin;

create table ifwee_private.cooperation_discovery_group_channels (
 group_id uuid not null references public.groups(id) on delete cascade,
 goal_kind text not null check (goal_kind in ('resource','composition')),
 version_id uuid not null references ifwee_private.cooperation_discovery_approvals(version_id),
 expected_roster uuid[] not null check (cardinality(expected_roster) between 1 and 30),
 expected_owner uuid not null references public.profiles(id),
 roster_revision bigint not null,
 primary key (group_id,goal_kind)
);
alter table ifwee_private.cooperation_discovery_group_channels enable row level security;
revoke all on ifwee_private.cooperation_discovery_group_channels from public,anon,authenticated,service_role;

-- QA-specific administrative scope, not a general authorization substitute.
-- Only an existing explicitly selected group with QA owner and active QA roster
-- may be given a test policy. No emails leave the database.
create function ifwee_private.is_factory_qa_group(p_group uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(
  select 1 from public.groups g join auth.users owner_account on owner_account.id=g.owner_id
  where g.id=p_group and g.conversation_kind='group'
   and owner_account.email ~* '^ifwee-qa-[^@]+@example[.]com$'
   and exists(select 1 from public.group_members m where m.group_id=g.id and m.user_id=g.owner_id and m.status='active')
   and not exists(
    select 1 from public.group_members m left join auth.users u on u.id=m.user_id
    where m.group_id=g.id and m.status='active'
     and (u.email is null or u.email !~* '^ifwee-qa-[^@]+@example[.]com$')
   )
 );
$$;
revoke all on function ifwee_private.is_factory_qa_group(uuid) from public,anon,authenticated,service_role;

-- Administrator only. The reviewer and verification hash must bind a real
-- externally reviewed artifact. This function does not generate either.
-- Existing global approval remains unchanged; scoped approval never updates
-- cooperation_discovery_channels.
create function ifwee_private.approve_scoped_cooperation_discovery(
 p_version uuid,p_source_hash text,p_content_hash text,p_verification_hash text,
 p_reviewer text,p_groups uuid[],p_expected_rosters jsonb
) returns void language plpgsql set search_path='' as $$
declare candidate ifwee_private.cooperation_discovery_versions%rowtype;
begin
 if p_groups is null or cardinality(p_groups) not between 1 and 8
    or array_position(p_groups,null::uuid) is not null
    or (select count(distinct g) from unnest(p_groups) as u(g))<>cardinality(p_groups)
    or jsonb_typeof(p_expected_rosters) is distinct from 'object' then
  raise exception 'INVALID_SCOPE';
 end if;
 if (select count(*) from jsonb_object_keys(p_expected_rosters))<>cardinality(p_groups) then
  raise exception 'INVALID_SCOPE';
 end if;
 select * into candidate from ifwee_private.cooperation_discovery_versions where id=p_version for update;
 if not found or candidate.source_hash is distinct from p_source_hash
    or candidate.content_hash is distinct from p_content_hash then
  raise exception 'INVALID_INPUT';
 end if;
 perform 1 from public.groups where id=any(p_groups) order by id for update;
 -- Administrator supplies exact member UUID lists from the verified private QA pool.
 -- Naming convention is an additional guard, not an approval authority.
 if exists(select 1 from unnest(p_groups) as u(g)
   where not ifwee_private.is_factory_qa_group(u.g)
      or jsonb_typeof(p_expected_rosters->(u.g::text)) is distinct from 'array'
      or (select coalesce(jsonb_agg(m.user_id::text order by m.user_id::text),'[]'::jsonb)
          from public.group_members m where m.group_id=u.g and m.status='active')
         is distinct from (select coalesce(jsonb_agg(a.value order by a.value),'[]'::jsonb)
          from jsonb_array_elements(case when jsonb_typeof(p_expected_rosters->(u.g::text))='array'
             then p_expected_rosters->(u.g::text) else '[]'::jsonb end) a)) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 insert into ifwee_private.cooperation_discovery_approvals(version_id,reviewer,verification_hash)
 values(candidate.id,p_reviewer,p_verification_hash);
 insert into ifwee_private.cooperation_discovery_group_channels(group_id,goal_kind,version_id,expected_roster,expected_owner,roster_revision)
 select g.id,candidate.goal_kind,candidate.id,
  array(select m.user_id from public.group_members m where m.group_id=g.id and m.status='active' order by m.user_id),
  g.owner_id,g.typed_roster_revision from public.groups g where g.id=any(p_groups)
 on conflict(group_id,goal_kind) do update set version_id=excluded.version_id,
  expected_roster=excluded.expected_roster,expected_owner=excluded.expected_owner,roster_revision=excluded.roster_revision;
end
$$;
revoke all on function ifwee_private.approve_scoped_cooperation_discovery(uuid,text,text,text,text,uuid[],jsonb) from public,anon,authenticated,service_role;

-- Retain exactly the deployed activation boundary. An existing active round
-- keeps its pinned version. A revoked scoped version never serves a new round.
-- A group that is not QA-only falls back to the unchanged global policy.
create or replace function ifwee_private.pin_cooperation_discovery()
 returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='active' and (tg_op='INSERT' or old.status is distinct from 'active') then
  select channel.version_id into new.discovery_version
   from ifwee_private.cooperation_discovery_group_channels channel
   join ifwee_private.cooperation_discovery_approvals approval using(version_id)
   join ifwee_private.cooperation_discovery_versions candidate on candidate.id=channel.version_id
   join public.groups g on g.id=channel.group_id
   where g.owner_id=channel.expected_owner and g.typed_roster_revision=channel.roster_revision
    and channel.expected_roster=array(select m.user_id from public.group_members m where m.group_id=g.id and m.status='active' order by m.user_id)
    and channel.group_id=new.group_id and channel.goal_kind=new.goal->>'kind'
    and candidate.goal_kind=channel.goal_kind and approval.revoked_at is null;
  if new.discovery_version is not null and not ifwee_private.is_factory_qa_group(new.group_id) then
   new.discovery_version:=null;
  end if;
  if new.discovery_version is null then
   select channel.version_id into new.discovery_version
    from ifwee_private.cooperation_discovery_channels channel
    join ifwee_private.cooperation_discovery_approvals approval using(version_id)
    where channel.goal_kind=new.goal->>'kind' and approval.revoked_at is null;
  end if;
 end if;
 return new;
end
$$;
revoke all on function ifwee_private.pin_cooperation_discovery() from public,anon,authenticated,service_role;

commit;
