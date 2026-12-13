begin;

alter table ifwee_private.cooperation_proposals
 add column disputed_by uuid[] not null default '{}';

create table ifwee_private.cooperation_reward_intents (
 round_id uuid not null references ifwee_private.cooperation_proposals(round_id) on delete cascade,
 actor_id uuid not null references public.profiles(id),
 success_revision integer not null check (success_revision>=0),
 created_at timestamptz not null default clock_timestamp(),
 primary key(round_id,actor_id,success_revision)
);
alter table ifwee_private.cooperation_reward_intents enable row level security;
revoke all on ifwee_private.cooperation_reward_intents from public,anon,authenticated,service_role;

create or replace function ifwee_private.cooperation_round(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 g uuid := (p_args->>'groupId')::uuid;
 rid uuid := (p_args->>'roundId')::uuid;
 op uuid := (p_args->>'operationId')::uuid;
 roster bigint;
 now_ms bigint;
 round ifwee_private.cooperation_proposals%rowtype;
 prior ifwee_private.cooperation_round_operations%rowtype;
 input ifwee_private.cooperation_round_inputs%rowtype;
 patch jsonb := p_args->'value';
 mode text := p_args->>'mode';
 fingerprint bytea;
 people uuid[];
 first_start bigint;
 last_end bigint;
 is_public boolean := true;
 next_revision integer;
 expected_revision integer := (p_args->>'expectedRevision')::integer;
begin
 if p_actor is null or g is null or rid is null or p_action is null or
    p_action not in ('load','input','select','confirm','refuse','fulfill','dispute','reward') then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 if p_action='load' then
  select typed_roster_revision into roster from public.groups where id=g for share;
 else
  select typed_roster_revision into roster from public.groups where id=g for update;
 end if;
 if roster is null or not exists(select from public.group_members where group_id=g and user_id=p_actor and status='active') then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 select * into round from ifwee_private.cooperation_proposals where round_id=rid and group_id=g;
 if not found or round.roster_revision<>roster or not (p_actor=any(round.eligible)) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 now_ms := floor(extract(epoch from clock_timestamp())*1000);
 select * into input from ifwee_private.cooperation_round_inputs where round_id=rid and actor_id=p_actor;
 if p_action='load' then
  if round.status not in ('active','completed') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if round.status='active' and now_ms>=round.deadline_ms then raise exception 'EXPIRED'; end if;
  return jsonb_build_object('goal',round.goal,'title',round.title,'proposer',round.proposer_id,'revision',round.revision,
   'status',round.status,'deadline',round.deadline_ms,'now',now_ms,
   'members',(select coalesce(jsonb_agg(jsonb_build_object('id',user_id,'name',display_name,'roles',
      case when role='owner' then '["organizer"]'::jsonb else '[]'::jsonb end) order by user_id),'[]'::jsonb)
     from public.group_members join public.profiles on profiles.id=group_members.user_id where group_id=g and status='active' and user_id=any(round.eligible)),
   'mine',case when input.actor_id is null then null else jsonb_build_object('value',input.private_input,
      'shared',input.shared_input is not null,'privateRevision',input.private_revision) end,
   'shared',(select coalesce(jsonb_object_agg(actor_id,shared_input),'{}'::jsonb)
    from ifwee_private.cooperation_round_inputs where round_id=rid and shared_input is not null),
   'plan',round.plan,'confirmed',to_jsonb(round.confirmed),'fulfilled',to_jsonb(round.fulfilled),
   'disputed',cardinality(round.disputed_by)>0,
   'inquiryAttempts',(select count(*) from ifwee_private.cooperation_round_operations
     where round_id=rid and inquiry_request_hash is not null),
   'knowledgeVersion',(select jsonb_build_object('id',spec.id,'version',spec.version,
     'sourceHash',spec.source_hash,'contentHash',spec.content_hash)
    from ifwee_private.cooperation_discovery_versions spec
    join ifwee_private.cooperation_discovery_approvals approval on approval.version_id=spec.id
    where spec.id=round.discovery_version and approval.revoked_at is null),
   'rewardRecorded',exists(select from ifwee_private.cooperation_reward_intents
     where round_id=rid and actor_id=p_actor and success_revision=round.revision));
 end if;
 if op is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 -- 可信宿主重新求出的方案不是客戶端請求的一部分；重試只比對本人確認過的摘要。
 fingerprint := extensions.digest(jsonb_build_array(p_action,p_args-'plan')::text,'sha256');
 select * into prior from ifwee_private.cooperation_round_operations where round_id=rid and operation_id=op;
 if found then
  if prior.actor_id<>p_actor or prior.request_hash<>fingerprint then raise exception 'OPERATION_CONFLICT'; end if;
  return jsonb_build_object('revision',prior.revision,'replayed',true);
 end if;
 if round.plan is not null then
  select array(select value::uuid from jsonb_array_elements_text(round.plan->'participants')) into people;
 end if;
 if p_action='reward' then
  if round.status<>'completed' or cardinality(round.disputed_by)>0 or
     not coalesce(p_actor=any(people),false) or round.plan->>'digest' is distinct from p_args->>'digest' then
   raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if expected_revision is distinct from round.revision then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
  insert into ifwee_private.cooperation_reward_intents(round_id,actor_id,success_revision)
  values(rid,p_actor,round.revision) on conflict do nothing;
  insert into ifwee_private.cooperation_round_operations values(rid,op,p_actor,fingerprint,round.revision);
  return jsonb_build_object('revision',round.revision,'replayed',false);
 end if;
 if round.status<>'active' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if now_ms>=round.deadline_ms then raise exception 'EXPIRED'; end if;
 -- 確認與回報綁選中方案的版本。全域 revision 仍用於嚴格的選擇與共享。
 if (p_action<>'input' or mode<>'private') and expected_revision is distinct from round.revision then
  if not coalesce((p_action in ('confirm','refuse','fulfill','dispute') and
     round.plan->>'digest'=p_args->>'digest' and
     expected_revision between (round.plan->>'selectedAtRevision')::integer and round.revision)
    or (p_action='input' and mode in ('share','withdraw') and p_args->'inquiry' is null and round.plan is null and
     expected_revision between 0 and round.revision),false) then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
 end if;
 if cardinality(round.disputed_by)>0 and p_action<>'dispute' and not (p_action='input' and mode='private') then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 if p_action='input' then
  if mode is null or mode not in ('private','share','withdraw') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if (p_args->>'privateRevision')::integer is distinct from coalesce(input.private_revision,0) then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
  if mode='withdraw' then
   if input.shared_input is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
   patch := input.private_input;
  elsif patch->>'kind' is distinct from round.goal->>'kind' then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  is_public := mode<>'private';
  if is_public and round.goal->>'kind'='resource' and round.plan is not null and not (p_actor=any(people)) then
   -- 同類資源的新選項不改變既定分配及涉及人員。
   null;
  elsif is_public and cardinality(round.confirmed)>0 and cardinality(round.confirmed)=cardinality(people) then
   -- 已承諾後撤回分享仍生效；已提交的履行記錄保留於操作收據。
   if mode<>'withdraw' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  end if;
  insert into ifwee_private.cooperation_round_inputs values(
   rid,p_actor,patch,case when mode='share' then patch end,1
  ) on conflict (round_id,actor_id) do update set
   private_input=excluded.private_input,
   shared_input=case when mode='private' then cooperation_round_inputs.shared_input else excluded.shared_input end,
   private_revision=cooperation_round_inputs.private_revision+1;
  if is_public and not coalesce(round.goal->>'kind'='resource' and round.plan is not null and not (p_actor=any(people)),false) then
   round.plan:=null; round.confirmed:='{}'; round.fulfilled:='{}';
  end if;
 elsif p_action='select' then
  if round.plan is not null then raise exception 'REVISION_CONFLICT' using errcode='40001'; end if;
  patch := p_args->'plan';
  select array(select value::uuid from jsonb_array_elements_text(patch->'participants')) into people;
  if patch is null or patch->>'digest' is distinct from p_args->>'digest' or cardinality(people)<1
     or not (p_actor=any(people) or p_actor=round.proposer_id) or not (people <@ round.eligible) then
   raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if patch ? 'scheduled' and (patch#>>'{scheduled,start}')::bigint*60000<now_ms then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
  if exists(select from jsonb_array_elements(coalesce(patch->'steps','[]'::jsonb)) step
    where step->>'kind'='delegate' and (step->>'start')::bigint*60000<now_ms) then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
  round.plan := patch || jsonb_build_object('selectedAtRevision',round.revision+1);
 else
  if round.plan is null or round.plan->>'digest' is distinct from p_args->>'digest' or not (p_actor=any(people)) then
   raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  select min((step->>'start')::bigint),max((step->>'end')::bigint) into first_start,last_end
   from jsonb_array_elements(coalesce(round.plan->'steps','[]'::jsonb)) step where step->>'kind'='delegate';
  if p_action='dispute' then
   if cardinality(round.confirmed)<>cardinality(people) or p_actor=any(round.disputed_by) then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   round.disputed_by:=array_append(round.disputed_by,p_actor);
  elsif p_action='fulfill' then
   if cardinality(round.confirmed)<>cardinality(people) or p_actor=any(round.fulfilled) then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   if greatest((round.plan#>>'{scheduled,end}')::bigint,last_end)*60000>now_ms then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   round.fulfilled:=array_append(round.fulfilled,p_actor);
   if cardinality(round.fulfilled)=cardinality(people) then round.status:='completed'; end if;
  elsif cardinality(round.confirmed)=cardinality(people) or p_actor=any(round.confirmed) then
   raise exception 'FORBIDDEN' using errcode='42501';
  elsif p_action='refuse' then
   round.plan:=null; round.confirmed:='{}'; round.fulfilled:='{}';
   update ifwee_private.cooperation_round_inputs set shared_input=null,private_revision=private_revision+1
    where round_id=rid and actor_id=p_actor;
  else
   if least((round.plan#>>'{scheduled,start}')::bigint,first_start)*60000<now_ms then
    raise exception 'EXPIRED';
   end if;
   round.confirmed:=array_append(round.confirmed,p_actor);
  end if;
 end if;
 next_revision := round.revision + case when is_public then 1 else 0 end;
 if is_public then
  update ifwee_private.cooperation_proposals set revision=next_revision,status=round.status,
   plan=round.plan,confirmed=round.confirmed,fulfilled=round.fulfilled,disputed_by=round.disputed_by where round_id=rid;
  perform realtime.send(jsonb_build_object('proposalId',round.id,'revision',next_revision),'cooperation','group:'||g::text,true);
 end if;
 insert into ifwee_private.cooperation_round_operations values(rid,op,p_actor,fingerprint,next_revision);
 return jsonb_build_object('revision',next_revision,'replayed',false);
end $$;

commit;
