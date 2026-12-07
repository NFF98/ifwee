-- Graph batch queue. Replaces unmerged PR13 queue for graph production; no automatic AI invocation.
begin;
create table ifwee_private.graph_batch_jobs(
 id uuid primary key,requester_id uuid not null references public.profiles(id),
 group_id uuid not null references public.groups(id) on delete cascade,
 description text not null check(char_length(description) between 1 and 2000),
 request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
 status text not null default 'queued' check(status in ('queued','running','needs_review','published','rejected','failed')),
 candidate jsonb,report jsonb,result_hash text references ifwee_private.graph_versions(hash),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check((status='published')=(result_hash is not null)),
 check(status not in ('needs_review','published') or (candidate is not null and report is not null))
);
create index graph_batch_actor_time on ifwee_private.graph_batch_jobs(requester_id,created_at);
create index graph_batch_group on ifwee_private.graph_batch_jobs(group_id);
alter table ifwee_private.graph_batch_jobs enable row level security;
revoke all on ifwee_private.graph_batch_jobs from public,anon,authenticated,service_role;
create function ifwee_private.graph_batch(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare g uuid;j ifwee_private.graph_batch_jobs%rowtype;jid uuid;descr text;h text;ctx jsonb;
begin
 if p_actor is null or jsonb_typeof(p_args) is distinct from 'object' or octet_length(p_args::text)>16000 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 g:=(p_args->>'groupId')::uuid;ctx:=ifwee_private.graph_context(p_actor,g);
 if p_action='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'description',b.description,'status',b.status,'candidate',case when b.status='published' and v.status='published' and gr.hash is not null and gr.revoked_at is null then b.candidate else null end,'createdAt',b.created_at) order by b.created_at desc) from ifwee_private.graph_batch_jobs b left join ifwee_private.graph_versions v on v.hash=b.result_hash left join ifwee_private.graph_grants gr on gr.hash=b.result_hash and gr.group_id=g where b.group_id=g and b.requester_id=p_actor),'[]'::jsonb);
 end if;
 if p_action='resolve' then
  jid:=(p_args->>'requestId')::uuid;
  select * into j from ifwee_private.graph_batch_jobs where id=jid and requester_id=p_actor and group_id=g;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if j.status<>'published' then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
  if not exists(select 1 from jsonb_array_elements(ctx->'library') x where x->'approval'->>'hash'=j.result_hash) then raise exception 'TEMPLATE_REVOKED' using errcode='22023';end if;
  return jsonb_build_object('hash',j.result_hash);
 end if;
 if p_action<>'submit' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if not (ctx->'context'->'groupApprovers' ? p_actor::text) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 jid:=(p_args->>'requestId')::uuid;descr:=p_args->>'description';h:=p_args->>'requestHash';
 if jid is null or descr is null or char_length(descr) not between 1 and 2000 or h is distinct from encode(extensions.digest(convert_to(descr,'UTF8'),'sha256'),'hex') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.profiles where id=p_actor for update;
 select * into j from ifwee_private.graph_batch_jobs where id=jid;
 if found then
  if j.requester_id<>p_actor or j.group_id<>g or j.request_hash<>h then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return jsonb_build_object('requestId',jid,'status',j.status);
 end if;
 if (select count(*) from ifwee_private.graph_batch_jobs where requester_id=p_actor and created_at>clock_timestamp()-interval '1 day')>=3 then raise exception 'RATE_LIMITED' using errcode='22023';end if;
 if (select count(*) from ifwee_private.graph_batch_jobs where requester_id=p_actor)>=20 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 insert into ifwee_private.graph_batch_jobs(id,requester_id,group_id,description,request_hash) values(jid,p_actor,g,descr,h);
 return jsonb_build_object('requestId',jid,'status','queued');
end $$;
create function public.ifwee_graph_batch(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language sql security invoker set search_path='' as $$select ifwee_private.graph_batch(p_actor,p_action,p_args)$$;
revoke all on function ifwee_private.graph_batch(uuid,text,jsonb),public.ifwee_graph_batch(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function ifwee_private.graph_batch(uuid,text,jsonb),public.ifwee_graph_batch(uuid,text,jsonb) to service_role;
create function ifwee_private.graph_batch_claim(p_id uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j ifwee_private.graph_batch_jobs%rowtype;
begin
 select * into j from ifwee_private.graph_batch_jobs where id=p_id for update;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 if j.status not in ('queued','running') then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
 update ifwee_private.graph_batch_jobs set status='running',updated_at=now() where id=p_id;
 return jsonb_build_object('description',j.description,'requestSha256',j.request_hash);
end $$;
create function ifwee_private.graph_batch_review(p_id uuid,p_candidate jsonb,p_report jsonb) returns text language plpgsql security invoker set search_path='' as $$
declare j ifwee_private.graph_batch_jobs%rowtype;h text;
begin
 select * into j from ifwee_private.graph_batch_jobs where id=p_id for update;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 if j.status<>'running' then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
 h:=p_report->>'hash';
 if jsonb_typeof(p_candidate) is distinct from 'object' or octet_length(p_candidate::text)>65536
 or p_candidate->'spec'->>'schemaVersion' is distinct from '0.2' or p_candidate->'spec'->>'runtimeVersion' is distinct from '0.2'
 or jsonb_typeof(p_report) is distinct from 'object' or octet_length(p_report::text)>65536
 or p_report->>'status' is distinct from 'needs_review' or p_report->>'independentSchema' is distinct from 'PASS'
 or p_report->>'requestSha256' is distinct from j.request_hash or p_report->'candidate' is distinct from p_candidate
 or h is null or h !~ '^[a-f0-9]{64}$' or p_report->>'sourceSha256' is null or p_report->>'sourceSha256' !~ '^[a-f0-9]{64}$'
 or jsonb_typeof(p_report->'checks') is distinct from 'array' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if jsonb_array_length(p_report->'checks')<6 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 update ifwee_private.graph_batch_jobs set status='needs_review',candidate=p_candidate,report=p_report,updated_at=now() where id=p_id;
 return h;
end $$;
create function ifwee_private.graph_batch_publish(p_id uuid,p_reviewer uuid) returns text language plpgsql security invoker set search_path='' as $$
declare j ifwee_private.graph_batch_jobs%rowtype;v ifwee_private.graph_versions%rowtype;h text;
begin
 select * into j from ifwee_private.graph_batch_jobs where id=p_id;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 perform 1 from public.groups where id=j.group_id and owner_id=j.requester_id for update;
 if not found or not exists(select 1 from public.group_members where group_id=j.group_id and user_id=j.requester_id and status='active') or not exists(select 1 from public.profiles where id=p_reviewer) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into j from ifwee_private.graph_batch_jobs where id=p_id for update;
 if j.status not in ('needs_review','published') then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
 h:=j.report->>'hash';
 select * into v from ifwee_private.graph_versions where hash=h for update;
 if found then
  if v.candidate<>j.candidate or v.status<>'published' then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  if exists(select 1 from ifwee_private.graph_grants where hash=h and group_id=j.group_id and revoked_at is not null) then raise exception 'TEMPLATE_REVOKED' using errcode='22023';end if;
  insert into ifwee_private.graph_grants(hash,group_id,granted_by) values(h,j.group_id,j.requester_id) on conflict(hash,group_id) do nothing;
 else
  h:=ifwee_private.publish_reviewed_graph(j.requester_id,p_reviewer,array[j.group_id],j.candidate,j.report);
 end if;
 update ifwee_private.graph_batch_jobs set status='published',result_hash=h,updated_at=now() where id=p_id;
 return h;
end $$;
create function ifwee_private.graph_batch_reject(p_id uuid,p_status text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_status is null or p_status not in ('rejected','failed') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 update ifwee_private.graph_batch_jobs set status=p_status,candidate=null,report=null,updated_at=now() where id=p_id and status in ('queued','running','needs_review');
 if not found then raise exception 'REVISION_CONFLICT' using errcode='40001';end if;
end $$;
revoke all on function ifwee_private.graph_batch_claim(uuid),ifwee_private.graph_batch_review(uuid,jsonb,jsonb),ifwee_private.graph_batch_publish(uuid,uuid),ifwee_private.graph_batch_reject(uuid,text) from public,anon,authenticated,service_role;
commit;
