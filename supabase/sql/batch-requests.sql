-- 人工批次佇列：只有經本人確認的去識別規則，禁止聊天原文自動匯入。
begin;
create table public.batch_jobs(
 id uuid primary key, requester_id uuid not null references public.profiles(id),
 group_id uuid not null references public.groups(id) on delete cascade,
 description text not null check(char_length(description) between 1 and 2000),
 request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
 status text not null default 'queued' check(status in ('queued','running','needs_review','rejected','failed','published')),
 candidate jsonb, source_hash text, validation_report jsonb,
 result_version_id uuid references public.function_versions(id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check((status='published')=(result_version_id is not null)),
 check(status not in ('needs_review','published') or (candidate is not null and source_hash is not null and validation_report is not null))
);
create index batch_jobs_requester_created_idx on public.batch_jobs(requester_id,created_at desc);
create index batch_jobs_group_idx on public.batch_jobs(group_id,created_at desc);
alter table public.batch_jobs enable row level security;
revoke all on public.batch_jobs from public,anon,authenticated,service_role;
create function ifwee_private.batch_submit(p_actor uuid,p_group uuid,p_id uuid,p_description text,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.batch_jobs%rowtype;
begin
 if p_actor is null or p_id is null or p_description is null or char_length(p_description) not between 1 and 2000 or p_hash is null
 or p_hash is distinct from encode(extensions.digest(p_description,'sha256'),'hex') then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 perform 1 from public.groups where id=p_group and owner_id=p_actor for update;
 if not found or not exists(select 1 from public.group_members where group_id=p_group and user_id=p_actor and status='active') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.profiles where id=p_actor for update;
 select * into old from public.batch_jobs where id=p_id;
 if found then
  if old.requester_id<>p_actor or old.group_id<>p_group or old.request_hash<>p_hash then raise exception 'OPERATION_CONFLICT' using errcode='23505';end if;
  return jsonb_build_object('requestId',old.id,'status',old.status);
 end if;
 if (select count(*) from public.batch_jobs where requester_id=p_actor and created_at>clock_timestamp()-interval '1 day')>=3 then raise exception 'RATE_LIMITED' using errcode='22023';end if;
 if (select count(*) from public.batch_jobs where requester_id=p_actor)>=20 then raise exception 'LIMIT_EXCEEDED' using errcode='22023';end if;
 insert into public.batch_jobs(id,requester_id,group_id,description,request_hash) values(p_id,p_actor,p_group,p_description,p_hash);
 return jsonb_build_object('requestId',p_id,'status','queued');
end $$;
create function ifwee_private.batch_list(p_actor uuid,p_group uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.group_members where group_id=p_group and user_id=p_actor and status='active') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',j.id,'description',j.description,'status',j.status,'createdAt',j.created_at,'candidate',case when j.status in ('needs_review','published') then j.candidate else null end,'templateVersionId',case when v.status='published' then j.result_version_id else null end) order by j.created_at desc) from public.batch_jobs j left join public.function_versions v on v.id=j.result_version_id where j.group_id=p_group and j.requester_id=p_actor),'[]'::jsonb);
end $$;
create function public.ifwee_batch_submit(p_actor uuid,p_group uuid,p_id uuid,p_description text,p_hash text) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.batch_submit(p_actor,p_group,p_id,p_description,p_hash)$$;
create function public.ifwee_batch_list(p_actor uuid,p_group uuid) returns jsonb language sql security invoker set search_path='' as $$select ifwee_private.batch_list(p_actor,p_group)$$;
revoke all on function ifwee_private.batch_submit(uuid,uuid,uuid,text,text),ifwee_private.batch_list(uuid,uuid),public.ifwee_batch_submit(uuid,uuid,uuid,text,text),public.ifwee_batch_list(uuid,uuid) from public,anon,authenticated;
grant execute on function ifwee_private.batch_submit(uuid,uuid,uuid,text,text),ifwee_private.batch_list(uuid,uuid),public.ifwee_batch_submit(uuid,uuid,uuid,text,text),public.ifwee_batch_list(uuid,uuid) to service_role;
-- 以下只給 DB 管理員。人工運行與獨立驗證結果不是可由客戶端設定的欄位。
create function ifwee_private.batch_transition(p_id uuid,p_status text,p_candidate jsonb default null,p_source_hash text default null,p_report jsonb default null) returns void
language plpgsql security invoker set search_path='' as $$
declare j public.batch_jobs%rowtype;
begin
 select * into j from public.batch_jobs where id=p_id for update;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 if not ((j.status='queued' and p_status in ('running','rejected')) or (j.status='running' and p_status in ('needs_review','failed','rejected')) or (j.status='needs_review' and p_status='rejected')) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 if p_status='needs_review' then
  if jsonb_typeof(p_candidate) is distinct from 'object' or octet_length(p_candidate::text)>65536 or p_source_hash is null or p_source_hash !~ '^[0-9a-f]{64}$'
  or jsonb_typeof(p_report) is distinct from 'object' or octet_length(p_report::text)>65536
  or p_report->>'status' is distinct from 'needs_review' or p_report->>'independentSchema' is distinct from 'PASS'
  or p_report->'template' is distinct from p_candidate or p_report->>'sourceSha256' is distinct from p_source_hash
  or jsonb_typeof(p_report->'checks') is distinct from 'array' then raise exception 'INVALID_INPUT' using errcode='22023';end if;
  if jsonb_array_length(p_report->'checks')<6 then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 elsif p_candidate is not null or p_source_hash is not null or p_report is not null then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 update public.batch_jobs set status=p_status,candidate=p_candidate,source_hash=p_source_hash,validation_report=p_report,updated_at=now() where id=p_id;
end $$;
create function ifwee_private.batch_publish(p_id uuid,p_reviewer uuid,p_groups uuid[],p_generator text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare j public.batch_jobs%rowtype; v uuid;
begin
 select * into j from public.batch_jobs where id=p_id for update;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002';end if;
 if j.status not in ('needs_review','published') or p_groups is null or not (j.group_id=any(p_groups)) then raise exception 'INVALID_INPUT' using errcode='22023';end if;
 v:=ifwee_private.publish_reviewed_metric(j.id,j.requester_id,p_reviewer,p_groups,j.candidate,j.request_hash,j.source_hash,j.validation_report,p_generator);
 update public.batch_jobs set status='published',result_version_id=v,updated_at=now() where id=p_id;
 return v;
end $$;
revoke all on function ifwee_private.batch_transition(uuid,text,jsonb,text,jsonb),ifwee_private.batch_publish(uuid,uuid,uuid[],text) from public,anon,authenticated,service_role;
commit;
