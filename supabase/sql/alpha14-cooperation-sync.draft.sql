-- Apply only after independent schema, lock-order and Realtime review.
begin;

-- Keep event_version=1 so existing clients still invalidate on every event.
-- NULL is a legacy row. No proposal fields or private projections are broadcast.
alter table public.ifwee_cooperation_events add column impact text
 check (impact in ('proposal','round','roster'));

create function ifwee_private.append_cooperation_notice(g uuid,p uuid,r integer,scope text)
returns void language plpgsql security definer set search_path='' as $$
declare next_seq bigint;
begin
 -- Callers already hold the group write lock. Keep the original sequence and retention.
 select coalesce(max(seq),0)+1 into next_seq from public.ifwee_cooperation_events where group_id=g;
 insert into public.ifwee_cooperation_events(group_id,seq,proposal_id,revision,impact)
  values(g,next_seq,p,r,scope);
 delete from public.ifwee_cooperation_events where group_id=g and seq<=next_seq-128;
end $$;
revoke all on function ifwee_private.append_cooperation_notice(uuid,uuid,integer,text) from public,anon,authenticated,service_role;

create or replace function ifwee_private.emit_cooperation_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare scope text:='proposal';
begin
 if tg_op='UPDATE' then
  if old.revision=new.revision then return null; end if;
  -- Votes can modify pending proposals only. Active-to-active revisions may
  -- skip the list only when every field outside round internals is identical.
  if old.status='active' and new.status='active' and old.round_id is not null
   and new.revision::bigint=old.revision::bigint+1
   and (to_jsonb(old)-array['revision','plan','confirmed','fulfilled','disputed_by'])
       = (to_jsonb(new)-array['revision','plan','confirmed','fulfilled','disputed_by'])
  then scope:='round'; end if;
 end if;
 perform ifwee_private.append_cooperation_notice(new.group_id,new.id,new.revision,scope);
 return null;
end $$;

create function ifwee_private.emit_cooperation_roster_notice() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- The group row is the stream marker for roster notices. The original
 -- non-null columns and event version also let an old client resnapshot.
 perform ifwee_private.append_cooperation_notice(new.id,new.id,0,'roster');
 return null;
end $$;
revoke all on function ifwee_private.emit_cooperation_roster_notice() from public,anon,authenticated,service_role;
create trigger ifwee_cooperation_roster_notice after update of typed_roster_revision on public.groups
 for each row when (old.typed_roster_revision is distinct from new.typed_roster_revision)
 execute function ifwee_private.emit_cooperation_roster_notice();

create function public.ifwee_cooperation_snapshot(p_actor uuid,p_group uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare cards jsonb; snapshot_ms bigint;
begin
 -- Use the existing list projection and membership gate under the same
 -- group lock as the cursor and active member count. Keep the old RPC intact.
 perform from public.groups where id=p_group for share;
 snapshot_ms:=floor(extract(epoch from clock_timestamp())*1000);
 cards:=ifwee_private.cooperation(p_actor,'list',jsonb_build_object('groupId',p_group));
 return jsonb_build_object('cards',cards,'serverNow',snapshot_ms,
  'seq',(select coalesce(max(seq),0) from public.ifwee_cooperation_events where group_id=p_group),
  'rosterSize',(select count(*) from public.group_members where group_id=p_group and status='active'));
end $$;
revoke all on function public.ifwee_cooperation_snapshot(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ifwee_cooperation_snapshot(uuid,uuid) to service_role;

commit;
