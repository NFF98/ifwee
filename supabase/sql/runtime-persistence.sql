-- 共用 Runtime 持久化第一階段；權威狀態僅服務端可存取。
begin;
create table public.function_versions (
 id uuid primary key default gen_random_uuid(),
 template_key text not null, version integer not null check(version>0),
 author_id uuid references public.profiles(id),
 parent_id uuid references public.function_versions(id),
 spec jsonb not null check(jsonb_typeof(spec)='object' and octet_length(spec::text)<=65536),
 spec_hash text not null,
 status text not null check(status in ('published','revoked')),
 visibility text not null check(visibility in ('builtin')),
 reviewed_by uuid references public.profiles(id),
 reviewed_at timestamptz not null default now(),
 unique(template_key,version),
 check(visibility='builtin' or author_id is not null)
);
-- 已有 A/B 規格；內建模板以 repository PR 作審查依據，非 Batch AI 輸出。
insert into public.function_versions(template_key,version,spec,spec_hash,status,visibility)
select spec->>'templateKey',(spec->>'version')::integer,spec,encode(extensions.digest(spec::text,'sha256'),'hex'),'published','builtin'
from (values ($a${"schemaVersion":"0.1","runtimeVersion":"0.1","templateKey":"conditional_activity","version":1,"title":"羽球條件式活動","config":{"totalCost":6400,"minParticipants":4,"maxParticipants":8},"program":{"save_my_condition":["save_condition","solve","invalidate_if_changed"],"request_solve":["solve","invalidate_if_changed"],"configure_activity":["configure","solve","invalidate_if_changed"],"confirm_revision":["confirm_proposal"],"decline":["decline","solve","invalidate_if_changed"]},"ui":[{"type":"title","label":"羽球活動"},{"type":"condition_form","label":"我的參加條件"},{"type":"solution","label":"可行方案"},{"type":"button","label":"確認方案","event":"confirm_revision"}]}$a$::jsonb),($b${"schemaVersion":"0.1","runtimeVersion":"0.1","templateKey":"sport_challenge","version":1,"title":"朋友運動競賽","config":{"metrics":[{"key":"run","label":"跑步","maxValue":1440,"weight":2},{"key":"swim","label":"游泳","maxValue":1440,"weight":4},{"key":"gym","label":"重訓","maxValue":1440,"weight":1}],"displayDivisor":2,"displayUnit":"分"},"program":{"join_function":["join"],"submit_entry":["append_metric","sum_weighted","rank"]},"ui":[{"type":"title","label":"運動競賽"},{"type":"metric_form","label":"記錄分鐘"},{"type":"ranking","label":"排行榜"},{"type":"button","label":"加入","event":"join_function"}]}$b$::jsonb)) as templates(spec);
create function ifwee_private.immutable_version() returns trigger language plpgsql set search_path='' as $$
begin
 if (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') or old.status='revoked' then
  raise exception 'IMMUTABLE_VERSION' using errcode='22023';
 end if;
 return new;
end $$;
create trigger ifwee_immutable_version before update on public.function_versions for each row execute function ifwee_private.immutable_version();
create table public.action_instances(
 id uuid primary key, group_id uuid not null references public.groups(id) on delete cascade,
 version_id uuid not null references public.function_versions(id),
 created_by uuid not null references public.profiles(id),
 runtime_version text not null check(runtime_version='0.1'),
 revision bigint not null default 0 check(revision between 0 and 9007199254740991),
 proposal_revision bigint not null default 0 check(proposal_revision between 0 and 9007199254740991),
 status text not null check(status in ('collecting','feasible','confirmed','accepting_entries','expired')),
 params jsonb not null, state jsonb not null check(jsonb_typeof(state)='object'),
 deadline timestamptz not null, created_at timestamptz not null default now()
);
create index action_instances_group_idx on public.action_instances(group_id,created_at desc);
create table public.action_results(
 instance_id uuid primary key references public.action_instances(id) on delete cascade,
 revision bigint not null, safe_projection jsonb not null,
 updated_at timestamptz not null default now()
);
create table public.events(
 instance_id uuid not null references public.action_instances(id) on delete cascade,
 operation_id uuid not null, actor_id uuid not null references public.profiles(id),
 command_hash text not null check(command_hash ~ '^[0-9a-f]{64}$'),
 revision bigint not null, outcome jsonb not null, created_at timestamptz not null default now(),
 primary key(instance_id,operation_id), unique(instance_id,revision)
);
alter table public.function_versions enable row level security;
alter table public.action_instances enable row level security;
alter table public.action_results enable row level security;
alter table public.events enable row level security;
revoke all on public.function_versions,public.action_instances,public.action_results,public.events from public,anon,authenticated;
-- 本階段沒有客戶端直接讀寫 policy，包含私有 state、event log 與安全投影。
-- 僅 service_role 可執行以下 RPC；actor 必須由 Edge Auth getUser 得到，不能由 HTTP body 提供。
create function ifwee_private.runtime_members(p_group uuid,p_actor uuid,p_owner uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare members jsonb;
begin
 if p_actor is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 -- 與 Day 1 邀請加入/離開及 Day 2 聊天使用同一 group lock。
 perform 1 from public.groups where id=p_group for update;
 if not found or not exists(select 1 from public.group_members where group_id=p_group and user_id=p_actor and status='active') then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',user_id,'roles',case when user_id=p_owner then '["organizer"]'::jsonb else '[]'::jsonb end) order by user_id),'[]'::jsonb)
 into members from public.group_members where group_id=p_group and status='active';
 if jsonb_array_length(members)>12 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 return members;
end $$;
create function ifwee_private.runtime_catalog(p_actor uuid,p_group uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform ifwee_private.runtime_members(p_group,p_actor,null);
 return jsonb_build_object(
 'templates',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'spec',spec) order by template_key,version),'[]'::jsonb) from public.function_versions where status='published' and visibility='builtin'),
 'instances',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'title',v.spec->>'title','revision',i.revision,'deadline',i.deadline,'status',v.status) order by i.created_at desc),'[]'::jsonb) from public.action_instances i join public.function_versions v on v.id=i.version_id where i.group_id=p_group));
end $$;
create function ifwee_private.runtime_create(p_actor uuid,p_group uuid,p_version uuid,p_id uuid,p_deadline_ms bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare members jsonb; v public.function_versions%rowtype; i public.action_instances%rowtype; deadline_at timestamptz; state_value jsonb; projection jsonb; initial_status text;
begin
 members:=ifwee_private.runtime_members(p_group,p_actor,p_actor);
 if p_id is null or p_deadline_ms is null or p_deadline_ms<1 or p_deadline_ms>9007199254740991 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 select * into v from public.function_versions where id=p_version and visibility='builtin' and status='published' for share;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 select * into i from public.action_instances where id=p_id;
 if found then
  if i.group_id<>p_group or i.created_by<>p_actor or i.version_id<>p_version or floor(extract(epoch from i.deadline)*1000)::bigint<>p_deadline_ms then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return jsonb_build_object('instanceId',i.id,'revision',i.revision);
 end if;
 deadline_at:=to_timestamp(p_deadline_ms::double precision/1000);
 if deadline_at<=clock_timestamp() then raise exception 'EXPIRED' using errcode='22023';end if;
 if (select count(*) from public.action_instances where group_id=p_group)>=50 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 initial_status:=case when v.spec->'config' ? 'metrics' then 'accepting_entries' else 'collecting' end;
 state_value:=jsonb_build_object('id',p_id,'groupId',p_group,'ownerId',p_actor,'deadline',p_deadline_ms,'template',v.spec,'config',v.spec->'config','revision',0,'proposalRevision',0,'conditions','{}'::jsonb,'participants','[]'::jsonb,'entries','[]'::jsonb,'ranking','[]'::jsonb,'solution',null,'confirmed','[]'::jsonb,'events','[]'::jsonb);
 projection:=jsonb_build_object('revision',0,'proposalRevision',0,'title',v.spec->>'title','config',v.spec->'config','solution',null,'confirmed','[]'::jsonb,'ranking','[]'::jsonb,'participants','[]'::jsonb,'status',initial_status);
 insert into public.action_instances(id,group_id,version_id,created_by,runtime_version,status,params,state,deadline)
 values(p_id,p_group,p_version,p_actor,'0.1',initial_status,v.spec->'config',state_value,deadline_at);
 insert into public.action_results(instance_id,revision,safe_projection) values(p_id,0,projection);
 perform realtime.send(jsonb_build_object('instanceId',p_id,'revision',0),'function','group:'||p_group::text,true);
 return jsonb_build_object('instanceId',p_id,'revision',0);
end $$;
create function ifwee_private.runtime_load(p_actor uuid,p_id uuid,p_operation uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i public.action_instances%rowtype; v public.function_versions%rowtype; members jsonb; prior jsonb;
begin
 select * into i from public.action_instances where id=p_id;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 members:=ifwee_private.runtime_members(i.group_id,p_actor,i.created_by);
 select * into i from public.action_instances where id=p_id;
 select * into v from public.function_versions where id=i.version_id for share;
 if v.status<>'published' then raise exception 'TEMPLATE_REVOKED' using errcode='22023';end if;
 select jsonb_build_object('actor',actor_id,'hash',command_hash,'result',outcome) into prior from public.events where instance_id=p_id and operation_id=p_operation;
 return jsonb_build_object('state',i.state,'members',members,'now',floor(extract(epoch from clock_timestamp())*1000)::bigint,'prior',prior);
end $$;
create function ifwee_private.runtime_commit(p_actor uuid,p_id uuid,p_operation uuid,p_hash text,p_expected bigint,p_members jsonb,p_state jsonb,p_result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i public.action_instances%rowtype; v public.function_versions%rowtype; members jsonb; prior public.events%rowtype; projection jsonb; next_revision bigint;
begin
 select * into i from public.action_instances where id=p_id;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 members:=ifwee_private.runtime_members(i.group_id,p_actor,i.created_by);
 select * into i from public.action_instances where id=p_id for update;
 select * into v from public.function_versions where id=i.version_id for share;
 if v.status<>'published' then raise exception 'TEMPLATE_REVOKED' using errcode='22023';end if;
 select * into prior from public.events where instance_id=p_id and operation_id=p_operation;
 if found then
  if prior.actor_id<>p_actor or prior.command_hash<>p_hash then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return prior.outcome;
 end if;
 if i.deadline<=clock_timestamp() then raise exception 'EXPIRED' using errcode='22023';end if;
 if p_expected is distinct from i.revision or p_members is distinct from members then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
 if i.revision>=20000 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 next_revision:=i.revision+1;
 projection:=p_result->'projection';
 -- 服務端結果的完整性檢查；不信任客戶端傳入 state，RPC 僅服務角色。
 if p_operation is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
 or p_state->'id' is distinct from to_jsonb(p_id)
 or p_state->'groupId' is distinct from to_jsonb(i.group_id)
 or p_state->'ownerId' is distinct from to_jsonb(i.created_by)
 or p_state->'deadline' is distinct from i.state->'deadline'
 or p_state->'template' is distinct from v.spec
 or p_state->'revision' is distinct from to_jsonb(next_revision)
 or p_state->'events' is distinct from '[]'::jsonb
 or p_result->'ok' is distinct from 'true'::jsonb
 or p_result->'operationId' is distinct from to_jsonb(p_operation)
 or p_result->'revision' is distinct from to_jsonb(next_revision)
 or projection->'revision' is distinct from to_jsonb(next_revision)
 or projection->'proposalRevision' is distinct from p_state->'proposalRevision'
 or projection->'config' is distinct from p_state->'config'
 or projection->'title' is distinct from v.spec->'title'
 or jsonb_typeof(projection) is distinct from 'object'
 or (projection- array['revision','proposalRevision','status','title','config','solution','confirmed','ranking','participants'])<>'{}'::jsonb
 or octet_length(p_state::text)>4000000
 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 update public.action_instances set state=p_state,revision=next_revision,proposal_revision=(p_state->>'proposalRevision')::bigint,status=projection->>'status',params=p_state->'config' where id=p_id;
 update public.action_results set revision=next_revision,safe_projection=projection,updated_at=now() where instance_id=p_id;
 insert into public.events(instance_id,operation_id,actor_id,command_hash,revision,outcome) values(p_id,p_operation,p_actor,p_hash,next_revision,p_result);
 perform realtime.send(jsonb_build_object('instanceId',p_id,'revision',next_revision),'function','group:'||i.group_id::text,true);
 return p_result;
end $$;
create function public.ifwee_runtime_catalog(p_actor uuid,p_group uuid) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.runtime_catalog(p_actor,p_group)$$;
create function public.ifwee_runtime_create(p_actor uuid,p_group uuid,p_version uuid,p_id uuid,p_deadline_ms bigint) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.runtime_create(p_actor,p_group,p_version,p_id,p_deadline_ms)$$;
create function public.ifwee_runtime_load(p_actor uuid,p_id uuid,p_operation uuid) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.runtime_load(p_actor,p_id,p_operation)$$;
create function public.ifwee_runtime_commit(p_actor uuid,p_id uuid,p_operation uuid,p_hash text,p_expected bigint,p_members jsonb,p_state jsonb,p_result jsonb) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.runtime_commit(p_actor,p_id,p_operation,p_hash,p_expected,p_members,p_state,p_result)$$;
revoke all on function ifwee_private.immutable_version(),ifwee_private.runtime_members(uuid,uuid,uuid),ifwee_private.runtime_catalog(uuid,uuid),ifwee_private.runtime_create(uuid,uuid,uuid,uuid,bigint),ifwee_private.runtime_load(uuid,uuid,uuid),ifwee_private.runtime_commit(uuid,uuid,uuid,text,bigint,jsonb,jsonb,jsonb),public.ifwee_runtime_catalog(uuid,uuid),public.ifwee_runtime_create(uuid,uuid,uuid,uuid,bigint),public.ifwee_runtime_load(uuid,uuid,uuid),public.ifwee_runtime_commit(uuid,uuid,uuid,text,bigint,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant usage on schema ifwee_private to service_role;
grant execute on function ifwee_private.runtime_catalog(uuid,uuid),ifwee_private.runtime_create(uuid,uuid,uuid,uuid,bigint),ifwee_private.runtime_load(uuid,uuid,uuid),ifwee_private.runtime_commit(uuid,uuid,uuid,text,bigint,jsonb,jsonb,jsonb),public.ifwee_runtime_catalog(uuid,uuid),public.ifwee_runtime_create(uuid,uuid,uuid,uuid,bigint),public.ifwee_runtime_load(uuid,uuid,uuid),public.ifwee_runtime_commit(uuid,uuid,uuid,text,bigint,jsonb,jsonb,jsonb) to service_role;
commit;
