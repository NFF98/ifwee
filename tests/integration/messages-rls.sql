\set ON_ERROR_STOP on
-- 使用 Day 1 fixture 及同一群組；真 PostgreSQL，非真 Auth/WebSocket。
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.ifwee_send_message(current_setting('ifwee.test.group')::uuid,'10000000-0000-4000-8000-000000000001','羽球') as ack \gset
select set_config('ifwee.test.ack',:'ack',false);
do $$ declare g uuid:=current_setting('ifwee.test.group')::uuid; begin
 if public.ifwee_send_message(g,'10000000-0000-4000-8000-000000000001','羽球')<>current_setting('ifwee.test.ack')::jsonb then raise exception 'ACK mismatch';end if;
 begin perform public.ifwee_send_message(g,'10000000-0000-4000-8000-000000000001','changed');raise exception 'conflicting replay accepted';exception when unique_violation then null;end;
 begin perform public.ifwee_send_message(g,'10000000-0000-4000-8000-000000000002','');raise exception 'empty accepted';exception when invalid_parameter_value then null;end;
 begin insert into public.messages(group_id,author_id,client_message_id,seq,body) values(g,auth.uid(),gen_random_uuid(),99,'bad');raise exception 'direct insert allowed';exception when insufficient_privilege then null;end;
 perform public.ifwee_send_message(g,'10000000-0000-4000-8000-000000000002','第二則');
 if (select count(*) from public.messages)<>2 then raise exception 'duplicate';end if;
 if public.ifwee_list_messages(g,0,1)->>'nextCursor'<>'1' or public.ifwee_list_messages(g,0,1)->>'hasMore'<>'true' then raise exception 'cursor page';end if;
 if public.ifwee_list_messages(g,1,1)->>'nextCursor'<>'2' or public.ifwee_list_messages(g,1,1)->>'hasMore'<>'false' then raise exception 'cursor catchup';end if;
end $$;
select set_config('ifwee.test.topic','group:'||current_setting('ifwee.test.group'),false);
do $$ begin
 if (select count(*) from realtime.messages)<>2 or exists(select 1 from realtime.messages where payload ? 'body') then raise exception 'notification payload or dedup';end if;
end $$;
\echo PASS ACK, dedup, conflict, direct write, cursor, seq-only notifications
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ declare g uuid:=current_setting('ifwee.test.group')::uuid; begin
 if (select count(*) from public.messages)<>0 or (select count(*) from realtime.messages)<>0 then raise exception 'left member read';end if;
 begin perform public.ifwee_list_messages(g,0,100);raise exception 'left list';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_send_message(g,'10000000-0000-4000-8000-000000000001','羽球');raise exception 'left send';exception when insufficient_privilege then null;end;
end $$;
\echo PASS left member access denied
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$ begin
 if (select count(*) from public.messages)<>0 or (select count(*) from realtime.messages)<>0 then raise exception 'outsider read';end if;
end $$;
\echo PASS outsider isolation
reset role;
set role anon;
do $$ begin
 begin perform public.ifwee_list_messages(current_setting('ifwee.test.group')::uuid,0,100);raise exception 'anon list';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_send_message(current_setting('ifwee.test.group')::uuid,gen_random_uuid(),'bad');raise exception 'anon send';exception when insufficient_privilege then null;end;
end $$;
reset role;
\echo PASS anon RPC denied
-- 重新邀請第二帳號，測同群組互傳及序號由不同作者共用。
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.ifwee_create_invite(current_setting('ifwee.test.group')::uuid,24) as second_invite \gset
select set_config('ifwee.test.second_token',(:'second_invite'::jsonb->>'token'),false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select public.ifwee_redeem_invite(current_setting('ifwee.test.second_token'));
do $$ declare g uuid:=current_setting('ifwee.test.group')::uuid; begin
 if (select count(*) from public.messages)<>2 then raise exception 'member read';end if;
 if public.ifwee_send_message(g,'10000000-0000-4000-8000-000000000001','第二位作者')->>'seq'<>'3' then raise exception 'group sequence';end if;
 if (select count(*) from realtime.messages)<>3 then raise exception 'member notification policy';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$ begin if (select count(*) from public.messages)<>3 then raise exception 'owner catchup';end if;end $$;
reset role;
\echo PASS two members exchange using shared sequence
