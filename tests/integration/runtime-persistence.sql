\set ON_ERROR_STOP on
-- 使用之前同一 psql session 建立的群組；隔離 SQL 交易測試，非真實 Auth / Edge。
set role service_role;
select set_config('ifwee.test.owner','00000000-0000-4000-8000-000000000001',false);
select set_config('ifwee.test.member','00000000-0000-4000-8000-000000000002',false);
select set_config('ifwee.test.outsider','00000000-0000-4000-8000-000000000003',false);
select set_config('ifwee.test.instance','20000000-0000-4000-8000-000000000001',false);
select set_config('ifwee.test.operation','30000000-0000-4000-8000-000000000001',false);
do $$ declare c jsonb; v uuid; g uuid:=current_setting('ifwee.test.group')::uuid; u uuid:=current_setting('ifwee.test.owner')::uuid; i uuid:=current_setting('ifwee.test.instance')::uuid; d bigint:=floor(extract(epoch from clock_timestamp()+interval '1 day')*1000)::bigint; begin
 c:=public.ifwee_runtime_catalog(u,g);
 if jsonb_array_length(c->'templates')<>2 then raise exception 'template catalog';end if;
 v:=(select (x->>'id')::uuid from jsonb_array_elements(c->'templates') x where x->'spec'->>'templateKey'='conditional_activity');
 if public.ifwee_runtime_create(u,g,v,i,d)->>'revision'<>'0' then raise exception 'create';end if;
 if public.ifwee_runtime_create(u,g,v,i,d)->>'instanceId'<>i::text then raise exception 'create replay';end if;
 begin perform public.ifwee_runtime_catalog(current_setting('ifwee.test.outsider')::uuid,g);raise exception 'outsider catalog';exception when insufficient_privilege then null;end;
end $$;
\echo PASS builtin catalog, idempotent creation and outsider rejection
do $$ declare u uuid:=current_setting('ifwee.test.owner')::uuid; i uuid:=current_setting('ifwee.test.instance')::uuid; op uuid:=current_setting('ifwee.test.operation')::uuid; snap jsonb; s jsonb; p jsonb; res jsonb; h text:=repeat('a',64); begin
 snap:=public.ifwee_runtime_load(u,i,op);
 s:=jsonb_set(jsonb_set(jsonb_set(snap->'state','{revision}','1'),'{proposalRevision}','1'),'{conditions}',jsonb_build_object(u,jsonb_build_object('intent','conditional','maxCost',1000)));
 p:=jsonb_build_object('revision',1,'proposalRevision',1,'title',s->'template'->>'title','config',s->'config','solution',null,'confirmed','[]'::jsonb,'ranking','[]'::jsonb,'participants','[]'::jsonb,'status','collecting');
 res:=jsonb_build_object('ok',true,'operationId',op,'revision',1,'projection',p);
 if public.ifwee_runtime_commit(u,i,op,h,0,snap->'members',s,res)<>res then raise exception 'commit';end if;
 if public.ifwee_runtime_commit(u,i,op,h,0,snap->'members',s,res)<>res then raise exception 'replay';end if;
 begin perform public.ifwee_runtime_commit(u,i,op,repeat('b',64),0,snap->'members',s,res);raise exception 'changed replay';exception when unique_violation then null;end;
 begin perform public.ifwee_runtime_commit(u,i,gen_random_uuid(),h,0,snap->'members',s,res);raise exception 'stale revision';exception when serialization_failure then null;end;
 begin perform public.ifwee_runtime_commit(u,i,gen_random_uuid(),h,1,'[]'::jsonb,s,res);raise exception 'stale membership';exception when serialization_failure then null;end;
 if public.ifwee_runtime_load(u,i,op)->'prior'->>'hash'<>h then raise exception 'event persisted';end if;
 begin perform public.ifwee_runtime_load(current_setting('ifwee.test.outsider')::uuid,i,op);raise exception 'outsider load';exception when insufficient_privilege then null;end;
end $$;
\echo PASS atomic state/event/result, idempotency and stale revision/membership rejection
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub',current_setting('ifwee.test.member'),false);
do $$ begin
 begin perform state from public.action_instances;raise exception 'raw state read';exception when insufficient_privilege then null;end;
 begin perform outcome from public.events;raise exception 'event read';exception when insufficient_privilege then null;end;
 begin perform safe_projection from public.action_results;raise exception 'direct projection read';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_runtime_load(current_setting('ifwee.test.owner')::uuid,current_setting('ifwee.test.instance')::uuid,null);raise exception 'actor spoof';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_runtime_commit(null,null,null,null,null,null,null,null);raise exception 'direct commit';exception when insufficient_privilege then null;end;
end $$;
\echo PASS authenticated direct access and actor spoof denied
reset role;
set role anon;
do $$ begin
 begin perform public.ifwee_runtime_catalog(null,null);raise exception 'anon catalog';exception when insufficient_privilege then null;end;
end $$;
\echo PASS anonymous RPC denied
reset role;
-- 檢查通知與結果不包含私人條件；不測真實 WebSocket。
do $$ begin
 if (select count(*) from public.events)<>1 then raise exception 'duplicate events';end if;
 if exists(select 1 from public.action_results where safe_projection::text like '%maxCost%') then raise exception 'projection leaked private input';end if;
 if exists(select 1 from realtime.messages where payload ? 'conditions' or payload ? 'state') then raise exception 'notification leaked';end if;
end $$;
\echo PASS safe projection and notification
