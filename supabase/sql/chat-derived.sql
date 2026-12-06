-- 派生規格僅屬於單一實例；原始 Registry 版本不變，不發布新模板。
begin;
create function ifwee_private.runtime_create_derived(p_actor uuid,p_group uuid,p_version uuid,p_id uuid,p_deadline_ms bigint,p_spec jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare members jsonb; v public.function_versions%rowtype; i public.action_instances%rowtype; deadline_at timestamptz; state_value jsonb; projection jsonb; initial_status text; expected_ui jsonb;
begin
 members:=ifwee_private.runtime_members(p_group,p_actor,p_actor);
 if p_id is null or p_deadline_ms is null or p_deadline_ms<1 or p_deadline_ms>9007199254740991 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 select * into v from public.function_versions where id=p_version and status='published' and (visibility='builtin' or exists(select 1 from public.template_group_grants g where g.version_id=p_version and g.group_id=p_group and g.revoked_at is null)) for share;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 select jsonb_agg(case when u->>'type'='title' then jsonb_set(u,'{label}',p_spec->'title') when u->>'type'='metric_form' then jsonb_set(u,'{label}','"申報自己的紀錄"'::jsonb) else u end order by n) into expected_ui from jsonb_array_elements(v.spec->'ui') with ordinality as x(u,n);
 if jsonb_typeof(p_spec) is distinct from 'object' or octet_length(p_spec::text)>65536
 or (p_spec-array['title','config','ui']) is distinct from (v.spec-array['title','config','ui'])
 or jsonb_typeof(p_spec->'title') is distinct from 'string' or length(p_spec->>'title') not between 1 and 100
 or jsonb_typeof(p_spec->'config') is distinct from 'object'
 or (p_spec->'config' ? 'metrics') is distinct from (v.spec->'config' ? 'metrics')
 or p_spec->'ui' is distinct from expected_ui then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 select * into i from public.action_instances where id=p_id;
 if found then
  if i.group_id<>p_group or i.created_by<>p_actor or i.version_id<>p_version or i.state->'template' is distinct from p_spec or floor(extract(epoch from i.deadline)*1000)::bigint<>p_deadline_ms then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return jsonb_build_object('instanceId',i.id,'revision',i.revision);
 end if;
 deadline_at:=to_timestamp(p_deadline_ms::double precision/1000);
 if deadline_at<=clock_timestamp() then raise exception 'EXPIRED' using errcode='22023';end if;
 if (select count(*) from public.action_instances where group_id=p_group)>=50 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 initial_status:=case when p_spec->'config' ? 'metrics' then 'accepting_entries' else 'collecting' end;
 state_value:=jsonb_build_object('id',p_id,'groupId',p_group,'ownerId',p_actor,'deadline',p_deadline_ms,'template',p_spec,'config',p_spec->'config','revision',0,'proposalRevision',0,'conditions','{}'::jsonb,'participants','[]'::jsonb,'entries','[]'::jsonb,'ranking','[]'::jsonb,'solution',null,'confirmed','[]'::jsonb,'events','[]'::jsonb);
 projection:=jsonb_build_object('revision',0,'proposalRevision',0,'title',p_spec->>'title','config',p_spec->'config','solution',null,'confirmed','[]'::jsonb,'ranking','[]'::jsonb,'participants','[]'::jsonb,'status',initial_status);
 insert into public.action_instances(id,group_id,version_id,created_by,runtime_version,status,params,state,deadline)
 values(p_id,p_group,p_version,p_actor,'0.1',initial_status,p_spec->'config',state_value,deadline_at);
 insert into public.action_results(instance_id,revision,safe_projection) values(p_id,0,projection);
 perform realtime.send(jsonb_build_object('instanceId',p_id,'revision',0),'function','group:'||p_group::text,true);
 return jsonb_build_object('instanceId',p_id,'revision',0);
end $$;
create function public.ifwee_runtime_create_derived(p_actor uuid,p_group uuid,p_version uuid,p_id uuid,p_deadline_ms bigint,p_spec jsonb) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.runtime_create_derived(p_actor,p_group,p_version,p_id,p_deadline_ms,p_spec)$$;
revoke all on function ifwee_private.runtime_create_derived(uuid,uuid,uuid,uuid,bigint,jsonb),public.ifwee_runtime_create_derived(uuid,uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function ifwee_private.runtime_create_derived(uuid,uuid,uuid,uuid,bigint,jsonb),public.ifwee_runtime_create_derived(uuid,uuid,uuid,uuid,bigint,jsonb) to service_role;
create or replace function ifwee_private.runtime_catalog(p_actor uuid,p_group uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform ifwee_private.runtime_members(p_group,p_actor,null);
 return jsonb_build_object(
 'templates',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'spec',spec) order by template_key,version),'[]'::jsonb) from public.function_versions where status='published' and (visibility='builtin' or exists(select 1 from public.template_group_grants g where g.version_id=function_versions.id and g.group_id=p_group and g.revoked_at is null))),
 'instances',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'title',i.state->'template'->>'title','revision',i.revision,'deadline',i.deadline,'status',v.status) order by i.created_at desc),'[]'::jsonb) from public.action_instances i join public.function_versions v on v.id=i.version_id where i.group_id=p_group));
end $$;
create or replace function ifwee_private.runtime_commit(p_actor uuid,p_id uuid,p_operation uuid,p_hash text,p_expected bigint,p_members jsonb,p_state jsonb,p_result jsonb) returns jsonb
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
 or p_state->'template' is distinct from i.state->'template'
 or p_state->'revision' is distinct from to_jsonb(next_revision)
 or p_state->'events' is distinct from '[]'::jsonb
 or p_result->'ok' is distinct from 'true'::jsonb
 or p_result->'operationId' is distinct from to_jsonb(p_operation)
 or p_result->'revision' is distinct from to_jsonb(next_revision)
 or projection->'revision' is distinct from to_jsonb(next_revision)
 or projection->'proposalRevision' is distinct from p_state->'proposalRevision'
 or projection->'config' is distinct from p_state->'config'
 or projection->'title' is distinct from i.state->'template'->'title'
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
commit;
