begin;
set local lock_timeout = '3s';

create table ifwee_private.group_tier_limits (
 tier text primary key,
 member_limit integer not null check (member_limit > 0),
 enrollment_enabled boolean not null
);
alter table ifwee_private.group_tier_limits enable row level security;
revoke all on ifwee_private.group_tier_limits from public, anon, authenticated;
insert into ifwee_private.group_tier_limits values ('personal', 30, true), ('business', 1000, false);
alter table public.groups add column tier text not null default 'personal'
 references ifwee_private.group_tier_limits(tier);
alter table public.groups add column conversation_kind text not null default 'group'
 check(conversation_kind in ('group','direct'));
grant select(conversation_kind) on public.groups to authenticated;

create table ifwee_private.friendships (
 first_user uuid not null references public.profiles(id),
 second_user uuid not null references public.profiles(id),
 requester uuid not null references public.profiles(id),
 status text not null check(status in ('pending','accepted','rejected','removed')),
 updated_at timestamptz not null default clock_timestamp(),
 direct_group uuid unique references public.groups(id),
 primary key(first_user,second_user),
 check(first_user<second_user and requester in (first_user,second_user))
);
create index friendships_second_user on ifwee_private.friendships(second_user,first_user);
create table ifwee_private.user_blocks (
 blocker uuid not null references public.profiles(id),
 blocked uuid not null references public.profiles(id),
 primary key(blocker,blocked),
 check(blocker<>blocked)
);
alter table ifwee_private.friendships enable row level security;
alter table ifwee_private.user_blocks enable row level security;
revoke all on ifwee_private.friendships, ifwee_private.user_blocks from public, anon, authenticated;

create function ifwee_private.friendship(p_target uuid,p_action text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=ifwee_private.ensure_profile(); lo uuid; hi uuid; direct_id uuid;
 relationship ifwee_private.friendships%rowtype;
begin
 if p_action='list' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',other.id,'name',other.display_name,
   'status',f.status,'incoming',f.requester<>u,'directGroup',f.direct_group)
   order by f.updated_at desc),'[]'::jsonb)
   from ifwee_private.friendships f join public.profiles other
    on other.id=case when f.first_user=u then f.second_user else f.first_user end
   where u in (f.first_user,f.second_user));
 end if;
 if p_target is null or p_target=u or not exists(select from public.profiles where id=p_target)
  then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 lo:=least(u,p_target);
 hi:=greatest(u,p_target);
 -- Serialize invitations, blocking, and first direct-conversation creation for this pair.
 perform pg_advisory_xact_lock(hashtextextended(lo::text||':'||hi::text,1403));
 select * into relationship from ifwee_private.friendships where first_user=lo and second_user=hi for update;
 if p_action='block' then
  insert into ifwee_private.user_blocks values(u,p_target) on conflict do nothing;
  update ifwee_private.friendships set status='removed',updated_at=clock_timestamp()
   where first_user=lo and second_user=hi and status<>'removed';
  return '{}'::jsonb;
 elsif p_action='unblock' then
  delete from ifwee_private.user_blocks where blocker=u and blocked=p_target;
  return '{}'::jsonb;
 end if;
 if exists(select from ifwee_private.user_blocks where (blocker,blocked) in ((lo,hi),(hi,lo))) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 case p_action
 when 'invite' then
  if relationship.status in ('pending','accepted') then return '{}'::jsonb; end if;
  if relationship.status in ('removed','rejected') and relationship.updated_at>clock_timestamp()-interval '1 day'
   then raise exception 'RATE_LIMITED'; end if;
  if (select count(*) from ifwee_private.friendships where requester=u and updated_at>clock_timestamp()-interval '1 day')>=30
   then raise exception 'RATE_LIMITED'; end if;
  insert into ifwee_private.friendships(first_user,second_user,requester,status) values(lo,hi,u,'pending')
   on conflict(first_user,second_user) do update set requester=u,status='pending',updated_at=clock_timestamp();
 when 'accept','reject' then
  if relationship.status is distinct from 'pending' or relationship.requester=u
   then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  update ifwee_private.friendships set status=case when p_action='accept' then 'accepted' else 'rejected' end,
   updated_at=clock_timestamp() where first_user=lo and second_user=hi;
 when 'remove' then
  update ifwee_private.friendships set status='removed',updated_at=clock_timestamp()
   where first_user=lo and second_user=hi and status in ('pending','accepted');
 when 'direct' then
  if relationship.status is distinct from 'accepted' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  direct_id:=relationship.direct_group;
  if direct_id is null then
   insert into public.groups(owner_id,name,conversation_kind) values(u,'私聊','direct') returning id into direct_id;
   update ifwee_private.friendships set direct_group=direct_id where first_user=lo and second_user=hi;
   insert into public.group_members(group_id,user_id,role)
    values(direct_id,u,'owner'),(direct_id,p_target,'member');
  end if;
  return jsonb_build_object('groupId',direct_id);
 else raise exception 'INVALID_INPUT' using errcode='22023';
 end case;
 return '{}'::jsonb;
end $$;
create function public.ifwee_friendship(p_target uuid,p_action text) returns jsonb
language sql security invoker set search_path='' as $$ select ifwee_private.friendship(p_target,p_action) $$;
revoke all on function ifwee_private.friendship(uuid,text),public.ifwee_friendship(uuid,text) from public, anon, authenticated;
grant execute on function ifwee_private.friendship(uuid,text),public.ifwee_friendship(uuid,text) to authenticated;

create or replace function ifwee_private.create_invite(p_group_id uuid,p_expires_hours integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); tok text; iid uuid; exp timestamptz;
begin
 if u is null or p_expires_hours is null or p_expires_hours not between 1 and 168 then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 perform from public.groups where id=p_group_id and owner_id=u and conversation_kind='group' for no key update;
 if not found or not ifwee_private.is_member(p_group_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if (select count(*) from public.invites where group_id=p_group_id and revoked_at is null and expires_at>now())>=10 then
  raise exception 'LIMIT_EXCEEDED' using errcode='22023';
 end if;
 tok:=encode(extensions.gen_random_bytes(32),'hex');
 exp:=now()+make_interval(hours=>p_expires_hours);
 insert into public.invites(group_id,token_hash,expires_at,created_by)
  values(p_group_id,encode(extensions.digest(tok,'sha256'),'hex'),exp,u) returning id into iid;
 return jsonb_build_object('invite_id',iid,'token',tok,'expires_at',exp);
end $$;
create or replace function ifwee_private.revoke_invite(p_invite_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare g uuid; u uuid:=auth.uid();
begin
 select i.group_id into g from public.invites i join public.groups gg on gg.id=i.group_id where i.id=p_invite_id and gg.owner_id=u;
 perform from public.groups where id=g and owner_id=u for no key update;
 if not found or not ifwee_private.is_member(g) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 update public.invites set revoked_at=coalesce(revoked_at,now()) where id=p_invite_id and group_id=g;
end $$;
create or replace function ifwee_private.leave_group(p_group_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); owner uuid; kind text;
begin
 if u is null or not ifwee_private.is_member(p_group_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select owner_id,conversation_kind into owner,kind from public.groups where id=p_group_id for no key update;
 if kind='direct' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if owner=u then raise exception 'OWNER_CANNOT_LEAVE' using errcode='22023'; end if;
 update public.group_members set status='left' where group_id=p_group_id and user_id=u and status='active';
end $$;

-- Serialize first admission and reactivation, including concurrent invite redemptions.
create function ifwee_private.enforce_active_member_limit() returns trigger
language plpgsql security definer set search_path='' as $$
declare cap integer;
begin
 if new.status <> 'active' then return new; end if;
 if tg_op = 'UPDATE' then
  if old.status = 'active' and old.group_id = new.group_id and old.user_id = new.user_id then return new; end if;
 end if;
 select policy.member_limit into cap
 from public.groups g join ifwee_private.group_tier_limits policy on policy.tier=g.tier
 where g.id=new.group_id and policy.enrollment_enabled for no key update of g;
 if cap is null then raise exception 'GROUP_ENROLLMENT_DISABLED' using errcode='22023'; end if;
 if exists(select from public.groups where id=new.group_id and conversation_kind='direct') and
  not exists(select from ifwee_private.friendships where direct_group=new.group_id and new.user_id in (first_user,second_user))
  then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if exists(select from public.group_members where group_id=new.group_id and user_id=new.user_id and status='active')
 then return new; end if;
 if (select count(*) from public.group_members where group_id=new.group_id and status='active') >= cap
 then raise exception 'GROUP_MEMBER_LIMIT' using errcode='22023'; end if;
 return new;
end $$;
revoke all on function ifwee_private.enforce_active_member_limit() from public, anon, authenticated;
create trigger ifwee_active_member_limit before insert or update of status,group_id,user_id on public.group_members
 for each row execute function ifwee_private.enforce_active_member_limit();

-- The authoritative message row is both the delta and the idempotent receipt.
-- Allocate sequence numbers separately from the roster/round lock on groups.
create table ifwee_private.chat_sequences (
 group_id uuid primary key references public.groups(id) on delete cascade,
 next_seq bigint not null check (next_seq between 1 and 9007199254740992)
);
alter table ifwee_private.chat_sequences enable row level security;
revoke all on ifwee_private.chat_sequences from public, anon, authenticated;

create table public.ifwee_cooperation_events (
 group_id uuid not null references public.groups(id) on delete cascade,
 seq bigint not null check(seq between 1 and 9007199254740991),
 event_id uuid not null default gen_random_uuid(),
 event_version integer not null default 1,
 proposal_id uuid not null,
 revision integer not null,
 primary key(group_id,seq)
);
alter table public.ifwee_cooperation_events enable row level security;
revoke all on public.ifwee_cooperation_events from public, anon, authenticated;
grant select on public.ifwee_cooperation_events to authenticated;
create policy cooperation_events_member on public.ifwee_cooperation_events for select to authenticated
 using(ifwee_private.is_member(group_id));

create function ifwee_private.emit_cooperation_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare next_seq bigint;
begin
 if tg_op='UPDATE' then
  if old.revision=new.revision then return null; end if;
 end if;
 -- All existing proposal/round mutations already serialize through this group.
 select coalesce(max(seq),0)+1 into next_seq from public.ifwee_cooperation_events where group_id=new.group_id;
 insert into public.ifwee_cooperation_events(group_id,seq,proposal_id,revision)
  values(new.group_id,next_seq,new.id,new.revision);
 delete from public.ifwee_cooperation_events where group_id=new.group_id and seq<=next_seq-128;
 return null;
end $$;
revoke all on function ifwee_private.emit_cooperation_event() from public, anon, authenticated;
create trigger ifwee_cooperation_event after insert or update of revision on ifwee_private.cooperation_proposals
 for each row execute function ifwee_private.emit_cooperation_event();

create or replace function ifwee_private.send_message(p_group_id uuid,p_client_message_id uuid,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); m public.messages%rowtype; n bigint; kind text;
begin
 if u is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_client_message_id is null or p_body is null or char_length(p_body) not between 1 and 4000 or btrim(p_body)='' then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 -- Acquire FK-compatible group lock before member lock. Membership is stable until commit.
 select conversation_kind into kind from public.groups where id=p_group_id for key share;
 perform from public.group_members where group_id=p_group_id and user_id=u and status='active' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if not exists(select from ifwee_private.chat_sequences where group_id=p_group_id) then
  insert into ifwee_private.chat_sequences(group_id,next_seq)
  select id,next_message_seq from public.groups where id=p_group_id
  on conflict (group_id) do nothing;
 end if;
 select next_seq into n from ifwee_private.chat_sequences where group_id=p_group_id for update;
 select * into m from public.messages where group_id=p_group_id and author_id=u and client_message_id=p_client_message_id;
 if found then
  if m.body<>p_body then raise exception 'OPERATION_CONFLICT' using errcode='23505'; end if;
 else
  if kind='direct' then
   perform from ifwee_private.friendships
    where direct_group=p_group_id and status='accepted' and u in (first_user,second_user) for share;
   if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  end if;
  if n>9007199254740991 then raise exception 'LIMIT_EXCEEDED' using errcode='22023'; end if;
  insert into public.messages(group_id,author_id,client_message_id,seq,body)
   values(p_group_id,u,p_client_message_id,n,p_body) returning * into m;
  update ifwee_private.chat_sequences set next_seq=n+1 where group_id=p_group_id;
  -- Compatibility notification for older Alpha clients. Message data uses row-level authorization.
  perform realtime.send(jsonb_build_object('seq',m.seq),'message','group:'||p_group_id::text,true);
 end if;
 return jsonb_build_object('messageId',m.id,'seq',m.seq,'createdAt',m.created_at);
end $$;

do $$
begin
 if not exists (select from pg_publication_tables where pubname='supabase_realtime'
  and schemaname='public' and tablename='messages') then
  alter publication supabase_realtime add table public.messages;
 end if;
 alter publication supabase_realtime add table public.ifwee_cooperation_events;
end $$;

create table ifwee_private.round_previews (
 round_id uuid primary key references ifwee_private.cooperation_proposals(round_id) on delete cascade,
 cache_key text not null check (cache_key ~ '^[a-f0-9]{64}$'),
 generation bigint not null check (generation > 0),
 lease_until timestamptz not null,
 result jsonb
);
alter table ifwee_private.round_previews enable row level security;
revoke all on ifwee_private.round_previews from public, anon, authenticated;

create function ifwee_private.round_preview(
 p_actor uuid,p_group uuid,p_round uuid,p_revision integer,p_attempts integer,p_knowledge uuid,
 p_key text,p_valid_until bigint,p_generation bigint,p_result jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 current_round ifwee_private.cooperation_proposals%rowtype;
 preview ifwee_private.round_previews%rowtype;
 roster bigint;
 deadline timestamptz;
 instant timestamptz := clock_timestamp();
begin
 if p_actor is null or p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_valid_until is null
  or (p_generation is null) is distinct from (p_result is null)
  or (p_result is not null and octet_length(p_result::text)>200000) then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 select typed_roster_revision into roster from public.groups where id=p_group for share;
 select * into current_round from ifwee_private.cooperation_proposals
 where group_id=p_group and round_id=p_round;
 if roster is null or current_round.roster_revision is distinct from roster or
  not coalesce(p_actor=any(current_round.eligible),false) or not exists(
   select from public.group_members where group_id=p_group and user_id=p_actor and status='active'
  ) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_revision is distinct from current_round.revision or current_round.status<>'active'
  or current_round.plan is not null or p_attempts is distinct from (
   select count(*)::integer from ifwee_private.cooperation_round_operations
    where round_id=p_round and inquiry_request_hash is not null
  ) or p_knowledge is distinct from (
   select version_id from ifwee_private.cooperation_discovery_approvals
    where version_id=current_round.discovery_version and revoked_at is null for share
  ) then return jsonb_build_object('state','pending'); end if;
 deadline:=to_timestamp(least(p_valid_until,current_round.deadline_ms)::double precision/1000);
 if deadline<=instant then return jsonb_build_object('state','pending'); end if;
 if p_generation is not null then
  update ifwee_private.round_previews set result=p_result, lease_until=deadline
   where round_id=p_round and cache_key=p_key and generation=p_generation and result is null
    and lease_until>clock_timestamp();
  if found then return jsonb_build_object('state','ready','result',p_result); end if;
  return jsonb_build_object('state','pending');
 end if;
 select * into preview from ifwee_private.round_previews where round_id=p_round;
 if preview.cache_key=p_key and preview.lease_until>instant then
  if preview.result is not null then return jsonb_build_object('state','ready','result',preview.result); end if;
  return jsonb_build_object('state','pending');
 end if;
 insert into ifwee_private.round_previews as existing(round_id,cache_key,generation,lease_until)
  values(p_round,p_key,1,least(deadline,instant+interval '8 seconds'))
 on conflict(round_id) do update set cache_key=excluded.cache_key,generation=existing.generation+1,
  lease_until=excluded.lease_until,result=null
 where existing.cache_key<>p_key or existing.lease_until<=instant
 returning * into preview;
 if not found then return jsonb_build_object('state','pending'); end if;
 return jsonb_build_object('state','claimed','generation',preview.generation);
end $$;
revoke all on function ifwee_private.round_preview(uuid,uuid,uuid,integer,integer,uuid,text,bigint,bigint,jsonb)
 from public, anon, authenticated;
grant execute on function ifwee_private.round_preview(uuid,uuid,uuid,integer,integer,uuid,text,bigint,bigint,jsonb)
 to service_role;
create function public.ifwee_round_preview(
 p_actor uuid,p_group uuid,p_round uuid,p_revision integer,p_attempts integer,p_knowledge uuid,
 p_key text,p_valid_until bigint,p_generation bigint,p_result jsonb
) returns jsonb language sql security invoker set search_path='' as $$
 select ifwee_private.round_preview(p_actor,p_group,p_round,p_revision,p_attempts,p_knowledge,
  p_key,p_valid_until,p_generation,p_result)
$$;
revoke all on function public.ifwee_round_preview(uuid,uuid,uuid,integer,integer,uuid,text,bigint,bigint,jsonb)
 from public, anon, authenticated;
grant execute on function public.ifwee_round_preview(uuid,uuid,uuid,integer,integer,uuid,text,bigint,bigint,jsonb)
 to service_role;

create function ifwee_private.profile(p_display_name text) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=ifwee_private.ensure_profile(); display text;
begin
 if p_display_name is not null then
  if char_length(btrim(p_display_name)) not between 1 and 50 then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  update public.profiles set display_name=btrim(p_display_name) where id=u;
 end if;
 select display_name into display from public.profiles where id=u;
 return display;
end $$;
create function public.ifwee_profile(p_display_name text) returns text
language sql security invoker set search_path='' as $$ select ifwee_private.profile(p_display_name) $$;

create table ifwee_private.owner_transfers (
 group_id uuid primary key references public.groups(id) on delete cascade,
 sender uuid not null references public.profiles(id),
 recipient uuid not null references public.profiles(id),
 expires timestamptz not null,
 check (sender<>recipient)
);
alter table ifwee_private.owner_transfers enable row level security;
revoke all on ifwee_private.owner_transfers from public, anon, authenticated;
create function ifwee_private.group_governance(p_group uuid,p_action text,p_target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); owner uuid; kind text; transfer ifwee_private.owner_transfers%rowtype;
begin
 if u is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_action='members' then
  if not ifwee_private.is_member(p_group) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  return (select jsonb_build_object(
   'members',coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'name',p.display_name,'role',m.role)
    order by m.role desc,m.user_id),'[]'::jsonb),
   'incoming',exists(select from ifwee_private.owner_transfers
    where group_id=p_group and recipient=u and expires>clock_timestamp()))
   from public.group_members m join public.profiles p on p.id=m.user_id
   where m.group_id=p_group and m.status='active');
 end if;
 select owner_id,conversation_kind into owner,kind from public.groups where id=p_group for no key update;
 if not found or not ifwee_private.is_member(p_group) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if kind='direct' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_action='accept' then
  select * into transfer from ifwee_private.owner_transfers where group_id=p_group;
  if owner=u then return '{}'::jsonb; end if;
  if transfer.sender is distinct from owner or transfer.recipient is distinct from u or transfer.expires<=clock_timestamp()
   then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  update public.group_members set role=case when user_id=u then 'owner' else 'member' end
   where group_id=p_group and user_id in (owner,u);
  update public.groups set owner_id=u where id=p_group;
  delete from ifwee_private.owner_transfers where group_id=p_group;
 elsif p_action in ('transfer','remove','cancel') then
  if owner<>u then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if p_action='cancel' then
   delete from ifwee_private.owner_transfers where group_id=p_group;
  elsif p_target is null or p_target=u then raise exception 'INVALID_INPUT' using errcode='22023';
  elsif p_action='transfer' then
   if not exists(select from public.group_members where group_id=p_group and user_id=p_target and status='active')
    then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   insert into ifwee_private.owner_transfers values(p_group,u,p_target,clock_timestamp()+interval '24 hours')
    on conflict (group_id) do update set sender=excluded.sender,recipient=excluded.recipient,expires=excluded.expires;
  else
   update public.group_members set status='left' where group_id=p_group and user_id=p_target and status='active';
   delete from ifwee_private.owner_transfers where group_id=p_group and recipient=p_target;
  end if;
 else raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 return '{}'::jsonb;
end $$;
create function public.ifwee_group_governance(p_group uuid,p_action text,p_target uuid) returns jsonb
language sql security invoker set search_path='' as $$ select ifwee_private.group_governance(p_group,p_action,p_target) $$;

create table ifwee_private.chat_preferences (
 group_id uuid not null,
 user_id uuid not null,
 last_read_seq bigint not null default 0 check(last_read_seq>=0),
 muted boolean not null default false,
 primary key(group_id,user_id),
 foreign key(group_id,user_id) references public.group_members(group_id,user_id) on delete cascade
);
alter table ifwee_private.chat_preferences enable row level security;
revoke all on ifwee_private.chat_preferences from public, anon, authenticated;
create function ifwee_private.chat_preference(p_group uuid,p_read bigint,p_muted boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); latest bigint; prefs ifwee_private.chat_preferences%rowtype;
begin
 if u is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform from public.group_members where group_id=p_group and user_id=u and status='active' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select coalesce(max(seq),0) into latest from public.messages where group_id=p_group;
 if p_read is not null and (p_read<0 or p_read>latest) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_read is not null or p_muted is not null then
  insert into ifwee_private.chat_preferences as current(group_id,user_id,last_read_seq,muted)
   values(p_group,u,coalesce(p_read,0),coalesce(p_muted,false))
   on conflict(group_id,user_id) do update set
   last_read_seq=greatest(current.last_read_seq,excluded.last_read_seq),muted=coalesce(p_muted,current.muted)
   returning * into prefs;
 else
  select * into prefs from ifwee_private.chat_preferences where group_id=p_group and user_id=u;
 end if;
 return jsonb_build_object('lastReadSeq',coalesce(prefs.last_read_seq,0),'latestSeq',latest,'muted',coalesce(prefs.muted,false));
end $$;
create function public.ifwee_chat_preference(p_group uuid,p_read bigint,p_muted boolean) returns jsonb
language sql security invoker set search_path='' as $$ select ifwee_private.chat_preference(p_group,p_read,p_muted) $$;

create function public.ifwee_search_messages(p_group uuid,p_query text,p_before bigint) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if not ifwee_private.is_member(p_group) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_query is null or char_length(btrim(p_query)) not between 2 and 100 or
  p_before is null or p_before not between 1 and 9007199254740992 then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 with scan as materialized (
  select * from public.messages where group_id=p_group and seq<p_before order by seq desc limit 200
 )
 select jsonb_build_object('messages',coalesce(
  (select jsonb_agg(to_jsonb(m) order by seq desc) from (
   select * from scan where strpos(lower(body),lower(btrim(p_query)))>0 order by seq desc limit 30
  ) m),'[]'::jsonb),
  'nextBefore',case when (select count(*) from scan where strpos(lower(body),lower(btrim(p_query)))>0)>30 then
    (select seq from scan where strpos(lower(body),lower(btrim(p_query)))>0 order by seq desc offset 29 limit 1)
   when (select count(*) from scan)=200 then (select min(seq) from scan)
   else null end)
 into result;
 return result;
end $$;
revoke all on function ifwee_private.profile(text),public.ifwee_profile(text),
 ifwee_private.group_governance(uuid,text,uuid),public.ifwee_group_governance(uuid,text,uuid),
 ifwee_private.chat_preference(uuid,bigint,boolean),public.ifwee_chat_preference(uuid,bigint,boolean),
 public.ifwee_search_messages(uuid,text,bigint) from public, anon, authenticated;
grant execute on function ifwee_private.profile(text),public.ifwee_profile(text),
 ifwee_private.group_governance(uuid,text,uuid),public.ifwee_group_governance(uuid,text,uuid),
 ifwee_private.chat_preference(uuid,bigint,boolean),public.ifwee_chat_preference(uuid,bigint,boolean),
 public.ifwee_search_messages(uuid,text,bigint) to authenticated;
-- Keep authorization and roster serialization while allowing FK key-share locks from chat.
create or replace function ifwee_private.cooperation(p_actor uuid,p_action text,p_args jsonb) returns jsonb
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
 selected_members uuid[];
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
 if p_actor is null or g is null or p_action is null or p_action not in ('list','members','propose','respond','cancel') then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 -- 沿用通訊、加入及離群的群組鎖；只持鎖執行短交易。
 if p_action in ('list','members') then
  select owner_id,typed_roster_revision into group_owner,roster from public.groups where id=g for share;
 else
  select owner_id,typed_roster_revision into group_owner,roster from public.groups where id=g for no key update;
 end if;
 if group_owner is null or not exists (
  select from public.group_members where group_id=g and user_id=p_actor and status='active'
 ) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 now_ms := floor(extract(epoch from clock_timestamp())*1000);

 if p_action='members' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'name',profile.display_name,'isOwner',m.role='owner')
    order by m.user_id),'[]'::jsonb)
   from public.group_members m join public.profiles profile on profile.id=m.user_id where m.group_id=g and m.status='active');
 end if;
 if p_action='list' then
  return (
   select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'title',p.title,'summary',p.summary,'policy',p.policy,'policyVersion',p.policy_version,
    'deadline',p.deadline_ms,'revision',p.revision,'status',current.status,'roundId',p.round_id,
    'myVote',mine.decision,'eligibleCount',cardinality(p.eligible),'requiredCount',p.threshold,'canOpen',p_actor=any(p.eligible),'costPolicy',p.goal->'costPolicy',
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
  if p_args ? 'participantIds' then
   select array(select value::uuid from jsonb_array_elements_text(p_args->'participantIds') order by value) into selected_members;
   if cardinality(selected_members) not between 2 and cardinality(members) or
      cardinality(selected_members)<>(select count(distinct x) from unnest(selected_members) x) then
    raise exception 'INVALID_INPUT' using errcode='22023';
   end if;
   if not (selected_members <@ members) or not (p_actor=any(selected_members)) then
    raise exception 'FORBIDDEN' using errcode='42501';
   end if;
   if kind in ('owner_only','owner_plus') and not (group_owner=any(selected_members)) then
    raise exception 'INVALID_INPUT' using errcode='22023';
   end if;
   members:=selected_members;
  end if;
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
  if proposal.roster_revision<>roster or ((p_args->>'expectedRevision')::integer is distinct from proposal.revision and
     not coalesce(p_action='respond' and proposal.status='pending' and
       (p_args->>'expectedRevision')::integer between 0 and proposal.revision,false)) then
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
  select typed_roster_revision into roster from public.groups where id=g for no key update;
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
 -- 確認與回報綁選中方案的版本。撤回既有分享按下方本人資料版本檢查。
 if (p_action<>'input' or mode<>'private') and expected_revision is distinct from round.revision then
  if not coalesce((p_action in ('confirm','refuse','fulfill','dispute') and
     round.plan->>'digest'=p_args->>'digest' and
     expected_revision between (round.plan->>'selectedAtRevision')::integer and round.revision)
    or (p_action='input' and mode='withdraw' and p_args->'inquiry' is null and
     expected_revision between 0 and round.revision)
    or (p_action='input' and mode='share' and p_args->'inquiry' is null and round.plan is null and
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

create or replace function ifwee_private.redeem_invite(p_token text) returns uuid language plpgsql security definer set search_path='' as $$
 declare u uuid; g uuid; begin
 u:=ifwee_private.ensure_profile();
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 select i.group_id into g from public.invites i where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and i.revoked_at is null and i.expires_at>now();
 if g is null then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 perform 1 from public.groups where id=g for no key update;
 if not found then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 perform 1 from public.invites i where i.group_id=g and i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and i.revoked_at is null and i.expires_at>clock_timestamp() for update;
 if not found then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 insert into public.group_members(group_id,user_id,role) values(g,u,'member') on conflict(group_id,user_id) do update set status='active';
 return g;
 end $$;
commit;
