begin;

-- 加入及退出都改變世代，即使後來回到同一份成員名單，也不能恢復舊共享同意。
alter table public.groups add column typed_roster_revision bigint not null default 0;
create function ifwee_private.bump_typed_roster() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and new.status is not distinct from old.status and new.role is not distinct from old.role then
  return null;
 end if;
 update public.groups set typed_roster_revision=typed_roster_revision+1
 where id=(case when tg_op='DELETE' then old.group_id else new.group_id end);
 return null;
end $$;
create trigger ifwee_typed_roster after insert or update of status,role or delete on public.group_members
 for each row execute function ifwee_private.bump_typed_roster();
revoke all on function ifwee_private.bump_typed_roster() from public,anon,authenticated,service_role;

create table ifwee_private.typed_versions(
 hash text primary key check(hash ~ '^[0-9a-f]{64}$'),
 spec jsonb not null check(jsonb_typeof(spec)='object' and octet_length(spec::text)<=65536),
 labels jsonb not null check(jsonb_typeof(labels)='object' and octet_length(labels::text)<=16384),
 reviewed_outputs text[] not null check(cardinality(reviewed_outputs) between 1 and 16),
 reviewed_by uuid not null references public.profiles(id),
 privacy_review_sha text not null check(privacy_review_sha ~ '^[0-9a-f]{64}$'),
 reviewed_at timestamptz not null default now(),
 status text not null default 'published' check(status in ('published','revoked'))
);
create trigger typed_version_immutable before update on ifwee_private.typed_versions
 for each row execute function ifwee_private.immutable_version();
create table ifwee_private.typed_grants(
 group_id uuid not null references public.groups(id) on delete cascade,
 version_hash text not null references ifwee_private.typed_versions(hash),
 primary key(group_id,version_hash)
);
create table ifwee_private.typed_instances(
 id uuid primary key,
 group_id uuid not null references public.groups(id) on delete cascade,
 version_hash text not null references ifwee_private.typed_versions(hash),
 created_by uuid not null references public.profiles(id),
 roster_revision bigint not null,
 deadline_ms bigint not null check(deadline_ms between 1 and 8640000000000000),
 revision bigint not null default 0 check(revision between 0 and 20000),
 state jsonb not null check(jsonb_typeof(state)='object' and octet_length(state::text)<=262144)
);
create index typed_instances_group on ifwee_private.typed_instances(group_id);
create table ifwee_private.typed_operations(
 instance_id uuid not null references ifwee_private.typed_instances(id) on delete cascade,
 operation_id uuid not null,
 actor_id uuid not null references public.profiles(id),
 command_hash text not null check(command_hash ~ '^[0-9a-f]{64}$'),
 revision bigint not null,
 primary key(instance_id,operation_id), unique(instance_id,revision)
);
alter table ifwee_private.typed_versions enable row level security;
alter table ifwee_private.typed_grants enable row level security;
alter table ifwee_private.typed_instances enable row level security;
alter table ifwee_private.typed_operations enable row level security;
revoke all on ifwee_private.typed_versions,ifwee_private.typed_grants,ifwee_private.typed_instances,ifwee_private.typed_operations from public,anon,authenticated,service_role;

create function ifwee_private.typed_runtime(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 g uuid; iid uuid; op uuid; group_owner uuid; roster text; now_ms bigint; members jsonb;
 i ifwee_private.typed_instances%rowtype; v ifwee_private.typed_versions%rowtype;
 prior ifwee_private.typed_operations%rowtype; prior_json jsonb; next_state jsonb; port text;
begin
 if p_action is null or p_action not in ('catalog','prepare','create','load','commit') or p_actor is null then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 iid:=(p_args->>'instanceId')::uuid;
 if p_action in ('load','commit') then
  select group_id into g from ifwee_private.typed_instances where id=iid;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 else
  g:=(p_args->>'groupId')::uuid;
 end if;
 -- 使用聊天室、邀請及其他 Runtime 已使用的群組鎖，讀取有效成員。
 select coalesce(jsonb_agg(member->'id' order by member->>'id'),'[]'::jsonb) into members
 from jsonb_array_elements(ifwee_private.runtime_members(g,p_actor,null)) member;
 select owner_id,typed_roster_revision::text into group_owner,roster from public.groups where id=g;
 now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;

 if p_action='catalog' then
  return jsonb_build_object('canCreate',p_actor=group_owner,'members',case when p_actor=group_owner then members else '[]'::jsonb end,
   'templates',(select coalesce(jsonb_agg(jsonb_build_object('hash',t.hash,'ports',t.spec->'inputs','labels',t.labels) order by t.hash),'[]'::jsonb)
    from ifwee_private.typed_versions t join ifwee_private.typed_grants gr on gr.version_hash=t.hash
    where gr.group_id=g and t.status='published' and p_actor=group_owner),
   'instances',(select coalesce(jsonb_agg(jsonb_build_object('id',ti.id,'title',t.labels->>'title','revision',ti.revision) order by ti.id),'[]'::jsonb)
    from ifwee_private.typed_instances ti join ifwee_private.typed_versions t on t.hash=ti.version_hash
    join ifwee_private.typed_grants gr on gr.version_hash=t.hash and gr.group_id=ti.group_id
    where ti.group_id=g and ti.roster_revision::text=roster and ti.deadline_ms>now_ms and t.status='published'));
 end if;

 if p_action in ('prepare','create') then
  if p_actor<>group_owner then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  select t.* into v from ifwee_private.typed_versions t join ifwee_private.typed_grants gr on gr.version_hash=t.hash
   where gr.group_id=g and t.hash=p_args->>'hash' and t.status='published' for share of t,gr;
  if not found then raise exception 'NOT_FOUND' using errcode='P0002'; end if;
  if p_action='create' then
   next_state:=p_args->'state';
   if p_args->>'roster' is distinct from roster or next_state->'members' is distinct from members then
    raise exception 'REVISION_CONFLICT' using errcode='40001';
   end if;
   if iid is null or next_state->'groupId' is distinct from to_jsonb(g) or next_state->>'hash' is distinct from v.hash
    or next_state->'revision' is distinct from '0'::jsonb or next_state->'values' is distinct from '{}'::jsonb
    or next_state->'sharing' is distinct from '{}'::jsonb then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
   select * into i from ifwee_private.typed_instances where id=iid;
   if found then
    if i.group_id<>g or i.created_by<>p_actor or i.version_hash<>v.hash or i.roster_revision::text<>roster
     or (i.state-array['revision','values','sharing']) is distinct from (next_state-array['revision','values','sharing']) then
     raise exception 'OPERATION_CONFLICT' using errcode='23505';
    end if;
    return jsonb_build_object('instanceId',iid,'revision',i.revision);
   end if;
   if (next_state->>'deadline')::bigint<=now_ms then raise exception 'EXPIRED' using errcode='22023'; end if;
   if (select count(*) from ifwee_private.typed_instances where group_id=g and deadline_ms>now_ms and roster_revision::text=roster)>=50 then
    raise exception 'LIMIT_EXCEEDED' using errcode='22023'; end if;
   insert into ifwee_private.typed_instances(id,group_id,version_hash,created_by,roster_revision,deadline_ms,state)
   values(iid,g,v.hash,p_actor,roster::bigint,(next_state->>'deadline')::bigint,next_state) on conflict do nothing;
   if not found then raise exception 'OPERATION_CONFLICT' using errcode='23505'; end if;
   perform realtime.send(jsonb_build_object('instanceId',iid,'revision',0),'function','group:'||g::text,true);
   return jsonb_build_object('instanceId',iid,'revision',0);
  end if;
 else
  select * into i from ifwee_private.typed_instances where id=iid and group_id=g for update;
  if not found or i.roster_revision::text<>roster then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if i.deadline_ms<=now_ms then raise exception 'EXPIRED' using errcode='22023'; end if;
  select t.* into v from ifwee_private.typed_versions t join ifwee_private.typed_grants gr on gr.version_hash=t.hash
   where gr.group_id=g and t.hash=i.version_hash and t.status='published' for share of t,gr;
  if not found then raise exception 'TEMPLATE_REVOKED' using errcode='22023'; end if;
  op:=(p_args->>'operationId')::uuid;
  select * into prior from ifwee_private.typed_operations where instance_id=iid and operation_id=op;
  if found then
   prior_json:=jsonb_build_object('actor',prior.actor_id,'hash',prior.command_hash,'revision',prior.revision);
  end if;
  if p_action='commit' then
   if prior_json is not null then
    if prior.actor_id<>p_actor or prior.command_hash is distinct from p_args->>'commandHash' then
     raise exception 'OPERATION_CONFLICT' using errcode='23505'; end if;
    return jsonb_build_object('revision',prior.revision,'replayed',true);
   end if;
   if p_args->'expectedRevision' is distinct from to_jsonb(i.revision) then
    raise exception 'REVISION_CONFLICT' using errcode='40001'; end if;
   if i.revision>=20000 then raise exception 'LIMIT_EXCEEDED' using errcode='22023'; end if;
   next_state:=p_args->'state';
   port:=p_args->>'portId';
   if port is null or i.state->'owners'->port is distinct from to_jsonb(p_actor) then
    raise exception 'FORBIDDEN' using errcode='42501'; end if;
   if op is null or coalesce(p_args->>'commandHash','') !~ '^[0-9a-f]{64}$'
    or next_state->'revision' is distinct from to_jsonb(i.revision+1)
    or (next_state-array['revision','values','sharing']) is distinct from (i.state-array['revision','values','sharing'])
    or jsonb_typeof(next_state->'values') is distinct from 'object' or jsonb_typeof(next_state->'sharing') is distinct from 'object'
    or ((next_state->'values')-port) is distinct from ((i.state->'values')-port)
    or ((next_state->'sharing')-port) is distinct from ((i.state->'sharing')-port)
    or ((next_state->'sharing') ? port and (next_state->'sharing'->port is distinct from 'true'::jsonb or not (next_state->'values' ? port))) then
    raise exception 'INVALID_INPUT' using errcode='22023'; end if;
   update ifwee_private.typed_instances set revision=i.revision+1,state=next_state where id=iid;
   insert into ifwee_private.typed_operations(instance_id,operation_id,actor_id,command_hash,revision)
    values(iid,op,p_actor,p_args->>'commandHash',i.revision+1);
   perform realtime.send(jsonb_build_object('instanceId',iid,'revision',i.revision+1),'function','group:'||g::text,true);
   return jsonb_build_object('revision',i.revision+1,'replayed',false);
  end if;
 end if;

 return jsonb_build_object('members',members,'roster',roster,'now',now_ms,'state',i.state,'prior',prior_json,
  'spec',v.spec,'hash',v.hash,'reviewer',v.reviewed_by,'approvedAt',floor(extract(epoch from v.reviewed_at)*1000)::bigint,
  'labels',v.labels,'reviewedOutputs',v.reviewed_outputs);
end $$;

create function public.ifwee_typed_runtime(p_actor uuid,p_action text,p_args jsonb) returns jsonb
 language sql security invoker set search_path='' as $$select ifwee_private.typed_runtime(p_actor,p_action,p_args)$$;
revoke all on function public.ifwee_typed_runtime(uuid,text,jsonb),ifwee_private.typed_runtime(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ifwee_typed_runtime(uuid,text,jsonb),ifwee_private.typed_runtime(uuid,text,jsonb) to service_role;
commit;
