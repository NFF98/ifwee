-- Graph factory persistence candidate; apply only after separate migration/security review.
-- Existing v0.1 tables and RPC remain unchanged. No client/service direct table grants.
begin;
create table ifwee_private.graph_versions(
 hash text primary key check(hash ~ '^[0-9a-f]{64}$'),
 template_key text not null, version integer not null check(version between 1 and 1000000),
 candidate jsonb not null check(jsonb_typeof(candidate)='object' and octet_length(candidate::text)<=65536),
 source_hash text not null check(source_hash ~ '^[0-9a-f]{64}$'),
 reviewed_by uuid not null references public.profiles(id),
 reviewed_at timestamptz not null default now(),
 status text not null default 'published' check(status in ('published','revoked')),
 unique(template_key,version)
);
create trigger graph_version_immutable before update on ifwee_private.graph_versions for each row execute function ifwee_private.immutable_version();
create table ifwee_private.graph_grants(
 hash text not null references ifwee_private.graph_versions(hash),
 group_id uuid not null references public.groups(id) on delete cascade,
 granted_by uuid not null references public.profiles(id),
 revoked_at timestamptz, primary key(hash,group_id)
);
create index graph_grants_group on ifwee_private.graph_grants(group_id);
create table ifwee_private.graph_instances(
 id uuid primary key, group_id uuid not null references public.groups(id) on delete cascade,
 hash text not null references ifwee_private.graph_versions(hash),
 created_by uuid not null references public.profiles(id),
 revision integer not null default 0 check(revision between 0 and 12012),
 state jsonb not null check(jsonb_typeof(state)='object' and octet_length(state::text)<=4000000),
 created_at timestamptz not null default now()
);
create index graph_instances_group on ifwee_private.graph_instances(group_id);
create table ifwee_private.graph_sessions(
 id uuid primary key, group_id uuid not null references public.groups(id) on delete cascade,
 actor_id uuid not null references public.profiles(id) on delete cascade,
 revision integer not null check(revision between 0 and 64),
 hash text not null check(hash ~ '^[0-9a-f]{64}$'),
 state jsonb not null check(jsonb_typeof(state)='object' and octet_length(state::text)<=65536),
 instance_id uuid unique references ifwee_private.graph_instances(id) on delete cascade,
 preview_hash text check(preview_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz not null default (now()+interval '1 day'),
 created_at timestamptz not null default now()
);
create index graph_sessions_actor on ifwee_private.graph_sessions(group_id,actor_id);
create table ifwee_private.graph_memories(
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.groups(id) on delete cascade,
 hash text not null references ifwee_private.graph_versions(hash),
 slot_id text not null check(slot_id ~ '^[a-z][a-z0-9_]{0,47}$'),
 scope text not null check(scope in ('personal','group')),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 value bigint not null check(value between 1 and 100000000),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 unique(group_id,hash,slot_id,scope,owner_id)
);
create index graph_memories_group on ifwee_private.graph_memories(group_id);
alter table ifwee_private.graph_versions enable row level security;
alter table ifwee_private.graph_grants enable row level security;
alter table ifwee_private.graph_instances enable row level security;
alter table ifwee_private.graph_sessions enable row level security;
alter table ifwee_private.graph_memories enable row level security;
revoke all on ifwee_private.graph_versions,ifwee_private.graph_grants,ifwee_private.graph_instances,ifwee_private.graph_sessions,ifwee_private.graph_memories from public,anon,authenticated,service_role;

-- Independent schema + runtime report and human admin review are required; this is not callable via Edge.
-- Hash is the canonical JS digest, rechecked by loadApprovedRegistry at every use.
create function ifwee_private.publish_reviewed_graph(p_requester uuid,p_reviewer uuid,p_groups uuid[],p_candidate jsonb,p_report jsonb)
returns text language plpgsql security invoker set search_path='' as $$
declare h text; k text; ver integer; prior ifwee_private.graph_versions%rowtype;
begin
 if p_requester is null or p_reviewer is null or p_groups is null or cardinality(p_groups) not between 1 and 12
 or jsonb_typeof(p_candidate) is distinct from 'object' or octet_length(p_candidate::text)>65536
 or p_candidate->'spec'->>'schemaVersion' is distinct from '0.2' or p_candidate->'spec'->>'runtimeVersion' is distinct from '0.2'
 or p_candidate->>'metricKey' is null or p_candidate->>'metricKey' !~ '^[a-z][a-z0-9_]{0,47}$'
 or jsonb_typeof(p_report) is distinct from 'object' or octet_length(p_report::text)>65536
 or p_report->>'status' is distinct from 'needs_review' or p_report->>'independentSchema' is distinct from 'PASS'
 or p_report->'candidate' is distinct from p_candidate
 or p_report->>'hash' is null or p_report->>'hash' !~ '^[0-9a-f]{64}$'
 or p_report->>'sourceSha256' is null or p_report->>'sourceSha256' !~ '^[0-9a-f]{64}$'
 or jsonb_typeof(p_report->'checks') is distinct from 'array'
 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if jsonb_array_length(p_report->'checks')<6 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 h:=p_report->>'hash';k:=p_candidate->'spec'->>'templateKey';ver:=(p_candidate->'spec'->>'version')::integer;
 if k is null or k !~ '^[a-z][a-z0-9_]{0,47}$' or ver is null or ver not between 1 and 1000000 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.groups where id=any(p_groups) order by id for update;
 if (select count(*) from public.groups g join public.group_members m on m.group_id=g.id and m.user_id=p_requester and m.status='active' where g.id=any(p_groups) and g.owner_id=p_requester)<>cardinality(p_groups)
 or not exists(select 1 from public.profiles where id=p_reviewer) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into prior from ifwee_private.graph_versions where hash=h for update;
 if found then
  if prior.candidate<>p_candidate or prior.reviewed_by<>p_reviewer or prior.source_hash<>p_report->>'sourceSha256' or prior.status<>'published'
  or (select count(*) from ifwee_private.graph_grants where hash=h)<>cardinality(p_groups)
  or (select count(*) from ifwee_private.graph_grants where hash=h and group_id=any(p_groups) and revoked_at is null)<>cardinality(p_groups)
  then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return h;
 end if;
 insert into ifwee_private.graph_versions(hash,template_key,version,candidate,source_hash,reviewed_by)
 values(h,k,ver,p_candidate,p_report->>'sourceSha256',p_reviewer);
 insert into ifwee_private.graph_grants(hash,group_id,granted_by) select h,x,p_requester from unnest(p_groups) x;
 return h;
end $$;
revoke all on function ifwee_private.publish_reviewed_graph(uuid,uuid,uuid[],jsonb,jsonb) from public,anon,authenticated,service_role;

-- Reuse the existing group lock and active-membership authority. Tokens bind the actual
-- scoped registry/memory/membership snapshot, not the clock or a user-supplied authorization.
create function ifwee_private.graph_context(p_actor uuid,p_group uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare owner uuid; member_rows jsonb; members jsonb; approvers jsonb; library jsonb; memory jsonb; binding jsonb; now_ms bigint;
begin
 select owner_id into owner from public.groups where id=p_group;
 member_rows:=ifwee_private.runtime_members(p_group,p_actor,owner);
 select coalesce(jsonb_agg(x->'id' order by x->>'id'),'[]'::jsonb) into members from jsonb_array_elements(member_rows) x;
 approvers:=case when members ? owner::text then jsonb_build_array(owner) else '[]'::jsonb end;
 -- Row locks prevent a concurrent admin revocation from racing a committed transition.
 perform 1 from ifwee_private.graph_versions v join ifwee_private.graph_grants gr on gr.hash=v.hash
 where gr.group_id=p_group and gr.revoked_at is null and v.status='published' order by v.hash for share of v,gr;
 select coalesce(jsonb_agg(jsonb_build_object('candidate',v.candidate,'approval',jsonb_build_object('hash',v.hash,'reviewerId',v.reviewed_by,'approvedAt',floor(extract(epoch from v.reviewed_at)*1000)::bigint,'scope','global')) order by v.hash),'[]'::jsonb)
 into library from ifwee_private.graph_versions v join ifwee_private.graph_grants gr on gr.hash=v.hash
 where gr.group_id=p_group and gr.revoked_at is null and v.status='published';
 now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'hash',m.hash,'slotId',m.slot_id,'value',m.value,'scope',m.scope,'groupId',m.group_id,'approvedBy',m.owner_id,'ownerId',m.owner_id,'consented',true,'expiresAt',floor(extract(epoch from m.expires_at)*1000)::bigint) order by m.id),'[]'::jsonb)
 into memory from ifwee_private.graph_memories m join ifwee_private.graph_versions v on v.hash=m.hash join ifwee_private.graph_grants gr on gr.hash=m.hash and gr.group_id=m.group_id
 where m.group_id=p_group and m.revoked_at is null and floor(extract(epoch from m.expires_at)*1000)::bigint>now_ms and v.status='published' and gr.revoked_at is null
 and ((m.scope='personal' and m.owner_id=p_actor) or (m.scope='group' and approvers ? m.owner_id::text));
 if jsonb_array_length(library)>256 or jsonb_array_length(memory)>256 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 binding:=jsonb_build_object('actor',p_actor,'groupId',p_group,'members',members,'groupApprovers',approvers,'library',library,'memory',memory);
 return jsonb_build_object('context',jsonb_build_object('actor',p_actor,'groupId',p_group,'members',members,'groupApprovers',approvers,'now',now_ms),'library',library,'memory',memory,'token',encode(extensions.digest(convert_to(binding::text,'UTF8'),'sha256'),'hex'));
end $$;
revoke all on function ifwee_private.graph_context(uuid,uuid) from public,anon,authenticated,service_role;

create function ifwee_private.graph_factory(p_actor uuid,p_action text,p_args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g uuid; sid uuid; iid uuid; mid uuid; ctx jsonb; st jsonb; old_state jsonb;
 s ifwee_private.graph_sessions%rowtype; i ifwee_private.graph_instances%rowtype; m ifwee_private.graph_memories%rowtype;
 v ifwee_private.graph_versions%rowtype; h text; slot text; mem_scope text; expiry bigint; n integer; old_n integer;
begin
 if p_actor is null or jsonb_typeof(p_args) is distinct from 'object' or octet_length(p_args::text)>4000000 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if p_action in ('context','catalog','session_start') then
  g:=(p_args->>'groupId')::uuid;
 elsif p_action in ('session_load','session_save','session_create') then
  sid:=(p_args->>'sessionId')::uuid;
  select * into s from ifwee_private.graph_sessions where id=sid and actor_id=p_actor;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;g:=s.group_id;
 elsif p_action in ('instance_load','instance_commit','memory_save') then
  iid:=(p_args->>'instanceId')::uuid;
  select * into i from ifwee_private.graph_instances where id=iid;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;g:=i.group_id;
 elsif p_action='memory_revoke' then
  mid:=(p_args->>'memoryId')::uuid;
  select * into m from ifwee_private.graph_memories where id=mid and owner_id=p_actor;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;g:=m.group_id;
 else raise exception 'INVALID_INPUT' using errcode='22023';end if;
 ctx:=ifwee_private.graph_context(p_actor,g);
 if p_action='context' then return ctx;end if;
 if p_action='catalog' then
  return jsonb_build_object('instances',(select coalesce(jsonb_agg(jsonb_build_object('id',i0.id,'title',i0.state->'spec'->>'title','revision',i0.revision,'deadline',i0.state->'deadline','status',case when v0.status='revoked' or gr.revoked_at is not null then 'revoked' else 'published' end) order by i0.created_at desc),'[]'::jsonb)
  from ifwee_private.graph_instances i0 join ifwee_private.graph_versions v0 on v0.hash=i0.hash join ifwee_private.graph_grants gr on gr.hash=i0.hash and gr.group_id=i0.group_id where i0.group_id=g));
 end if;
 if p_action in ('session_load','session_save','session_create') then
  select * into s from ifwee_private.graph_sessions where id=sid and actor_id=p_actor and group_id=g for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if s.expires_at<=clock_timestamp() then raise exception 'EXPIRED' using errcode='22023';end if;
  if p_action='session_load' then return ctx||jsonb_build_object('session',s.state,'instanceId',s.instance_id,'previewHash',s.preview_hash);end if;
 end if;
 if p_action in ('instance_load','instance_commit','memory_save') then
  select * into i from ifwee_private.graph_instances where id=iid and group_id=g for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if not exists(select 1 from jsonb_array_elements(ctx->'library') x where x->'approval'->>'hash'=i.hash) then raise exception 'TEMPLATE_REVOKED' using errcode='22023';end if;
  if p_action='instance_load' then return ctx||jsonb_build_object('state',i.state);end if;
 end if;
 if p_action in ('session_start','session_save','session_create','instance_commit') and p_args->>'token' is distinct from ctx->>'token' then
  raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
 if p_action in ('session_start','session_save') then
  st:=p_args->'session';
  if jsonb_typeof(st) is distinct from 'object' or octet_length(st::text)>65536 or st->'actor' is distinct from to_jsonb(p_actor) or st->'groupId' is distinct from to_jsonb(g)
  or st->>'hash' is null or st->>'hash' !~ '^[0-9a-f]{64}$' or st->>'status' is null or st->>'status' not in ('clarify','ready_for_review','needs_batch')
  or jsonb_typeof(st->'revision') is distinct from 'number' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  if p_action='session_start' then
   sid:=(p_args->>'sessionId')::uuid;
   if sid is null or st->'revision' is distinct from '0'::jsonb then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   delete from ifwee_private.graph_sessions where group_id=g and expires_at<=clock_timestamp();
   select * into s from ifwee_private.graph_sessions where id=sid;
   if found then
    if s.actor_id=p_actor and s.group_id=g and s.revision=0 and s.hash=st->>'hash' and s.state->'request'=st->'request' then return jsonb_build_object('sessionId',sid);end if;
    raise exception 'OPERATION_CONFLICT' using errcode='23505';
   end if;
   if (select count(*) from ifwee_private.graph_sessions where group_id=g and actor_id=p_actor)>=20 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
   insert into ifwee_private.graph_sessions(id,group_id,actor_id,revision,hash,state) values(sid,g,p_actor,0,st->>'hash',st);
  else
   if s.instance_id is not null or p_args->'expectedRevision' is distinct from to_jsonb(s.revision) or p_args->>'expectedHash' is distinct from s.hash then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
   if st->'revision' is distinct from to_jsonb(s.revision+1) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
   update ifwee_private.graph_sessions set state=st,hash=st->>'hash',revision=s.revision+1 where id=sid;
  end if;
  return jsonb_build_object('sessionId',sid);
 end if;
 if p_action='session_create' then
  iid:=(p_args->>'instanceId')::uuid;h:=p_args->>'previewHash';st:=p_args->'state';
  if s.instance_id is not null then
   if s.instance_id=iid and s.preview_hash=h then return jsonb_build_object('instanceId',iid,'revision',0);end if;
   raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
  if p_args->>'expectedHash' is distinct from s.hash or s.state->>'status' is distinct from 'ready_for_review' then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
  select * into v from ifwee_private.graph_versions where hash=s.state->'plan'->>'hash' and status='published';
  if not found or not exists(select 1 from jsonb_array_elements(ctx->'library') x where x->'approval'->>'hash'=v.hash) then raise exception 'TEMPLATE_REVOKED' using errcode='22023';end if;
  if iid is null or h is null or h !~ '^[0-9a-f]{64}$' or jsonb_typeof(st) is distinct from 'object'
  or st->'id' is distinct from to_jsonb(iid) or st->'groupId' is distinct from to_jsonb(g)
  or st->'spec' is distinct from v.candidate->'spec' or st->'slots' is distinct from s.state->'plan'->'values'
  or st->'deadline' is distinct from s.state->'plan'->'deadline'
  or (st->>'deadline')::bigint<=(ctx->'context'->>'now')::bigint or (st->>'deadline')::bigint>8640000000000000
  or st->'revision' is distinct from '0'::jsonb or st->'entries' is distinct from '[]'::jsonb or st->'events' is distinct from '[]'::jsonb or st->'participants' is distinct from '[]'::jsonb
  or (st-array['id','groupId','deadline','spec','slots','revision','participants','entries','events'])<>'{}'::jsonb
  then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  if (select count(*) from ifwee_private.graph_instances where group_id=g)>=50 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
  insert into ifwee_private.graph_instances(id,group_id,hash,created_by,state) values(iid,g,v.hash,p_actor,st);
  update ifwee_private.graph_sessions set instance_id=iid,preview_hash=h where id=sid;
  perform realtime.send(jsonb_build_object('instanceId',iid,'revision',0),'function','group:'||g::text,true);
  return jsonb_build_object('instanceId',iid,'revision',0);
 end if;
 if p_action='instance_commit' then
  st:=p_args->'state';old_state:=i.state;
  if p_args->'expectedRevision' is distinct from to_jsonb(i.revision) then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
  if (old_state->>'deadline')::bigint<=(ctx->'context'->>'now')::bigint then raise exception 'EXPIRED' using errcode='22023';end if;
  if i.revision>=12012 or jsonb_typeof(st) is distinct from 'object'
  or (st-array['revision','participants','entries','events']) is distinct from (old_state-array['revision','participants','entries','events'])
  or st->'revision' is distinct from to_jsonb(i.revision+1)
  or jsonb_typeof(st->'participants') is distinct from 'array' or jsonb_typeof(st->'entries') is distinct from 'array' or jsonb_typeof(st->'events') is distinct from 'array'
  then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  n:=jsonb_array_length(st->'events');old_n:=jsonb_array_length(old_state->'events');
  if n<>old_n+1 or ((st->'events')-(n-1)) is distinct from old_state->'events'
  or st->'events'->(n-1)->'actor' is distinct from to_jsonb(p_actor)
  or jsonb_array_length(st->'participants')>12 or jsonb_array_length(st->'entries')>12000 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  -- One transition can either append a participant or append one self-reported entry, never rewrite prior data.
  if st->'participants' is distinct from old_state->'participants' then
   n:=jsonb_array_length(st->'participants');
   if n<>jsonb_array_length(old_state->'participants')+1 or ((st->'participants')-(n-1)) is distinct from old_state->'participants'
   or st->'participants'->(n-1) is distinct from to_jsonb(p_actor) or old_state->'participants' ? p_actor::text
   or st->'entries' is distinct from old_state->'entries' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  else
   n:=jsonb_array_length(st->'entries');
   if n<>jsonb_array_length(old_state->'entries')+1 or ((st->'entries')-(n-1)) is distinct from old_state->'entries'
   or st->'entries'->(n-1)->'actor' is distinct from to_jsonb(p_actor) or not (old_state->'participants' ? p_actor::text)
   or jsonb_typeof(st->'entries'->(n-1)->'value') is distinct from 'number'
   or (st->'entries'->(n-1)->>'value')::numeric not between 0 and (old_state->'spec'->'metric'->>'maxValue')::numeric
   then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  end if;
  update ifwee_private.graph_instances set state=st,revision=i.revision+1 where id=iid;
  perform realtime.send(jsonb_build_object('instanceId',iid,'revision',i.revision+1),'function','group:'||g::text,true);
  return jsonb_build_object('revision',i.revision+1);
 end if;
 if p_action='memory_save' then
  slot:=p_args->>'slotId';mem_scope:=p_args->>'scope';expiry:=(p_args->>'expiresAt')::bigint;
  if mem_scope is null or mem_scope not in ('personal','group') or slot is null or not (i.state->'slots' ? slot)
  or expiry is null or expiry<=(ctx->'context'->>'now')::bigint or expiry>(ctx->'context'->>'now')::bigint+31536000000
  or jsonb_array_length(i.state->'entries')=0 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  if (mem_scope='group' and not (ctx->'context'->'groupApprovers' ? p_actor::text)) or (mem_scope='personal' and not (i.state->'participants' ? p_actor::text)) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if (select count(*) from ifwee_private.graph_memories where group_id=g)>=256 and not exists(select 1 from ifwee_private.graph_memories where group_id=g and hash=i.hash and slot_id=slot and scope=mem_scope and owner_id=p_actor) then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
  insert into ifwee_private.graph_memories(group_id,hash,slot_id,scope,owner_id,value,expires_at) values(g,i.hash,slot,mem_scope,p_actor,(i.state->'slots'->>slot)::bigint,to_timestamp(expiry::double precision/1000))
  on conflict(group_id,hash,slot_id,scope,owner_id) do update set value=excluded.value,expires_at=excluded.expires_at,revoked_at=null returning id into mid;
  return jsonb_build_object('memoryId',mid);
 end if;
 if p_action='memory_revoke' then
  update ifwee_private.graph_memories set revoked_at=clock_timestamp() where id=mid and owner_id=p_actor;
  return jsonb_build_object('memoryId',mid,'revoked',true);
 end if;
 raise exception 'INVALID_INPUT' using errcode='22023';
end $$;
create function public.ifwee_graph_factory(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language sql security invoker set search_path='' as $$select ifwee_private.graph_factory(p_actor,p_action,p_args)$$;
revoke all on function ifwee_private.graph_factory(uuid,text,jsonb),public.ifwee_graph_factory(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function ifwee_private.graph_factory(uuid,text,jsonb),public.ifwee_graph_factory(uuid,text,jsonb) to service_role;
commit;
