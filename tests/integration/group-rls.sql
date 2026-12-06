\set ON_ERROR_STOP on
-- 真 PostgreSQL RLS/RPC SQL；auth JWT subject 以隔離 fixture 模擬。
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.ifwee_create_group('週末羽球') as gid \gset
select set_config('ifwee.test.group',:'gid',false);
select public.ifwee_create_invite(:'gid',24) as issued \gset
select set_config('ifwee.test.token',(:'issued'::jsonb->>'token'),false);
select set_config('ifwee.test.invite',(:'issued'::jsonb->>'invite_id'),false);
do $$ begin
 if (select count(id) from public.groups)<>1 then raise exception 'owner group visibility failed'; end if;
 if (select count(*) from public.group_members)<>1 then raise exception 'owner membership failed'; end if;
 begin perform token_hash from public.invites; raise exception 'raw invite read allowed'; exception when insufficient_privilege then null; end;
 begin update public.groups set name='bad'; raise exception 'direct write allowed'; exception when insufficient_privilege then null; end;
end $$;
\echo PASS owner membership, direct write denied, invite secret denied
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin
 if (select count(id) from public.groups)<>0 then raise exception 'outside group leaked'; end if;
 if (public.ifwee_preview_invite(current_setting('ifwee.test.token'))->>'name')<>'週末羽球' then raise exception 'preview failed'; end if;
 if (select count(id) from public.groups)<>0 then raise exception 'preview auto-joined'; end if;
end $$;
\echo PASS outsider isolation, preview without auto-join
select public.ifwee_redeem_invite(current_setting('ifwee.test.token'));
select public.ifwee_redeem_invite(current_setting('ifwee.test.token'));
do $$ begin
 if (select count(id) from public.groups)<>1 or (select count(*) from public.group_members)<>1 then raise exception 'redeem/replay failed'; end if;
 begin perform public.ifwee_create_invite(current_setting('ifwee.test.group')::uuid,24);raise exception 'member issued invite';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_revoke_invite(current_setting('ifwee.test.invite')::uuid);raise exception 'member revoked invite';exception when insufficient_privilege then null;end;
end $$;
\echo PASS redeem idempotency, non-owner invite and revoke denied
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.ifwee_revoke_invite(current_setting('ifwee.test.invite')::uuid);
select public.ifwee_create_invite(current_setting('ifwee.test.group')::uuid,1) as expired \gset
select set_config('ifwee.test.expired',(:'expired'::jsonb->>'token'),false);
reset role;
update public.invites set expires_at=now()-interval '1 second' where id=(:'expired'::jsonb->>'invite_id')::uuid;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$ begin
 begin perform public.ifwee_redeem_invite(current_setting('ifwee.test.token'));raise exception 'revoked invite accepted';exception when invalid_parameter_value then null;end;
 begin perform public.ifwee_redeem_invite(current_setting('ifwee.test.expired'));raise exception 'expired invite accepted';exception when invalid_parameter_value then null;end;
 if (select count(id) from public.groups)<>0 then raise exception 'outsider data leak';end if;
end $$;
\echo PASS expired and revoked invite rejection
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select public.ifwee_leave_group(current_setting('ifwee.test.group')::uuid);
do $$ begin if (select count(id) from public.groups)<>0 then raise exception 'left group visible';end if;end $$;
\echo PASS leave removes access
reset role;
set role anon;
do $$ begin
 begin perform id from public.groups;raise exception 'anonymous read allowed';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_create_group('bad');raise exception 'anonymous create allowed';exception when insufficient_privilege then null;end;
end $$;
\echo PASS anonymous read and mutation denied
reset role;
