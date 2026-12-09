begin;

create table ifwee_private.cooperation_proposals (
 id uuid primary key,
 group_id uuid not null references public.groups(id) on delete cascade,
 proposer_id uuid not null references public.profiles(id),
 owner_id uuid not null references public.profiles(id),
 title text not null check(char_length(title) between 1 and 100),
 summary text not null check(char_length(summary) between 1 and 500),
 goal jsonb not null check(jsonb_typeof(goal)='object' and octet_length(goal::text)<=2048),
 policy jsonb not null,
 eligible uuid[] not null,
 required_voter uuid,
 threshold integer not null check(threshold > 0),
 policy_version integer not null default 1 check(policy_version=1),
 roster_revision bigint not null,
 created_at timestamptz not null default clock_timestamp(),
 deadline_ms bigint not null,
 revision integer not null default 0 check(revision >= 0),
 status text not null default 'pending' check(status in ('pending','active','declined','cancelled','completed')),
 round_id uuid unique,
 request_hash bytea not null,
 check (threshold <= cardinality(eligible)),
 check (status <> 'active' or round_id is not null),
 check (status not in ('pending','declined') or round_id is null)
);
create index cooperation_proposals_group_created on ifwee_private.cooperation_proposals(group_id,created_at desc,id);
create table ifwee_private.cooperation_votes (
 proposal_id uuid not null references ifwee_private.cooperation_proposals(id) on delete cascade,
 voter_id uuid not null references public.profiles(id),
 decision text not null check(decision in ('accept','decline')),
 primary key(proposal_id,voter_id)
);
create table ifwee_private.cooperation_proposal_operations (
 proposal_id uuid not null references ifwee_private.cooperation_proposals(id) on delete cascade,
 operation_id uuid not null,
 actor_id uuid not null references public.profiles(id),
 request_hash bytea not null,
 revision integer not null,
 primary key(proposal_id,operation_id),
 unique(proposal_id,revision)
);
alter table ifwee_private.cooperation_proposals enable row level security;
alter table ifwee_private.cooperation_votes enable row level security;
alter table ifwee_private.cooperation_proposal_operations enable row level security;
revoke all on ifwee_private.cooperation_proposals,ifwee_private.cooperation_votes,ifwee_private.cooperation_proposal_operations
 from public,anon,authenticated,service_role;

create function ifwee_private.cooperation(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 g uuid := (p_args->>'groupId')::uuid;
 pid uuid := (p_args->>'proposalId')::uuid;
 op uuid := (p_args->>'operationId')::uuid;
 group_owner uuid;
 roster bigint;
 now_ms bigint;
 deadline bigint;
 kind text := p_args#>>'{policy,kind}';
 policy_value integer := (p_args#>>'{policy,value}')::integer;
 decision text := p_args->>'decision';
 members uuid[];
 required_actor uuid;
 required_count integer;
 yes_count integer;
 declined_count integer;
 required_vote text;
 next_status text;
 next_round uuid;
 next_revision integer;
 fingerprint bytea;
 proposal ifwee_private.cooperation_proposals%rowtype;
 prior ifwee_private.cooperation_proposal_operations%rowtype;
begin
 if p_actor is null or g is null or p_action is null or p_action not in ('list','propose','respond','cancel') then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 -- 沿用通訊、加入及離群的群組鎖；只持鎖執行短交易。
 if p_action='list' then
  select owner_id,typed_roster_revision into group_owner,roster from public.groups where id=g for share;
 else
  select owner_id,typed_roster_revision into group_owner,roster from public.groups where id=g for update;
 end if;
 if group_owner is null or not exists (
  select from public.group_members where group_id=g and user_id=p_actor and status='active'
 ) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 now_ms := floor(extract(epoch from clock_timestamp())*1000);

 if p_action='list' then
  return (
   select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'title',p.title,'summary',p.summary,'policy',p.policy,'policyVersion',p.policy_version,
    'deadline',p.deadline_ms,'revision',p.revision,'status',current.status,'roundId',p.round_id,
    'myVote',mine.decision,'eligibleCount',cardinality(p.eligible),'requiredCount',p.threshold,
    'acceptCount',(select count(*) from ifwee_private.cooperation_votes vote where vote.proposal_id=p.id and vote.decision='accept'),
    'allowedActions',to_jsonb(array_remove(array[
     case when current.status='pending' and mine.decision is null and p_actor=any(p.eligible) then 'accept' end,
     case when current.status='pending' and mine.decision is null and p_actor=any(p.eligible) then 'decline' end,
     case when current.status in ('pending','active') and p_actor in (p.proposer_id,p.owner_id) then 'cancel' end
    ],null))
   ) order by (current.status in ('pending','active')) desc,p.created_at desc,p.id),'[]'::jsonb)
   from (
    select * from ifwee_private.cooperation_proposals
    where group_id=g
    order by (status in ('pending','active') and deadline_ms>now_ms and roster_revision=roster) desc,created_at desc,id
    limit 100
   ) p
   cross join lateral (select case
    when p.status not in ('pending','active') then p.status
    when p.deadline_ms<=now_ms then 'expired'
    when p.roster_revision<>roster then 'roster_changed'
    else p.status end as status) current
   left join ifwee_private.cooperation_votes mine on mine.proposal_id=p.id and mine.voter_id=p_actor
  );
 end if;

 if pid is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 fingerprint := extensions.digest(jsonb_build_array(p_action,p_args)::text,'sha256');
 select * into proposal from ifwee_private.cooperation_proposals where id=pid and group_id=g;
 if p_action='propose' then
  if found then
   if proposal.proposer_id<>p_actor or proposal.request_hash<>fingerprint then raise exception 'OPERATION_CONFLICT'; end if;
   return jsonb_build_object('proposalId',pid,'revision',0,'replayed',true);
  end if;
  deadline := (p_args->>'deadline')::bigint;
  if deadline is null or deadline<=now_ms or deadline>now_ms+2592000000 then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if (select count(*) from ifwee_private.cooperation_proposals where group_id=g and roster_revision=roster
      and status in ('pending','active') and deadline_ms>now_ms)>=50
     or (select count(*) from ifwee_private.cooperation_proposals where group_id=g and created_at>clock_timestamp()-interval '1 day')>=250 then
   raise exception 'LIMIT_EXCEEDED' using errcode='22023';
  end if;
  select array(select user_id from public.group_members where group_id=g and status='active' order by user_id limit 201) into members;
  if cardinality(members)<2 or cardinality(members)>200 then raise exception 'LIMIT_EXCEEDED' using errcode='22023'; end if;
  case kind
   when 'proposer_plus_one' then required_actor:=p_actor; required_count:=2;
   when 'owner_only' then required_actor:=group_owner; required_count:=1;
   when 'owner_plus' then required_actor:=group_owner; required_count:=policy_value+1;
   when 'proportion' then required_count:=ceil(cardinality(members)::numeric*policy_value/100);
   when 'all' then required_count:=cardinality(members);
   else raise exception 'INVALID_INPUT' using errcode='22023';
  end case;
  if required_count is null or required_count not between 1 and cardinality(members) then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  next_status := 'pending';
  if required_count=1 and (required_actor is null or required_actor=p_actor) then
   next_status := 'active';
   next_round := gen_random_uuid();
  end if;
  insert into ifwee_private.cooperation_proposals(
   id,group_id,proposer_id,owner_id,title,summary,goal,policy,eligible,required_voter,threshold,roster_revision,
   deadline_ms,status,round_id,request_hash
  ) values (
   pid,g,p_actor,group_owner,p_args->>'title',p_args->>'summary',p_args->'goal',p_args->'policy',members,required_actor,required_count,
   roster,deadline,next_status,next_round,fingerprint
  ) on conflict(id) do nothing;
  if not found then raise exception 'OPERATION_CONFLICT'; end if;
  insert into ifwee_private.cooperation_votes values(pid,p_actor,'accept');
  next_revision := 0;
 else
  if not found or op is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  select * into prior from ifwee_private.cooperation_proposal_operations where proposal_id=pid and operation_id=op;
  if found then
   if prior.actor_id<>p_actor or prior.request_hash<>fingerprint then raise exception 'OPERATION_CONFLICT'; end if;
   return jsonb_build_object('proposalId',pid,'revision',prior.revision,'replayed',true);
  end if;
  if (p_args->>'expectedRevision')::integer is distinct from proposal.revision or proposal.roster_revision<>roster then
   raise exception 'REVISION_CONFLICT' using errcode='40001';
  end if;
  if proposal.deadline_ms<=now_ms then raise exception 'EXPIRED'; end if;
  next_round := proposal.round_id;
  if p_action='cancel' then
   if proposal.status not in ('pending','active') or p_actor not in (proposal.proposer_id,proposal.owner_id) then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   next_status := 'cancelled';
  else
   if decision is null or decision not in ('accept','decline') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
   if proposal.status<>'pending' or not (p_actor=any(proposal.eligible)) then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   insert into ifwee_private.cooperation_votes values(pid,p_actor,decision) on conflict do nothing;
   if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   select count(*) filter (where vote.decision='accept'),count(*) filter (where vote.decision='decline'),
    max(vote.decision) filter (where voter_id=proposal.required_voter)
    into yes_count,declined_count,required_vote from ifwee_private.cooperation_votes vote where proposal_id=pid;
   next_status := 'pending';
   if required_vote='decline' or cardinality(proposal.eligible)-declined_count<proposal.threshold then
    next_status := 'declined';
   elsif yes_count>=proposal.threshold and (proposal.required_voter is null or required_vote='accept') then
    next_status := 'active';
    next_round := gen_random_uuid();
   end if;
  end if;
  update ifwee_private.cooperation_proposals set revision=revision+1,status=next_status,round_id=next_round
   where id=pid returning revision into next_revision;
  insert into ifwee_private.cooperation_proposal_operations values(pid,op,p_actor,fingerprint,next_revision);
 end if;
 perform realtime.send(jsonb_build_object('proposalId',pid,'revision',next_revision),'cooperation','group:'||g::text,true);
 return jsonb_build_object('proposalId',pid,'revision',next_revision,'replayed',false);
end $$;

create function public.ifwee_cooperation(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select ifwee_private.cooperation(p_actor,p_action,p_args) $$;
revoke all on function public.ifwee_cooperation(uuid,text,jsonb),ifwee_private.cooperation(uuid,text,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.ifwee_cooperation(uuid,text,jsonb),ifwee_private.cooperation(uuid,text,jsonb) to service_role;
commit;
