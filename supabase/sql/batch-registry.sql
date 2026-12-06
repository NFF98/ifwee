-- 只新增管理員人工發布及群組授權。現有 Edge API/Runtime/前端無須變更。
begin;
alter table public.function_versions drop constraint function_versions_visibility_check;
alter table public.function_versions add constraint function_versions_visibility_check check(visibility in ('builtin','shared'));
create table public.template_group_grants(
 version_id uuid not null references public.function_versions(id),
 group_id uuid not null references public.groups(id) on delete cascade,
 granted_by uuid not null references public.profiles(id),
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 primary key(version_id,group_id)
);
create table public.generation_requests(
 id uuid primary key,
 requester_id uuid not null references public.profiles(id),
 request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
 source_hash text not null check(source_hash ~ '^[0-9a-f]{64}$'),
 validation_report jsonb not null check(jsonb_typeof(validation_report)='object' and octet_length(validation_report::text)<=65536),
 generator text not null check(generator in ('manual_ai','manual_spec')),
 status text not null check(status='published'),
 cost_usd_micros bigint not null check(cost_usd_micros=0),
 result_version_id uuid not null unique references public.function_versions(id),
 created_at timestamptz not null default now()
);
alter table public.template_group_grants enable row level security;
alter table public.generation_requests enable row level security;
revoke all on public.template_group_grants,public.generation_requests from public,anon,authenticated,service_role;
-- 防止 Supabase 預設 Data API grant 讓 service_role 繞過人工發布；runtime RPC 是 definer，無需直接表權限。
revoke all on public.function_versions from service_role;
-- 只限資料庫管理員手動操作；不是 public RPC，不接受 app 或 service_role 呼叫。
-- 必須先執行獨立 Python schema 與 Node 驗證，再由 Founder 明確批准同一 spec/hash。
create function ifwee_private.publish_reviewed_metric(p_request uuid,p_requester uuid,p_reviewer uuid,p_groups uuid[],p_spec jsonb,p_request_hash text,p_source_hash text,p_report jsonb,p_generator text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid; spec_digest text; existing public.generation_requests%rowtype; group_count integer;
begin
 if p_request is null or p_requester is null or p_reviewer is null or p_groups is null or cardinality(p_groups) not between 1 and 12
 or p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}$' or p_source_hash is null or p_source_hash !~ '^[0-9a-f]{64}$'
 or p_generator is null or p_generator not in ('manual_ai','manual_spec')
 or jsonb_typeof(p_spec) is distinct from 'object' or octet_length(p_spec::text)>65536
 or p_spec->>'schemaVersion' is distinct from '0.1' or p_spec->>'runtimeVersion' is distinct from '0.1'
 or p_spec->>'templateKey' is null or p_spec->>'templateKey' !~ '^[a-z][a-z0-9_]{0,47}$' or p_spec->>'templateKey' in ('conditional_activity','sport_challenge')
 or p_spec->>'version' is null or p_spec->>'version' !~ '^[1-9][0-9]{0,5}$'
 or jsonb_typeof(p_spec->'config'->'metrics') is distinct from 'array'
 or p_spec->'program' is distinct from '{"join_function":["join"],"submit_entry":["append_metric","sum_weighted","rank"]}'::jsonb
 or jsonb_typeof(p_report) is distinct from 'object' or octet_length(p_report::text)>65536
 or p_report->>'status' is distinct from 'needs_review'
 or p_report->>'sourceSha256' is distinct from p_source_hash
 or p_report->'template' is distinct from p_spec
 or p_report->>'independentSchema' is distinct from 'PASS'
 or jsonb_typeof(p_report->'checks') is distinct from 'array'
 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if jsonb_array_length(p_report->'checks')<6 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 -- 確認指定群組全為 requester 擁有且 active；不可任意向外部群組發布。
 perform 1 from public.groups where id=any(p_groups) order by id for update;
 select count(*) into group_count from public.groups g join public.group_members m on m.group_id=g.id and m.user_id=p_requester and m.status='active' where g.id=any(p_groups) and g.owner_id=p_requester;
 if group_count<>cardinality(p_groups) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if not exists(select 1 from public.profiles where id=p_reviewer) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 spec_digest:=encode(extensions.digest(p_spec::text,'sha256'),'hex');
 select * into existing from public.generation_requests where id=p_request;
 if found then
  if existing.requester_id<>p_requester or existing.request_hash<>p_request_hash or existing.source_hash<>p_source_hash or existing.generator<>p_generator or existing.validation_report<>p_report
  or not exists(select 1 from public.function_versions v where v.id=existing.result_version_id and v.spec_hash=spec_digest and v.reviewed_by=p_reviewer and v.status='published')
  or (select count(*) from public.template_group_grants where version_id=existing.result_version_id and group_id=any(p_groups) and revoked_at is null)<>cardinality(p_groups)
  or (select count(*) from public.template_group_grants where version_id=existing.result_version_id)<>cardinality(p_groups)
  then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return existing.result_version_id;
 end if;
 -- 初版只新增新 key v1；fork/parent 與更高版本另行驗收，不冒充已支援。
 if p_spec->>'version'<>'1' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 insert into public.function_versions(template_key,version,author_id,spec,spec_hash,status,visibility,reviewed_by)
 values(p_spec->>'templateKey',1,p_requester,p_spec,spec_digest,'published','shared',p_reviewer) returning id into v_id;
 insert into public.template_group_grants(version_id,group_id,granted_by) select v_id,g,p_requester from unnest(p_groups) g;
 insert into public.generation_requests(id,requester_id,request_hash,source_hash,validation_report,generator,status,cost_usd_micros,result_version_id)
 values(p_request,p_requester,p_request_hash,p_source_hash,p_report,p_generator,'published',0,v_id);
 return v_id;
end $$;
revoke all on function ifwee_private.publish_reviewed_metric(uuid,uuid,uuid,uuid[],jsonb,text,text,jsonb,text) from public,anon,authenticated,service_role;
create or replace function ifwee_private.runtime_catalog(p_actor uuid,p_group uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform ifwee_private.runtime_members(p_group,p_actor,null);
 return jsonb_build_object(
 'templates',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'spec',spec) order by template_key,version),'[]'::jsonb) from public.function_versions where status='published' and (visibility='builtin' or exists(select 1 from public.template_group_grants g where g.version_id=function_versions.id and g.group_id=p_group and g.revoked_at is null))),
 'instances',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'title',v.spec->>'title','revision',i.revision,'deadline',i.deadline,'status',v.status) order by i.created_at desc),'[]'::jsonb) from public.action_instances i join public.function_versions v on v.id=i.version_id where i.group_id=p_group));
end $$;
create or replace function ifwee_private.runtime_create(p_actor uuid,p_group uuid,p_version uuid,p_id uuid,p_deadline_ms bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare members jsonb; v public.function_versions%rowtype; i public.action_instances%rowtype; deadline_at timestamptz; state_value jsonb; projection jsonb; initial_status text;
begin
 members:=ifwee_private.runtime_members(p_group,p_actor,p_actor);
 if p_id is null or p_deadline_ms is null or p_deadline_ms<1 or p_deadline_ms>9007199254740991 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 select * into v from public.function_versions where id=p_version and status='published' and (visibility='builtin' or exists(select 1 from public.template_group_grants g where g.version_id=p_version and g.group_id=p_group and g.revoked_at is null)) for share;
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
commit;
