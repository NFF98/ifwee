-- US-02 / AC-02: 權威訊息寫入、游標與私人通知。
begin;
create table public.messages (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.groups(id) on delete cascade,
 author_id uuid not null references public.profiles(id),
 client_message_id uuid not null,
 seq bigint not null check(seq between 1 and 9007199254740991),
 body text not null check(char_length(body) between 1 and 4000 and btrim(body)<>''),
 created_at timestamptz not null default clock_timestamp(),
 unique(group_id,author_id,client_message_id),
 unique(group_id,seq)
);
alter table public.messages enable row level security;
revoke all on public.messages from public,anon,authenticated;
grant select on public.messages to authenticated;
create policy messages_member on public.messages for select to authenticated
 using(ifwee_private.is_member(group_id));
create function ifwee_private.send_message(p_group_id uuid,p_client_message_id uuid,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); m public.messages%rowtype; n bigint;
begin
 if u is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_client_message_id is null or p_body is null or char_length(p_body) not between 1 and 4000 or btrim(p_body)='' then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 select next_message_seq into n from public.groups where id=p_group_id for update;
 if not found or not ifwee_private.is_member(p_group_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.messages where group_id=p_group_id and author_id=u and client_message_id=p_client_message_id;
 if found then
  if m.body<>p_body then raise exception 'OPERATION_CONFLICT' using errcode='23505'; end if;
 else
  if n>9007199254740991 then raise exception 'LIMIT_EXCEEDED' using errcode='22023'; end if;
  insert into public.messages(group_id,author_id,client_message_id,seq,body)
   values(p_group_id,u,p_client_message_id,n,p_body) returning * into m;
  update public.groups set next_message_seq=n+1 where id=p_group_id;
  -- 只傳序號，不傳文字。通知寫入與訊息同交易提交。
  perform realtime.send(jsonb_build_object('seq',m.seq),'message','group:'||p_group_id::text,true);
 end if;
 return jsonb_build_object('messageId',m.id,'seq',m.seq,'createdAt',m.created_at);
end $$;
create function public.ifwee_send_message(p_group_id uuid,p_client_message_id uuid,p_body text)
returns jsonb language sql security invoker set search_path='' as $$
 select ifwee_private.send_message(p_group_id,p_client_message_id,p_body)
$$;
create function ifwee_private.list_messages(p_group_id uuid,p_after_seq bigint,p_limit integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if not ifwee_private.is_member(p_group_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_after_seq is null or p_after_seq not between 0 and 9007199254740991 or p_limit is null or p_limit not between 1 and 100 then
  raise exception 'INVALID_INPUT' using errcode='22023';
 end if;
 with batch as (select * from public.messages where group_id=p_group_id and seq>p_after_seq order by seq limit p_limit+1),
 page as (select * from batch order by seq limit p_limit)
 select jsonb_build_object('messages',coalesce(jsonb_agg(to_jsonb(page) order by page.seq),'[]'::jsonb),
 'nextCursor',coalesce(max(page.seq),p_after_seq),'hasMore',(select count(*)>p_limit from batch)) into result from page;
 return result;
end $$;
create function public.ifwee_list_messages(p_group_id uuid,p_after_seq bigint,p_limit integer)
returns jsonb language sql security invoker set search_path='' as $$
 select ifwee_private.list_messages(p_group_id,p_after_seq,p_limit)
$$;
revoke all on function ifwee_private.send_message(uuid,uuid,text),ifwee_private.list_messages(uuid,bigint,integer),
 public.ifwee_send_message(uuid,uuid,text),public.ifwee_list_messages(uuid,bigint,integer) from public,anon,authenticated;
grant execute on function ifwee_private.send_message(uuid,uuid,text),ifwee_private.list_messages(uuid,bigint,integer),
 public.ifwee_send_message(uuid,uuid,text),public.ifwee_list_messages(uuid,bigint,integer) to authenticated;
-- 不授權客戶端發送 Broadcast；訂閱權限由有效成員決定。
create policy ifwee_group_broadcast_receive on realtime.messages for select to authenticated using (
 extension='broadcast' and topic=(select realtime.topic()) and exists(
 select 1 from public.group_members m where m.user_id=(select auth.uid()) and m.status='active'
 and 'group:'||m.group_id::text=(select realtime.topic())
 )
);
commit;
