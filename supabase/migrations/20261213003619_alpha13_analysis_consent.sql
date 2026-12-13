begin;

create table ifwee_private.cooperation_analysis_jobs (
 id uuid primary key,
 group_id uuid not null references public.groups(id) on delete cascade,
 actor_id uuid not null references public.profiles(id),
 draft_id uuid not null,
 draft_version integer not null check(draft_version>0),
 provider text not null check(provider in ('local','gemini')),
 selection jsonb not null check(jsonb_typeof(selection)='array' and jsonb_array_length(selection) between 1 and 8),
 selection_hash text not null check(selection_hash ~ '^[a-f0-9]{64}$'),
 request_hash bytea not null,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 status text not null check(status in ('pending','disabled','ready','unrecognized')),
 result jsonb check(result is null or octet_length(result::text)<=8192),
 unique(group_id,actor_id,draft_id,draft_version)
);
alter table ifwee_private.cooperation_analysis_jobs enable row level security;
revoke all on ifwee_private.cooperation_analysis_jobs from public,anon,authenticated,service_role;

create function ifwee_private.cooperation_analysis(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 g uuid := (p_args->>'groupId')::uuid;
 job_id uuid := (p_args->>'jobId')::uuid;
 source jsonb;
 current_hash bytea;
 job ifwee_private.cooperation_analysis_jobs%rowtype;
 requested_draft_id uuid := (p_args->>'draftId')::uuid;
 requested_draft_version integer := (p_args->>'draftVersion')::integer;
 requested_provider text := p_args->>'provider';
 selected jsonb := p_args->'selection';
 at_time timestamptz;
begin
 if p_actor is null or g is null or job_id is null or
   p_action is null or p_action not in ('start','read','publish','revoke') then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 -- 與成員變更採相同鎖定順序，避免離群後領取或發布結果。
 perform from public.groups where id=g for update;
 if not found or not exists(select from public.group_members
   where group_id=g and user_id=p_actor and status='active') then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 at_time:=clock_timestamp();
 if p_action='start' then
  if requested_draft_id is null or requested_draft_version is null or requested_draft_version<1 or requested_provider is null or
    requested_provider not in ('local','gemini') or p_args->'consent' is distinct from 'true'::jsonb or
    jsonb_typeof(selected) is distinct from 'array' or jsonb_array_length(selected) not between 1 and 8 then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  current_hash:=extensions.digest(p_args::text,'sha256');
  select * into job from ifwee_private.cooperation_analysis_jobs where id=job_id;
  if found then
   if job.actor_id<>p_actor or job.group_id<>g or job.request_hash<>current_hash then
    raise exception 'OPERATION_CONFLICT' using errcode='23505';
   end if;
  else
   if exists(select from ifwee_private.cooperation_analysis_jobs j where j.group_id=g and j.actor_id=p_actor and
     j.draft_id=requested_draft_id and j.draft_version>=requested_draft_version) then
    raise exception 'REVISION_CONFLICT' using errcode='40001';
   end if;
   if (select count(*) from ifwee_private.cooperation_analysis_jobs j
      where j.group_id=g and j.actor_id=p_actor and expires_at>at_time)>=20 then
    raise exception 'RATE_LIMITED';
   end if;
   if (select count(distinct item->>'id') from jsonb_array_elements(selected) item)<>jsonb_array_length(selected) then
    raise exception 'INVALID_INPUT' using errcode='22023';
   end if;
   if exists(select from jsonb_array_elements(selected) item
    left join public.messages m on m.id=(item->>'id')::uuid and m.group_id=g and m.author_id=p_actor
    where m.id is null or length(m.body)>1500 or
     encode(extensions.digest(m.body,'sha256'),'hex') is distinct from item->>'hash') then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   update ifwee_private.cooperation_analysis_jobs j set revoked_at=at_time,result=null
    where j.group_id=g and j.actor_id=p_actor and j.draft_id=requested_draft_id and j.revoked_at is null;
   insert into ifwee_private.cooperation_analysis_jobs
    (id,group_id,actor_id,draft_id,draft_version,provider,selection,selection_hash,request_hash,expires_at,status)
    values(job_id,g,p_actor,requested_draft_id,requested_draft_version,requested_provider,selected,
     encode(extensions.digest(selected::text,'sha256'),'hex'),current_hash,at_time+interval '10 minutes',
     case when requested_provider='local' then 'pending' else 'disabled' end)
    returning * into job;
  end if;
 else
  select * into job from ifwee_private.cooperation_analysis_jobs
   where id=job_id and group_id=g and actor_id=p_actor;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if p_action='revoke' and job.revoked_at is null then
   update ifwee_private.cooperation_analysis_jobs set revoked_at=at_time,result=null where id=job_id returning * into job;
  end if;
 end if;
 if job.revoked_at is not null or job.expires_at<=at_time then
  return jsonb_build_object('jobId',job.id,'draftVersion',job.draft_version,
   'status',case when job.revoked_at is not null then 'revoked' else 'expired' end);
 end if;
 if p_action in ('read','publish') and job.status='pending' and job.provider='local' then
  select jsonb_agg(jsonb_build_object('id',m.id,'body',m.body) order by m.seq) into source
   from jsonb_array_elements(job.selection) item
   join public.messages m on m.id=(item->>'id')::uuid and m.group_id=g and m.author_id=p_actor
   where encode(extensions.digest(m.body,'sha256'),'hex')=item->>'hash';
  if jsonb_array_length(coalesce(source,'[]'::jsonb))<>jsonb_array_length(job.selection) then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
  if p_action='read' then
   return jsonb_build_object('jobId',job.id,'draftVersion',job.draft_version,'status','pending','source',source);
  end if;
  update ifwee_private.cooperation_analysis_jobs set
   result=nullif(p_args->'result','null'::jsonb), status=case
    when nullif(p_args->'result','null'::jsonb) is null then 'unrecognized' else 'ready' end
   where id=job_id returning * into job;
 end if;
 return jsonb_build_object('jobId',job.id,'draftVersion',job.draft_version,
  'status',job.status,'result',job.result);
end
$$;

create function public.ifwee_cooperation_analysis(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language sql security invoker set search_path='' as $$
 select ifwee_private.cooperation_analysis(p_actor,p_action,p_args)
$$;
revoke all on function ifwee_private.cooperation_analysis(uuid,text,jsonb),
 public.ifwee_cooperation_analysis(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function ifwee_private.cooperation_analysis(uuid,text,jsonb),
 public.ifwee_cooperation_analysis(uuid,text,jsonb) to service_role;

commit;
